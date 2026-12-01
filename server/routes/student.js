import { Router } from "express";
import { supabase, getSupabaseAdmin } from "../services/supabase.js";
import { writeAuditLog } from "../services/auditLog.js";
import { SIMULATION_STEPS, SHARED_KEY_BY_STEP, openStep, stepRequirementProblems } from "../services/simulationSteps.js";

const studentRouter = Router();


studentRouter.get("/rxnorm/search", async (req, res) => {
  const token = req.headers.authorization?.replace(/^Bearer /, "");

  if (!token) {
    return res.status(401).json({ message: "Authentication required." });
  }

  const { data: { user }, error } =
    await supabase.auth.getUser(token);

  if (error || !user) {
    return res.status(401).json({ message: "Invalid session." });
  }

  const name = typeof req.query.name === "string"
    ? req.query.name.trim()
    : "";

  if (name.length < 2 || name.length > 100) {
    return res.status(400).json({ message: "Invalid drug name." });
  }

  try {
    const url = new URL("https://rxnav.nlm.nih.gov/REST/drugs.json");
    url.searchParams.set("name", name);

    const result = await fetch(url, {
      signal: AbortSignal.timeout(10000),
    });

    if (!result.ok) throw new Error("RxNorm unavailable");

    const data = await result.json();

    const medications = (data.drugGroup?.conceptGroup ?? [])
      .filter((group) => ["SCD", "SBD"].includes(group.tty))
      .flatMap((group) =>
        (group.conceptProperties ?? []).map((drug) => ({
          rxcui: drug.rxcui,
          name: drug.name,
          type: group.tty,
        }))
      )
      .filter((drug) => drug.rxcui && drug.name)
      .slice(0, 50);

    res.json(medications);
  } catch (err) {
    console.error(err);
    res.status(502).json({
      message: "RxNorm search unavailable.",
    });
  }
});


const NOTE_TYPES = {
  Pharmacy: [
    "pharmacy_soap",
    "pharmacy_sbar",
    "pharmacy_mtm",
    "pharmacy_phone",
    "pharmacy_telehealth",
  ],

  Nursing: [
    "nursing_soap",
    "nursing_care_plan",
    "nursing_phone",
    "nursing_telehealth",
  ],

  Psychology: [
  "psychology_soap",
  "psychology_testing",
  "psychology_treatment_plan",
  "psychology_phone",
  "psychology_telehealth",
],
};

studentRouter.get("/cases", async (request, response) => {
  const authorization = request.headers.authorization;

  if (!authorization?.startsWith("Bearer ")) {
    return response.status(401).json({
      message: "Authentication required.",
    });
  }

  const accessToken = authorization.slice(7);

  const {
    data: { user },
    error: authError,
  } = await supabase.auth.getUser(accessToken);

  if (authError || !user) {
    return response.status(401).json({
      message: "Invalid or expired session.",
    });
  }

  const supabaseAdmin = getSupabaseAdmin();

  const { data, error } = await supabaseAdmin
    .schema("learning")
    .from("student_case_assignments")
    .select(`
      id,
      encounter_status,
      due_at, 
      case:cases (
        id,
        title,
        patient_name,
        patient_age,
        patient_sex,
        chief_complaint,
        instructions,
        is_graded,
        history,
        medications,
        allergies,
        results,
        starting_encounter_status,
        patient_record_id,
        date_of_birth
      )
    `)
    .eq("student_id", user.id)
    .order("id");

  if (error) {
    console.error("Unable to fetch cases:", error.message);

    return response.status(500).json({
      message: "Unable to load cases.",
    });
  }

  // role instructions for simulation steps, load instantly 
  const stepByAssignment = new Map();
  const sharedByEncounter = new Map();
  const assignmentIds = data.map((assignment) => assignment.id);

  if (assignmentIds.length) {
    const { data: stepRows, error: stepError } = await supabaseAdmin
      .schema("learning")
      .from("simulation_steps")
      .select("assignment_id, step_key, instructions, encounter_id")
      .in("assignment_id", assignmentIds);

    if (stepError) {
      // Not fatal: the cases still load without role instructions.
      console.error("Unable to load step instructions:", stepError.message);
    } else {
      const labelByKey = new Map(SIMULATION_STEPS.map((d) => [d.key, d.label]));

      const stepEncounterIds = [
        ...new Set((stepRows || []).map((r) => r.encounter_id).filter(Boolean)),
      ];
      if (stepEncounterIds.length) {
        const { data: sharedRows } = await supabaseAdmin
          .schema("learning")
          .from("simulation_encounters")
          .select("id, shared_data")
          .in("id", stepEncounterIds);
        for (const row of sharedRows || []) {
          sharedByEncounter.set(row.id, row.shared_data || {});
        }
      }

      for (const row of stepRows || []) {
        stepByAssignment.set(row.assignment_id, {
          instructions: row.instructions || "",
          label: labelByKey.get(row.step_key) || "",
          encounterId: row.encounter_id,
        });
      }
    }
  }

  // Steps assigned to this student that haven't opened yet (shown as locked)
  let lockedCases = [];
  const { data: lockedSteps, error: lockedError } = await supabaseAdmin
    .schema("learning")
    .from("simulation_steps")
    .select("id, encounter_id, step_key")
    .eq("student_id", user.id)
    .eq("status", "locked")
    .is("assignment_id", null);

  if (lockedError) {
    console.error("Unable to load locked steps:", lockedError.message);
  } else if (lockedSteps?.length) {
    const encounterIds = [...new Set(lockedSteps.map((s) => s.encounter_id))];

    const { data: encounters } = await supabaseAdmin
      .schema("learning")
      .from("simulation_encounters")
      .select("id, case_id")
      .in("id", encounterIds)
      .eq("status", "active");

    const caseIds = [...new Set((encounters || []).map((e) => e.case_id))];
    const { data: caseRows } = caseIds.length
      ? await supabaseAdmin
          .schema("learning")
          .from("cases")
          .select("id, title, patient_name, is_graded")
          .in("id", caseIds)
      : { data: [] };

    const caseById = new Map((caseRows || []).map((c) => [c.id, c]));
    const caseByEncounter = new Map(
      (encounters || []).map((e) => [e.id, caseById.get(e.case_id)]),
    );

    lockedCases = lockedSteps
      .filter((s) => caseByEncounter.get(s.encounter_id))
      .map((s) => {
        const index = SIMULATION_STEPS.findIndex((d) => d.key === s.step_key);
        const c = caseByEncounter.get(s.encounter_id);
        return {
          id: c.id,
          locked: true,
          lock_key: `locked-${s.id}`,
          title: c.title,
          patient_name: c.patient_name,
          is_graded: c.is_graded,
          step_label: SIMULATION_STEPS[index]?.label || "",
          waiting_on: index > 0 ? SIMULATION_STEPS[index - 1].label : "",
          encounter_status: "Locked",
        };
      });
  }

try {
  const cases = await Promise.all(
    data.map(async (assignment) => {
      const caseData = {
        ...assignment.case,
        assignment_id: assignment.id,
        encounter_status: assignment.encounter_status,
        due_at: assignment.due_at,
        step_instructions: stepByAssignment.get(assignment.id)?.instructions || "",
        step_label: stepByAssignment.get(assignment.id)?.label || "",
        is_simulation: stepByAssignment.has(assignment.id),
        display_chief_complaint:
          sharedByEncounter.get(stepByAssignment.get(assignment.id)?.encounterId)
            ?.nurse?.chief_complaint ||
          sharedByEncounter.get(stepByAssignment.get(assignment.id)?.encounterId)
            ?.front_desk?.reason_for_visit ||
          "",
      };

      // Preserve cases without a linked patient.
      if (!caseData.patient_record_id) {
        return caseData;
      }

      // Retrieve the linked patient record.
      const { data: patientRecord, error: patientError } =
        await supabaseAdmin
          .from("patient_records")
          .select(`
            profile_id,
            date_of_birth,
            sex,
            phone,
            address,
            primary_provider
          `)
          .eq("id", caseData.patient_record_id)
          .maybeSingle();

      if (patientError) throw patientError;

      if (!patientRecord) {
        return caseData;
      }

      // Retrieve the patient's CareFlow ID.
      const { data: profile, error: profileError } =
        await supabaseAdmin
          .from("profiles")
          .select("careflow_id")
          .eq("id", patientRecord.profile_id)
          .maybeSingle();

      if (profileError) throw profileError;

      const portal = supabaseAdmin.schema("patient_portal");

      const [appointmentsResult, careTeamResult, referralsResult] =
        await Promise.all([
          portal
            .from("appointments")
            .select(`
              id,
              provider_id,
              appointment_date,
              status,
              reason,
              location
            `)
            .eq("patient_id", patientRecord.profile_id)
            .order("appointment_date", { ascending: true }),

          portal
            .from("care_team")
            .select(`
              id,
              provider_id,
              subrole_id,
              is_primary
            `)
            .eq("patient_id", patientRecord.profile_id)
            .order("is_primary", { ascending: false }),

          portal
            .from("referrals")
            .select(`
              id,
              referring_provider_id,
              specialty,
              reason,
              status,
              referred_date,
              created_at
            `)
            .eq("patient_id", patientRecord.profile_id)
            .order("referred_date", { ascending: false }),
        ]);

      if (appointmentsResult.error) throw appointmentsResult.error;
      if (careTeamResult.error) throw careTeamResult.error;
      if (referralsResult.error) throw referralsResult.error;

      const appointments = appointmentsResult.data ?? [];
      const careTeam = careTeamResult.data ?? [];
      const referrals = referralsResult.data ?? [];

      const [
        historyResult,
        allergiesResult,
        medicationsResult,
        vitalsResult,
        clinicalUpdatesResult,
      ] = await Promise.all([
        portal
          .from("medical_history")
          .select("condition_name, status, diagnosed_date, notes")
          .eq("profile_id", patientRecord.profile_id),

        portal
          .from("allergies")
          .select("allergen, reaction, severity, status, notes")
          .eq("profile_id", patientRecord.profile_id),

        portal
          .from("medications")
          .select(`
            id,
            medication_name,
            dosage,
            frequency,
            status,
            prescribed_by
          `)
          .eq("patient_id", patientRecord.profile_id),

        portal
          .from("vitals")
          .select(`
            id,
            blood_pressure,
            heart_rate,
            weight_lbs,
            blood_glucose_mg_dl,
            recorded_date
          `)
          .eq("patient_id", patientRecord.profile_id)
          .order("recorded_date", { ascending: false }),

        portal
          .from("clinical_updates")
          .select(`
            id,
            update_type,
            title,
            content,
            created_at
          `)
          .eq("patient_id", patientRecord.profile_id)
          .order("created_at", { ascending: false }),
      ]);

      if (historyResult.error) throw historyResult.error;
      if (allergiesResult.error) throw allergiesResult.error;
      if (medicationsResult.error) throw medicationsResult.error;
      if (vitalsResult.error) throw vitalsResult.error;
      if (clinicalUpdatesResult.error) throw clinicalUpdatesResult.error;

      const medicalHistory = historyResult.data ?? [];
      const allergies = allergiesResult.data ?? [];
      const medications = medicationsResult.data ?? [];
      const vitals = vitalsResult.data ?? [];
      const clinicalUpdates = clinicalUpdatesResult.data ?? [];

      const providerIds = [
        ...new Set([
          ...appointments.map((item) => item.provider_id),
          ...careTeam.map((item) => item.provider_id),
          ...referrals.map((item) => item.referring_provider_id),
        ].filter(Boolean)),
      ];

      let providerNames = new Map();

      if (providerIds.length > 0) {
        const { data: providers, error: providersError } =
          await supabaseAdmin
            .from("profiles")
            .select("id, first_name, last_name")
            .in("id", providerIds);

        if (providersError) throw providersError;

        providerNames = new Map(
          (providers ?? []).map((provider) => [
            provider.id,
            `${provider.first_name ?? ""} ${provider.last_name ?? ""}`.trim(),
          ])
        );
      }

      const subroleIds = [
        ...new Set(
          careTeam.map((item) => item.subrole_id).filter(Boolean)
        ),
      ];

      let subroleNames = new Map();

      if (subroleIds.length > 0) {
        const { data: subroles, error: subrolesError } =
          await supabaseAdmin
            .from("subroles")
            .select("id, name")
            .in("id", subroleIds);

        if (subrolesError) throw subrolesError;

        subroleNames = new Map(
          (subroles ?? []).map((subrole) => [
            subrole.id,
            subrole.name,
          ])
        );
      }

      return {
        ...caseData,

        date_of_birth:
          patientRecord.date_of_birth ?? caseData.date_of_birth,

        patient_sex:
          patientRecord.sex ?? caseData.patient_sex,

        phone: patientRecord.phone,
        address: patientRecord.address,
        primary_provider: patientRecord.primary_provider,
        careflow_id: profile?.careflow_id ?? null,

        appointments: appointments.map((item) => ({
          ...item,
          provider: providerNames.get(item.provider_id) || null,
        })),

        care_team: careTeam.map((item) => ({
          id: item.id,
          name: providerNames.get(item.provider_id) || "Unknown provider",
          specialty: subroleNames.get(item.subrole_id) || null,
          is_primary: item.is_primary,
        })),

        referrals: referrals.map((item) => ({
          ...item,
          referring_provider:
            providerNames.get(item.referring_provider_id) || null,
        })),

        medical_history: medicalHistory.length
          ? medicalHistory.map((item) =>
              [
                item.condition_name,
                item.status ? `(${item.status})` : null,
              ].filter(Boolean).join(" ")
            )
          : caseData.history,

        diagnoses: medicalHistory
          .filter((item) =>
            item.status?.toLowerCase() === "active"
          )
          .map((item) => item.condition_name),

        allergies: allergies.length
          ? allergies.map((item) =>
              [
                item.allergen,
                item.reaction ? `- ${item.reaction}` : null,
                item.severity ? `(${item.severity})` : null,
              ].filter(Boolean).join(" ")
            )
          : caseData.allergies,

        medications: medications.length
          ? medications
              .filter((item) =>
                item.status?.toLowerCase() === "active"
              )
              .map((item) =>
                [
                  item.medication_name,
                  item.dosage,
                  item.frequency,
                ].filter(Boolean).join(" ")
              )
          : caseData.medications,

        vitals: vitals.map((item) => ({
          ...item,
          recorded_at: item.recorded_date,
        })),

        clinical_updates: clinicalUpdates.map((item) => ({
          title: item.title,
          content: item.content,
          date: item.created_at,
          type: item.update_type,
        })),

        portal_medical_history: medicalHistory,
        portal_allergies: allergies,
        portal_medications: medications,
      };
    })
  );

  return response.json([...cases, ...lockedCases]);
} catch (error) {
  console.error("Unable to load patient information:", error.message);

  return response.status(500).json({
    message: "Unable to load patient information.",
  });
}
});


studentRouter.get("/notes/:assignmentId", async (request, response) => {
  const authorization = request.headers.authorization;

  if (!authorization?.startsWith("Bearer ")) {
    return response.status(401).json({
      message: "Authentication required.",
    });
  }

  const accessToken = authorization.slice(7);

  const {
    data: { user },
    error: authError,
  } = await supabase.auth.getUser(accessToken);

  if (authError || !user) {
    return response.status(401).json({
      message: "Invalid or expired session.",
    });
  }

  const { assignmentId } = request.params;
  const { scope } = request.query;

  const DISCIPLINE_SCOPES = {
    pharmacy: "Pharmacy",
    nursing: "Nursing",
    psychology: "Psychology",
  };

  const discipline = DISCIPLINE_SCOPES[scope];

  if (!discipline || !NOTE_TYPES[discipline]) {
    return response.status(400).json({
      message: "Valid scope is required.",
    });
  }
  const supabaseAdmin = getSupabaseAdmin();

  const { data: assignment, error: assignmentError } =
    await supabaseAdmin
      .schema("learning")
      .from("student_case_assignments")
      .select("id")
      .eq("id", assignmentId)
      .eq("student_id", user.id)
      .maybeSingle();

  if (assignmentError || !assignment) {
    return response.status(403).json({
      message: "You do not have access to this case.",
    });
  }

  // Retrieve all notes for this assignment and discipline.
  const { data, error } = await supabaseAdmin
    .schema("learning")
    .from("notes")
    .select("*")
    .eq("assignment_id", assignmentId)
    .eq("discipline", discipline)
    .order("updated_at", { ascending: false });

  if (error) {
    console.error("Unable to load note:", error.message);

    return response.status(500).json({
      message: "Unable to load note.",
    });
  }

  // Attach the latest instructor feedback to each note.
  const notes = data || [];

  if (notes.length === 0) {
    return response.json([]);
  }

  const noteIds = notes.map((note) => note.id);

  const { data: reviews, error: reviewError } = await supabaseAdmin
    .schema("learning")
    .from("note_reviews")
    .select("note_id, decision, comments, created_at")
    .in("note_id", noteIds)
    .order("created_at", { ascending: false });

  if (reviewError) {
    console.error(
      "Unable to load feedback:",
      reviewError.message,
    );

    return response.status(500).json({
      message: "Unable to load note feedback.",
    });
  }

  // Keep only the latest review for each note.
  const latestFeedback = new Map();

for (const review of reviews || []) {
  if (!latestFeedback.has(review.note_id)) {
    latestFeedback.set(review.note_id, {
      decision: review.decision,
      comments: review.comments,
      created_at: review.created_at,
    });
  }
}

// Attach feedback to each note.
const notesWithFeedback = notes.map((note) => ({
  ...note,
  feedback: latestFeedback.get(note.id) || null,
}));

return response.json(notesWithFeedback);
});

studentRouter.post("/notes", async (request, response) => {
  const authorization = request.headers.authorization;

  if (!authorization?.startsWith("Bearer ")) {
    return response.status(401).json({
      message: "Authentication required.",
    });
  }

  const accessToken = authorization.slice(7);

  const {
    data: { user },
    error: authError,
  } = await supabase.auth.getUser(accessToken);

  if (authError || !user) {
    return response.status(401).json({
      message: "Invalid or expired session.",
    });
  }

  const { assignmentId, discipline, noteType, title, content } =
    request.body || {};

  // Validate required fields.
  if (
    !assignmentId ||
    !discipline ||
    !noteType ||
    typeof title !== "string" ||
    !title.trim() ||
    !content ||
    typeof content !== "object" ||
    Array.isArray(content)
  ) {
    return response.status(400).json({
      message:
        "Assignment, discipline, note type, title, and note content are required.",
    });
  }

  // Make sure the note type belongs to the selected discipline.
  if (!Object.prototype.hasOwnProperty.call(NOTE_TYPES, discipline) ||
      !NOTE_TYPES[discipline].includes(noteType)) {
    return response.status(400).json({
      message: "Invalid discipline or note type.",
    });
  }

  const supabaseAdmin = getSupabaseAdmin();

  // Make sure this assignment belongs to the logged-in student.
  const { data: assignment, error: assignmentError } =
    await supabaseAdmin
      .schema("learning")
      .from("student_case_assignments")
      .select("id")
      .eq("id", assignmentId)
      .eq("student_id", user.id)
      .maybeSingle();

  if (assignmentError) {
    console.error(
      "Unable to verify assignment:",
      assignmentError.message,
    );

    return response.status(500).json({
      message: "Unable to verify case assignment.",
    });
  }

  if (!assignment) {
    return response.status(403).json({
      message: "You do not have access to this case.",
    });
  }

  // Create a new note without overwriting existing documents.
  const { data, error } = await supabaseAdmin
    .schema("learning")
    .from("notes")
    .insert({
      assignment_id: assignmentId,
      discipline,
      note_type: noteType,
      title: title.trim(),
      status: "Draft",
      content: {
        ...content,
        title: title.trim(),
      },
    })
    .select()
    .single();

  if (error) {
    console.error(
      "Unable to create note:",
      error.message,
    );

    return response.status(500).json({
      message: "Unable to create note.",
    });
  }
  
  
  // Derek: Record a successful new note creation.
  try {
    await writeAuditLog(supabaseAdmin, {
      actor_id: user.id,
      action: "note.created",
      entity_type: "clinical_note",
      entity_id: String(data.id),
      details: {
        assignment_id: assignmentId,
        noteType: noteType,
      },
    });
  } catch (error) {
    console.error("Unable to record note creation:", error);
  }

  
  return response.status(201).json(data);
});

studentRouter.patch("/notes/:noteId", async (request, response) => {
  const authorization = request.headers.authorization;

  if (!authorization?.startsWith("Bearer ")) {
    return response.status(401).json({
      message: "Authentication required.",
    });
  }

  const accessToken = authorization.slice(7);

  const {
    data: { user },
    error: authError,
  } = await supabase.auth.getUser(accessToken);

  if (authError || !user) {
    return response.status(401).json({
      message: "Invalid or expired session.",
    });
  }

  const { noteId } = request.params;
  const { title, content } = request.body || {};

  // Validate note content.
  if (
    typeof title !== "string" ||
    !title.trim() ||
    !content ||
    typeof content !== "object" ||
    Array.isArray(content)
  ) {
    return response.status(400).json({
      message: "A valid title and note content are required.",
    });
  }

  const supabaseAdmin = getSupabaseAdmin();

  // Retrieve the existing note.
  const { data: existingNote, error: noteError } =
    await supabaseAdmin
      .schema("learning")
      .from("notes")
      .select("id, assignment_id, discipline, note_type, status")
      .eq("id", noteId)
      .maybeSingle();

  if (noteError) {
    console.error(
      "Unable to load note:",
      noteError.message,
    );

    return response.status(500).json({
      message: "Unable to load note.",
    });
  }

  if (!existingNote) {
    return response.status(404).json({
      message: "Note not found.",
    });
  }

  // Make sure this assignment belongs to the logged-in student.
  const { data: assignment, error: assignmentError } =
    await supabaseAdmin
      .schema("learning")
      .from("student_case_assignments")
      .select("id")
      .eq("id", existingNote.assignment_id)
      .eq("student_id", user.id)
      .maybeSingle();

  if (assignmentError) {
    console.error(
      "Unable to verify assignment:",
      assignmentError.message,
    );

    return response.status(500).json({
      message: "Unable to verify case assignment.",
    });
  }

  if (!assignment) {
    return response.status(403).json({
      message: "You do not have access to this note.",
    });
  }

  /*jazmin change*/
  // Locked while under review or approved; editable again only after the
  // instructor returns it. Prevents a save from resetting status to "Draft".
  if (
    ["Pending Review", "Approved"].includes(existingNote.status)
  ) {
    return response.status(409).json({
      message:
        "This note is locked. It can be edited again only if your instructor returns it.",
    });
  }
  /*jazmin change end*/

  // Only drafts and returned notes can be edited.
  if (!["Draft", "Returned"].includes(existingNote.status)) {
    return response.status(409).json({
      message: "This note cannot be edited in its current status.",
    });
  }

  // Update the existing note without creating a duplicate.
  const { data, error } = await supabaseAdmin
    .schema("learning")
    .from("notes")
    .update({
      title: title.trim(),
      content: {
        ...content,
        title: title.trim(),
      },
      status: "Draft",
      updated_at: new Date().toISOString(),
    })
    .eq("id", noteId)
    .eq("assignment_id", existingNote.assignment_id)
    .eq("status", existingNote.status)
    .select()
    .maybeSingle();

  if (error) {
    console.error(
      "Unable to update note:",
      error.message,
    );

    return response.status(500).json({
      message: "Unable to update note.",
    });
  }
  

  if (!data) {
    return response.status(409).json({
      message: "Note status changed. Refresh and try again.",
    });
  }
  
  
  // Derek: Record a successful note update.
  try {
    await writeAuditLog(supabaseAdmin, {
      actor_id: user.id,
      action: "note.updated",
      entity_type: "clinical_note",
      entity_id: String(data.id),
      details: {
        assignment_id: existingNote.assignment_id,
        noteType: existingNote.note_type,
      },
    });
  } catch (error) {
    console.error("Unable to record note update:", error);
  }


  return response.json(data);
});

studentRouter.get("/assignments/:assignmentId/instructors",
  async (request, response) => {
    try {
      const authorization = request.headers.authorization;

      if (!authorization?.startsWith("Bearer ")) {
        return response.status(401).json({
          message: "Authentication required.",
        });
      }

      const accessToken = authorization.slice(7);

      const {
        data: { user },
        error: authError,
      } = await supabase.auth.getUser(accessToken);

      if (authError || !user) {
        return response.status(401).json({
          message: "Invalid or expired session.",
        });
      }

      const { assignmentId } = request.params;
      const admin = getSupabaseAdmin();

      // Verify that the student owns the assignment.
      const { data: assignment, error: assignmentError } =
        await admin
          .schema("learning")
          .from("student_case_assignments")
          .select("id, classroom_id")
          .eq("id", assignmentId)
          .eq("student_id", user.id)
          .maybeSingle();

      if (assignmentError) throw assignmentError;

      if (!assignment) {
        return response.status(404).json({
          message: "Assignment not found.",
        });
      }

      if (!assignment.classroom_id) {
        return response.json({ instructors: [] });
      }

      // Retrieve the classroom's discipline.
      const { data: classroom, error: classroomError } =
        await admin
          .schema("school")
          .from("classrooms")
          .select("discipline_subrole_id")
          .eq("id", assignment.classroom_id)
          .single();

      if (classroomError) throw classroomError;

      // Retrieve instructors assigned to this classroom.
      const { data: memberships, error: membershipError } =
        await admin
          .schema("school")
          .from("classroom_instructors")
          .select("instructor_id")
          .eq("classroom_id", assignment.classroom_id);

      if (membershipError) throw membershipError;

      const instructorIds = memberships.map(
        (row) => row.instructor_id
      );

      if (!instructorIds.length) {
        return response.json({ instructors: [] });
      }

      // Only include instructors eligible to review.
      const { data: instructors, error: instructorError } =
        await admin
          .from("profiles")
          .select("id, first_name, last_name")
          .in("id", instructorIds)
          .eq("role_id", 2)
          .eq(
            "sub_role_id",
            classroom.discipline_subrole_id
          )
          .order("last_name");

      if (instructorError) throw instructorError;

      return response.json({
        instructors: instructors.map((instructor) => ({
          id: instructor.id,
          name: `${instructor.first_name} ${instructor.last_name}`.trim(),
        })),
      });
    } catch (error) {
      console.error("Unable to load instructors:", error);

      return response.status(500).json({
        message: "Unable to load classroom instructors.",
      });
    }
  }
);

// Submit an individual note for instructor review.
studentRouter.post("/notes/:noteId/submit", async (request, response) => {
  const authorization = request.headers.authorization;

  if (!authorization?.startsWith("Bearer ")) {
    return response.status(401).json({
      message: "Authentication required.",
    });
  }

  const accessToken = authorization.slice(7);

  const {
    data: { user },
    error: authError,
  } = await supabase.auth.getUser(accessToken);

  if (authError || !user) {
    return response.status(401).json({
      message: "Invalid or expired session.",
    });
  }

  const { noteId } = request.params;
  const supabaseAdmin = getSupabaseAdmin();

  // Find the note.
  const { data: note, error: noteError } = await supabaseAdmin
    .schema("learning")
    .from("notes")
    .select("id, assignment_id, discipline, note_type, status")
    .eq("id", noteId)
    .maybeSingle();

  if (noteError) {
    console.error("Unable to load note:", noteError.message);

    return response.status(500).json({
      message: "Unable to load note.",
    });
  }

  if (!note) {
    return response.status(404).json({
      message: "Note not found.",
    });
  }

  // Allow supported notes.
  if (
    !["Pharmacy", "Nursing", "Psychology"].includes(note.discipline) ||
    !NOTE_TYPES[note.discipline]?.includes(note.note_type)
  ) {
    return response.status(400).json({
      message: "This endpoint only supports Pharmacy and Nursing notes.",
    });
  }

  // Verify that the logged-in student owns the assignment.
  const { data: assignment, error: assignmentError } = await supabaseAdmin
    .schema("learning")
    .from("student_case_assignments")
    .select("id")
    .eq("id", note.assignment_id)
    .eq("student_id", user.id)
    .maybeSingle();

  if (assignmentError) {
    console.error("Unable to verify assignment:", assignmentError.message);

    return response.status(500).json({
      message: "Unable to verify note ownership.",
    });
  }

  if (!assignment) {
    return response.status(403).json({
      message: "You do not have access to this note.",
    });
  }

  // Only drafts and returned notes may be submitted.
  if (!["Draft", "Returned"].includes(note.status)) {
    return response.status(409).json({
      message: "This note cannot be submitted in its current status.",
    });
  }

  // Submit the note.
  const { data: submitted, error: submitError } = await supabaseAdmin
    .schema("learning")
    .from("notes")
    .update({
      status: "Pending Review",
      updated_at: new Date().toISOString(),
    })
    .eq("id", note.id)
    .eq("assignment_id", note.assignment_id)
    .eq("status", note.status)
    .select()
    .maybeSingle();

  if (submitError) {
    console.error("Unable to submit note:", submitError.message);

    return response.status(500).json({
      message: "Unable to submit note.",
    });
  }

  if (!submitted) {
    return response.status(409).json({
      message: "Note status changed. Refresh and try again.",
    });
  }
  
  
  // Derek: Record a successful note submission.
  try {
    await writeAuditLog(supabaseAdmin, {
      actor_id: user.id,
      action: "note.submitted",
      entity_type: "clinical_note",
      entity_id: String(submitted.id),
      details: {
        assignment_id: note.assignment_id,
        previous_status: note.status,
        new_status: "Pending Review",
      },
    });
  } catch (error) {
    console.error("Unable to record note submission:", error);
  }


  return response.json({
    message: "Note submitted for instructor review.",
    note: submitted,
  });
});

// Delete a draft note.
studentRouter.delete("/notes/:noteId", async (request, response) => {
  const authorization = request.headers.authorization;

  if (!authorization?.startsWith("Bearer ")) {
    return response.status(401).json({
      message: "Authentication required.",
    });
  }

  const accessToken = authorization.slice(7);

  const {
    data: { user },
    error: authError,
  } = await supabase.auth.getUser(accessToken);

  if (authError || !user) {
    return response.status(401).json({
      message: "Invalid or expired session.",
    });
  }

  const { noteId } = request.params;
  const supabaseAdmin = getSupabaseAdmin();

  // Retrieve the note.
  const { data: note, error: noteError } = await supabaseAdmin
    .schema("learning")
    .from("notes")
    .select("id, assignment_id, discipline, note_type, status")
    .eq("id", noteId)
    .maybeSingle();

  if (noteError) {
    console.error("Unable to load note:", noteError.message);

    return response.status(500).json({
      message: "Unable to load note.",
    });
  }

  if (!note) {
    return response.status(404).json({
      message: "Note not found.",
    });
  }

  // Allow deletion of supported discipline notes.
  if (
    !["Pharmacy", "Nursing", "Psychology"].includes(note.discipline) ||
    !NOTE_TYPES[note.discipline]?.includes(note.note_type)
  ) {
    return response.status(403).json({
      message: "This note type cannot be deleted here.",
    });
  }

  // Verify ownership of the case assignment.
  const { data: assignment, error: assignmentError } =
    await supabaseAdmin
      .schema("learning")
      .from("student_case_assignments")
      .select("id")
      .eq("id", note.assignment_id)
      .eq("student_id", user.id)
      .maybeSingle();

  if (assignmentError) {
    console.error(
      "Unable to verify note ownership:",
      assignmentError.message
    );

    return response.status(500).json({
      message: "Unable to verify note ownership.",
    });
  }

  if (!assignment) {
    return response.status(403).json({
      message: "You do not have access to this note.",
    });
  }

  // Only drafts can be deleted.
  if (note.status !== "Draft") {
    return response.status(409).json({
      message: "Only draft notes can be deleted.",
    });
  }

  // Delete only if the note is still a Draft.
  const { data: deleted, error: deleteError } = await supabaseAdmin
    .schema("learning")
    .from("notes")
    .delete()
    .eq("id", note.id)
    .eq("assignment_id", note.assignment_id)
    .eq("status", "Draft")
    .select("id")
    .maybeSingle();

  if (deleteError) {
    console.error("Unable to delete note:", deleteError.message);

    return response.status(500).json({
      message: "Unable to delete note.",
    });
  }

  if (!deleted) {
    return response.status(409).json({
      message: "Note status changed. Refresh and try again.",
    });
  }

  return response.json({
    message: "Draft deleted successfully.",
    deletedNoteId: deleted.id,
  });
});

studentRouter.patch(
  "/cases/:assignmentId/status",
  async (request, response) => {
    const authorization = request.headers.authorization;

    if (!authorization?.startsWith("Bearer ")) {
      return response.status(401).json({
        message: "Authentication required.",
      });
    }

    const accessToken = authorization.slice(7);

    const {
      data: { user },
      error: authError,
    } = await supabase.auth.getUser(accessToken);

    if (authError || !user) {
      return response.status(401).json({
        message: "Invalid or expired session.",
      });
    }

    const { assignmentId } = request.params;
    const { encounterStatus } = request.body;

    const validStatuses = [
      "Scheduled",
      "Checked in",
      "Roomed",
      "In progress",
      "Checked out",
    ];

    if (!validStatuses.includes(encounterStatus)) {
      return response.status(400).json({
        message: "Invalid encounter status.",
      });
    }

    const supabaseAdmin = getSupabaseAdmin();

    const { data, error } = await supabaseAdmin
      .schema("learning")
      .from("student_case_assignments")
      .update({
        encounter_status: encounterStatus,
        updated_at: new Date().toISOString(),
      })
      .eq("id", assignmentId)
      .eq("student_id", user.id)
      .select("id, case_id, encounter_status, updated_at")
      .maybeSingle();

    if (error) {
      console.error(
        "Unable to update encounter status:",
        error.message,
      );

      return response.status(500).json({
        message: "Unable to update encounter status.",
      });
    }

    if (!data) {
      return response.status(404).json({
        message: "Case assignment not found.",
      });
    }

    return response.json(data);
  },
);

studentRouter.post("/orders", async (request, response) => {
  const authorization = request.headers.authorization;

  if (!authorization?.startsWith("Bearer ")) {
    return response.status(401).json({
      message: "Authentication required.",
    });
  }

  const accessToken = authorization.slice(7);

  const {
    data: { user },
    error: authError,
  } = await supabase.auth.getUser(accessToken);

  if (authError || !user) {
    return response.status(401).json({
      message: "Invalid or expired session.",
    });
  }

  const { assignmentId, orders } = request.body;

  if (!assignmentId || !Array.isArray(orders)) {
    return response.status(400).json({
      message: "Assignment and orders are required.",
    });
  }

  const supabaseAdmin = getSupabaseAdmin();

  // Make sure this assignment belongs to the logged-in student.
  const { data: assignment, error: assignmentError } =
    await supabaseAdmin
      .schema("learning")
      .from("student_case_assignments")
      .select("id")
      .eq("id", assignmentId)
      .eq("student_id", user.id)
      .maybeSingle();

  if (assignmentError || !assignment) {
    return response.status(403).json({
      message: "You do not have access to this case.",
    });
  }

    // Orders are locked together with the note once it is submitted.
  const { data: lockingNote, error: lockingNoteError } = await supabaseAdmin
    .schema("learning")
    .from("notes")
    .select("status")
    .eq("assignment_id", assignmentId)
    .eq("note_type", "soap")
    .order("updated_at", { ascending: false })
    .limit(1)
    .maybeSingle();

  if (lockingNoteError) {
    console.error("Unable to check note status:", lockingNoteError.message);
    return response.status(500).json({ message: "Unable to save orders." });
  }

  if (lockingNote && ["Pending Review", "Approved"].includes(lockingNote.status)) {
    return response.status(409).json({
      message: "Orders are locked while your note is submitted or approved.",
    });
  }

  const existingOrders = orders.filter(
    (order) => typeof order.id === "number" && order.id < 1000000000000,
  );

  const newOrders = orders.filter(
    (order) => typeof order.id !== "number" || order.id >= 1000000000000,
  );

  for (const order of existingOrders) {
  const { error: updateError } = await supabaseAdmin
    .schema("learning")
    .from("orders")
    .update({
      order_type: order.type,
      order_name: order.name,
      status: "Draft",
      updated_at: new Date().toISOString(),
    })
    .eq("id", order.id)
    .eq("assignment_id", assignmentId);

  if (updateError) {
    console.error(
      "Unable to update order:",
      updateError.message,
    );

    return response.status(500).json({
      message: "Unable to save orders.",
    });
  }
}

  const existingOrderIds = existingOrders.map(
    (order) => order.id,
  );

  let deleteQuery = supabaseAdmin
    .schema("learning")
    .from("orders")
    .delete()
    .eq("assignment_id", assignmentId)
    .eq("status", "Draft");

  if (existingOrderIds.length > 0) {
    deleteQuery = deleteQuery.not(
      "id",
      "in",
      `(${existingOrderIds.join(",")})`,
    );
  }

  const { error: deleteError } = await deleteQuery;

  if (deleteError) {
    console.error(
      "Unable to remove deleted orders:",
      deleteError.message,
    );

    return response.status(500).json({
      message: "Unable to save orders.",
    });
  }

  let newSavedOrders = [];

  if (newOrders.length > 0) {
    const newOrdersToSave = newOrders.map((order) => ({
      assignment_id: assignmentId,
      order_type: order.type,
      order_name: order.name,
      status: "Draft",
    }));

    const { data, error } = await supabaseAdmin
      .schema("learning")
      .from("orders")
      .insert(newOrdersToSave)
      .select();

    if (error) {
      console.error(
        "Unable to save new orders:",
        error.message,
      );

      return response.status(500).json({
        message: "Unable to save orders.",
      });
    }

    newSavedOrders = data;
  }

  return response.status(200).json({
    message: "Orders saved successfully.",
  });
});

studentRouter.get(
  "/orders/:assignmentId",
  async (request, response) => {
    const authorization = request.headers.authorization;

    if (!authorization?.startsWith("Bearer ")) {
      return response.status(401).json({
        message: "Authentication required.",
      });
    }

    const accessToken = authorization.slice(7);

    const {
      data: { user },
      error: authError,
    } = await supabase.auth.getUser(accessToken);

    if (authError || !user) {
      return response.status(401).json({
        message: "Invalid or expired session.",
      });
    }

    const { assignmentId } = request.params;

    const supabaseAdmin = getSupabaseAdmin();

    const { data: assignment, error: assignmentError } =
      await supabaseAdmin
        .schema("learning")
        .from("student_case_assignments")
        .select("id")
        .eq("id", assignmentId)
        .eq("student_id", user.id)
        .maybeSingle();

    if (assignmentError || !assignment) {
      return response.status(403).json({
        message: "You do not have access to this case.",
      });
    }

    const { data, error } = await supabaseAdmin
      .schema("learning")
      .from("orders")
      .select("*")
      .eq("assignment_id", assignmentId)
      .order("id");

    if (error) {
      console.error(
        "Unable to load orders:",
        error.message,
      );

      return response.status(500).json({
        message: "Unable to load orders.",
      });
    }

    return response.json(data);
  },
);


studentRouter.post("/submissions", async (request, response) => {
  const authorization = request.headers.authorization;

  if (!authorization?.startsWith("Bearer ")) {
    return response.status(401).json({
      message: "Authentication required.",
    });
  }

  const {
    data: { user },
    error: authError,
  } = await supabase.auth.getUser(authorization.slice(7));

  if (authError || !user) {
    return response.status(401).json({
      message: "Invalid or expired session.",
    });
  }

  const { assignmentId } = request.body || {};

  if (!assignmentId) {
    return response.status(400).json({
      message: "Assignment is required.",
    });
  }

  const admin = getSupabaseAdmin();

  const { data: assignment, error: assignmentError } =
    await admin
      .schema("learning")
      .from("student_case_assignments")
      .select("id")
      .eq("id", assignmentId)
      .eq("student_id", user.id)
      .maybeSingle();

  if (assignmentError) {
    return response.status(500).json({
      message: "Unable to verify assignment.",
    });
  }

  if (!assignment) {
    return response.status(403).json({
      message: "You do not have access to this case.",
    });
  }

  const { data: note, error: noteError } = await admin
    .schema("learning")
    .from("notes")
    .select("id, status, content")
    .eq("assignment_id", assignmentId)
    .eq("note_type", "soap")
    .order("updated_at", { ascending: false })
    .limit(1)
    .maybeSingle();

  if (noteError) {
    return response.status(500).json({
      message: "Unable to load note.",
    });
  }

  if (!note || !note.content) {
    return response.status(400).json({
      message: "Save a SOAP note before submitting.",
    });
  }

  if (!["Draft", "Returned"].includes(note.status)) {
    return response.status(409).json({
      message: "This note cannot be submitted.",
    });
  }

  const { data: submitted, error: submitError } =
    await admin
      .schema("learning")
      .from("notes")
      .update({
        status: "Pending Review",
        updated_at: new Date().toISOString(),
      })
      .eq("id", note.id)
      .eq("assignment_id", assignmentId)
      .eq("status", note.status)
      .select()
      .maybeSingle();

  if (submitError) {
    console.error(submitError.message);
    return response.status(500).json({
      message: "Unable to submit documentation.",
    });
  }

  if (!submitted) {
    return response.status(409).json({
      message: "Submission status changed. Refresh and try again.",
    });
  }

  //Derek Change audit log for note submission
  try {
    await writeAuditLog( admin, {
      actor_id: user.id,
      action: "note.submitted",
      entity_type: "clinical_note",
      entity_id: String(submitted.id),
      details: {
        assignment_id: assignmentId,
        previous_status: note.status,
        new_status: "Pending Review",
      },
    });
    console.log("Audit log entry created for note submission.");
  } catch (error) {
    console.error("Error writing audit log:", error);
  }

  return response.json({
    message: "Submitted for instructor review.",
    note: submitted,
  });
});


studentRouter.get("/classes", async (request, response) => {
  const authorization = request.headers.authorization;

  if (!authorization?.startsWith("Bearer ")) {
    return response.status(401).json({ message: "Authentication required." });
  }

  const {
    data: { user },
    error: authError,
  } = await supabase.auth.getUser(authorization.slice(7));

  if (authError || !user) {
    return response.status(401).json({ message: "Invalid or expired session." });
  }

  const supabaseAdmin = getSupabaseAdmin();

  const { data: enrollments, error: enrollmentsError } = await supabaseAdmin
    .schema("school")
    .from("classroom_enrollments")
    .select("classroom_id, status, enrolled_at")
    .eq("student_id", user.id);

  if (enrollmentsError) {
    console.error("Unable to load enrollments:", enrollmentsError.message);
    return response.status(500).json({ message: "Unable to load your classes." });
  }

  if (!enrollments.length) return response.json([]);

  const classroomIds = enrollments.map((row) => row.classroom_id);

  const [classroomsResult, membershipsResult] = await Promise.all([
    supabaseAdmin
      .schema("school")
      .from("classrooms")
      .select("id, crn, full_name, short_name, room, term, status, discipline_subrole_id")
      .in("id", classroomIds),
    supabaseAdmin
      .schema("school")
      .from("classroom_group_members")
      .select("group_id, classroom_id")
      .eq("student_id", user.id)
      .in("classroom_id", classroomIds),
  ]);

  if (classroomsResult.error || membershipsResult.error) {
    console.error(
      "Unable to load classes:",
      classroomsResult.error?.message || membershipsResult.error?.message,
    );
    return response.status(500).json({ message: "Unable to load your classes." });
  }

  const memberships = membershipsResult.data;
  let groups = [];

  if (memberships.length) {
    const { data, error } = await supabaseAdmin
      .schema("school")
      .from("classroom_groups")
      .select("id, name")
      .in("id", memberships.map((row) => row.group_id));

    if (error) {
      console.error("Unable to load groups:", error.message);
      return response.status(500).json({ message: "Unable to load your classes." });
    }
    groups = data;
  }

  const groupNameById = new Map(groups.map((group) => [group.id, group.name]));
  const groupByClassroom = new Map(
    memberships.map((row) => [row.classroom_id, groupNameById.get(row.group_id) || null]),
  );
  const enrollmentByClassroom = new Map(
    enrollments.map((row) => [row.classroom_id, row]),
  );

  return response.json(
    classroomsResult.data.map((classroom) => ({
      ...classroom,
      enrollmentStatus: enrollmentByClassroom.get(classroom.id)?.status ?? null,
      group: groupByClassroom.get(classroom.id) || null,
    })),
  );
});

studentRouter.get("/classes/:classroomId", async (request, response) => {
  const authorization = request.headers.authorization;

  if (!authorization?.startsWith("Bearer ")) {
    return response.status(401).json({ message: "Authentication required." });
  }

  const {
    data: { user },
    error: authError,
  } = await supabase.auth.getUser(authorization.slice(7));

  if (authError || !user) {
    return response.status(401).json({ message: "Invalid or expired session." });
  }

  const { classroomId } = request.params;
  const supabaseAdmin = getSupabaseAdmin();

  // Only enrolled students may see a class.
  const { data: enrollment, error: enrollmentError } = await supabaseAdmin
    .schema("school")
    .from("classroom_enrollments")
    .select("status, enrolled_at")
    .eq("classroom_id", classroomId)
    .eq("student_id", user.id)
    .maybeSingle();

  if (enrollmentError) {
    console.error("Unable to check enrollment:", enrollmentError.message);
    return response.status(500).json({ message: "Unable to load this class." });
  }

  if (!enrollment) {
    return response.status(403).json({ message: "You are not enrolled in this class." });
  }

  const [classroomResult, instructorLinksResult, membershipResult] =
    await Promise.all([
      supabaseAdmin
        .schema("school")
        .from("classrooms")
        .select("id, crn, full_name, short_name, room, term, status, discipline_subrole_id")
        .eq("id", classroomId)
        .single(),
      supabaseAdmin
        .schema("school")
        .from("classroom_instructors")
        .select("instructor_id")
        .eq("classroom_id", classroomId),
      supabaseAdmin
        .schema("school")
        .from("classroom_group_members")
        .select("group_id")
        .eq("classroom_id", classroomId)
        .eq("student_id", user.id),
    ]);

  const firstError =
    classroomResult.error || instructorLinksResult.error || membershipResult.error;
  if (firstError) {
    console.error("Unable to load class detail:", firstError.message);
    return response.status(500).json({ message: "Unable to load this class." });
  }

  // Discipline name (Pharmacy, Physical Therapy, ...) from public.subroles.
  const { data: subrole } = await supabaseAdmin
    .from("subroles")
    .select("name")
    .eq("id", classroomResult.data.discipline_subrole_id)
    .maybeSingle();

  let group = null;
  let mateIds = [];
  const groupId = membershipResult.data[0]?.group_id;

  if (groupId) {
    const [groupResult, matesResult] = await Promise.all([
      supabaseAdmin
        .schema("school")
        .from("classroom_groups")
        .select("id, name")
        .eq("id", groupId)
        .single(),
      supabaseAdmin
        .schema("school")
        .from("classroom_group_members")
        .select("student_id")
        .eq("group_id", groupId)
        .neq("student_id", user.id),
    ]);

    if (groupResult.error || matesResult.error) {
      console.error(
        "Unable to load group:",
        groupResult.error?.message || matesResult.error?.message,
      );
      return response.status(500).json({ message: "Unable to load this class." });
    }

    group = groupResult.data;
    mateIds = matesResult.data.map((row) => row.student_id);
  }

  const instructorIds = instructorLinksResult.data.map((row) => row.instructor_id);
  const profileIds = [...new Set([...instructorIds, ...mateIds])];
  let profileNames = new Map();

  if (profileIds.length) {
    const { data: profiles, error: profilesError } = await supabaseAdmin
      .from("profiles")
      .select("id, first_name, last_name")
      .in("id", profileIds);

    if (profilesError) {
      console.error("Unable to load names:", profilesError.message);
      return response.status(500).json({ message: "Unable to load this class." });
    }

    profileNames = new Map(
      profiles.map((profile) => [
        profile.id,
        `${profile.first_name} ${profile.last_name}`.trim(),
      ]),
    );
  }

  // Surface only the cases assigned to this student in this classroom.  The
  // assignment is the source of truth here: a case can be reused in another
  // class without appearing in this student's current class workspace.
  const { data: assignments, error: assignmentsError } = await supabaseAdmin
    .schema("learning")
    .from("student_case_assignments")
    .select(`
      id,
      case_id,
      encounter_status,
      note_type,
      due_at,
      created_at,
      updated_at,
      case:cases (
        id,
        title,
        patient_name,
        patient_age,
        patient_sex,
        chief_complaint
      )
    `)
    .eq("classroom_id", classroomId)
    .eq("student_id", user.id)
    .order("due_at", { ascending: true, nullsFirst: false });

  if (assignmentsError) {
    console.error("Unable to load class assignments:", assignmentsError.message);
    return response.status(500).json({ message: "Unable to load this class." });
  }

  const assignmentIds = (assignments || []).map((assignment) => assignment.id);
  const caseIds = [...new Set((assignments || []).map((assignment) => assignment.case_id))];
  let latestNoteByAssignment = new Map();
  let latestReviewByNote = new Map();
  let scoreByReview = new Map();
  let possiblePointsByCase = new Map();
  let simulationStepByAssignment = new Map();

  if (assignmentIds.length) {
    const [notesResult, simulationStepsResult] = await Promise.all([
      supabaseAdmin
        .schema("learning")
        .from("notes")
        .select("id, assignment_id, status, updated_at")
        .in("assignment_id", assignmentIds)
        .order("updated_at", { ascending: false }),
      supabaseAdmin
        .schema("learning")
        .from("simulation_steps")
        .select("assignment_id, step_key, status")
        .in("assignment_id", assignmentIds),
    ]);
    const { data: notes, error: notesError } = notesResult;

    if (notesError) {
      console.error("Unable to load class notes:", notesError.message);
      return response.status(500).json({ message: "Unable to load this class." });
    }

    if (simulationStepsResult.error) {
      console.error("Unable to load simulation steps:", simulationStepsResult.error.message);
      return response.status(500).json({ message: "Unable to load this class." });
    }
    simulationStepByAssignment = new Map(
      (simulationStepsResult.data || []).map((step) => [step.assignment_id, step]),
    );

    for (const note of notes || []) {
      if (!latestNoteByAssignment.has(note.assignment_id)) {
        latestNoteByAssignment.set(note.assignment_id, note);
      }
    }

    const latestNotes = [...latestNoteByAssignment.values()];
    if (latestNotes.length) {
      const { data: reviews, error: reviewsError } = await supabaseAdmin
        .schema("learning")
        .from("note_reviews")
        .select("id, note_id, decision, comments, created_at")
        .in("note_id", latestNotes.map((note) => note.id))
        .order("created_at", { ascending: false });

      if (reviewsError) {
        console.error("Unable to load class reviews:", reviewsError.message);
        return response.status(500).json({ message: "Unable to load this class." });
      }

      for (const review of reviews || []) {
        if (!latestReviewByNote.has(review.note_id)) {
          latestReviewByNote.set(review.note_id, review);
        }
      }

      const reviewIds = [...latestReviewByNote.values()].map((review) => review.id);
      if (reviewIds.length) {
        const { data: scores, error: scoresError } = await supabaseAdmin
          .schema("learning")
          .from("review_scores")
          .select("review_id, points_awarded")
          .in("review_id", reviewIds);

        if (scoresError) {
          console.error("Unable to load class scores:", scoresError.message);
          return response.status(500).json({ message: "Unable to load this class." });
        }

        for (const score of scores || []) {
          scoreByReview.set(
            score.review_id,
            (scoreByReview.get(score.review_id) || 0) + Number(score.points_awarded || 0),
          );
        }
      }
    }

    if (caseIds.length) {
      const { data: criteria, error: criteriaError } = await supabaseAdmin
        .schema("learning")
        .from("rubric_criteria")
        .select("case_id, max_points")
        .in("case_id", caseIds);

      if (criteriaError) {
        console.error("Unable to load class rubric criteria:", criteriaError.message);
        return response.status(500).json({ message: "Unable to load this class." });
      }

      for (const criterion of criteria || []) {
        possiblePointsByCase.set(
          criterion.case_id,
          (possiblePointsByCase.get(criterion.case_id) || 0) + Number(criterion.max_points || 0),
        );
      }
    }
  }

  const cases = (assignments || []).map((assignment) => {
    const note = latestNoteByAssignment.get(assignment.id);
    const review = note ? latestReviewByNote.get(note.id) : null;
    const possiblePoints = possiblePointsByCase.get(assignment.case_id) || 0;
    const earnedPoints = review ? scoreByReview.get(review.id) || 0 : null;

    return {
      assignmentId: assignment.id,
      caseId: assignment.case_id,
      title: assignment.case?.title || "Untitled case",
      patientName: assignment.case?.patient_name || "Unknown patient",
      patientAge: assignment.case?.patient_age || null,
      patientSex: assignment.case?.patient_sex || null,
      chiefComplaint: assignment.case?.chief_complaint || null,
      encounterStatus: assignment.encounter_status || "Not started",
      noteType: assignment.note_type || "soap",
      dueAt: assignment.due_at,
      assignedAt: assignment.created_at,
      updatedAt: assignment.updated_at,
      noteStatus: note?.status || "Not started",
      simulationStepKey: simulationStepByAssignment.get(assignment.id)?.step_key || null,
      simulationStepStatus: simulationStepByAssignment.get(assignment.id)?.status || null,
      feedback: review
        ? {
            decision: review.decision,
            comments: review.comments,
            reviewedAt: review.created_at,
          }
        : null,
      grade: review && possiblePoints > 0
        ? { earnedPoints, possiblePoints }
        : null,
    };
  });

  // Announcements are optional until the classroom-announcements migration is
  // applied. Keeping the class endpoint usable before that rollout avoids
  // breaking the student dashboard during a staged deployment.
  const { data: announcements, error: announcementsError } = await supabaseAdmin
    .schema("school")
    .from("classroom_announcements")
    .select("id, title, body, is_pinned, created_at, updated_at")
    .eq("classroom_id", classroomId)
    .order("is_pinned", { ascending: false })
    .order("created_at", { ascending: false })
    .limit(6);

  const announcementsTableIsMissing = ["42P01", "PGRST205"].includes(
    announcementsError?.code,
  );

  if (announcementsError && !announcementsTableIsMissing) {
    console.error("Unable to load classroom announcements:", announcementsError.message);
    return response.status(500).json({ message: "Unable to load this class." });
  }

  return response.json({
    id: classroomResult.data.id,
    crn: classroomResult.data.crn,
    full_name: classroomResult.data.full_name,
    short_name: classroomResult.data.short_name,
    room: classroomResult.data.room,
    term: classroomResult.data.term,
    status: classroomResult.data.status,
    discipline: subrole?.name || null,
    enrollmentStatus: enrollment.status,
    enrolledAt: enrollment.enrolled_at,
    instructors: instructorIds.map((id) => profileNames.get(id)).filter(Boolean),
    group: group
      ? {
          name: group.name,
          teammates: mateIds.map((id) => profileNames.get(id)).filter(Boolean),
        }
      : null,
    cases,
    announcements: announcementsError ? [] : announcements || [],
  });
}

);

// assignment ids this student may read: their own, plus earlier steps of the
// same simulation, it returns null if the assignment isn't theirs
async function assignmentIdsForReading(learning, assignmentId, userId) {
  const { data: own, error: ownError } = await learning
    .from("student_case_assignments")
    .select("id")
    .eq("id", assignmentId)
    .eq("student_id", userId)
    .maybeSingle();
  if (ownError) throw ownError;
  if (!own) return null;

  const { data: step, error: stepError } = await learning
    .from("simulation_steps")
    .select("encounter_id, step_order")
    .eq("assignment_id", assignmentId)
    .maybeSingle();
  if (stepError) throw stepError;
  if (!step) return [own.id];

  const { data: steps, error: stepsError } = await learning
    .from("simulation_steps")
    .select("assignment_id")
    .eq("encounter_id", step.encounter_id)
    .lte("step_order", step.step_order)
    .not("assignment_id", "is", null);
  if (stepsError) throw stepsError;

  return steps.map((row) => row.assignment_id);
}

// GET vitals for a specific assignment
studentRouter.get("/assignments/:assignmentId/vitals", async (request, response) => {
  const authorization = request.headers.authorization;
  if (!authorization?.startsWith("Bearer ")) {
    return response.status(401).json({ message: "Authentication required." });
  }

  const accessToken = authorization.slice(7);
  const { data: { user }, error: authError } = await supabase.auth.getUser(accessToken);
  if (authError || !user) {
    return response.status(401).json({ message: "Invalid or expired session." });
  }

  try {
   
    const { assignmentId } = request.params;
    const learning = getSupabaseAdmin().schema("learning");

    const ids = await assignmentIdsForReading(learning, assignmentId, user.id);
    if (!ids) {
      return response.status(403).json({ message: "You do not have access to this case." });
    }

    const { data, error } = await learning
      .from("vitals")
      .select("*")
      .in("assignment_id", ids)
      .order("recorded_at", { ascending: false });

    if (error) throw error;
    return response.json(data);
  } catch (err) {
    console.error("Error fetching vitals endpoint:", err);
    return response.status(500).json({ message: err.message });
  }
});

// POST new vitals entry for an assignment
studentRouter.post("/assignments/:assignmentId/vitals", async (request, response) => {
  const authorization = request.headers.authorization;
  if (!authorization?.startsWith("Bearer ")) {
    return response.status(401).json({ message: "Authentication required." });
  }

  const accessToken = authorization.slice(7);
  const { data: { user }, error: authError } = await supabase.auth.getUser(accessToken);
  if (authError || !user) {
    return response.status(401).json({ message: "Invalid or expired session." });
  }
  
  try {
    const { assignmentId } = request.params;
    const {
      systolic,
      diastolic,
      heart_rate,
      temperature,
      respiratory_rate,
      spo2,
      weight_lbs,
      blood_glucose_mg_dl,
      recorded_at,
    } = request.body;

    const supabaseAdmin = getSupabaseAdmin();

    const { data, error } = await supabaseAdmin
      .schema("learning")
      .from("vitals")
      .insert([
        {
          assignment_id: assignmentId,
          systolic: systolic ? parseInt(systolic, 10) : null,
          diastolic: diastolic ? parseInt(diastolic, 10) : null,
          heart_rate: heart_rate ? parseInt(heart_rate, 10) : null,
          temperature: temperature ? parseFloat(temperature) : null,
          respiratory_rate: respiratory_rate ? parseInt(respiratory_rate, 10) : null,
          spo2: spo2 ? parseInt(spo2, 10) : null,
          weight_lbs: weight_lbs ? parseFloat(weight_lbs) : null,
          blood_glucose_mg_dl: blood_glucose_mg_dl ? parseInt(blood_glucose_mg_dl, 10) : null,
          recorded_at: recorded_at || new Date().toISOString(),
        },
      ])
      .select()
      .single();

    if (error) throw error;
    return response.status(201).json(data);
  } catch (err) {
    console.error("Error creating vitals endpoint:", err);
    return response.status(500).json({ message: err.message });
  }
});

// DELETE a vitals entry by ID
studentRouter.delete("/vitals/:vitalId", async (request, response) => {
  const authorization = request.headers.authorization;
  if (!authorization?.startsWith("Bearer ")) {
    return response.status(401).json({ message: "Authentication required." });
  }

  const accessToken = authorization.slice(7);
  const { data: { user }, error: authError } = await supabase.auth.getUser(accessToken);
  if (authError || !user) {
    return response.status(401).json({ message: "Invalid or expired session." });
  }

  const { vitalId } = request.params;
  const supabaseAdmin = getSupabaseAdmin();

  // Find the vital record and its assignment
  const { data: vital, error: vitalError } = await supabaseAdmin
    .schema("learning")
    .from("vitals")
    .select("id, assignment_id")
    .eq("id", vitalId)
    .maybeSingle();

  if (vitalError || !vital) {
    return response.status(404).json({ message: "Vitals record not found." });
  }

  // Verify that the logged-in student owns the case assignment
  const { data: assignment, error: assignmentError } = await supabaseAdmin
    .schema("learning")
    .from("student_case_assignments")
    .select("id")
    .eq("id", vital.assignment_id)
    .eq("student_id", user.id)
    .maybeSingle();

  if (assignmentError || !assignment) {
    return response.status(403).json({ message: "You do not have permission to delete this record." });
  }

  const { error: deleteError } = await supabaseAdmin
    .schema("learning")
    .from("vitals")
    .delete()
    .eq("id", vitalId);

  if (deleteError) {
    console.error("Unable to delete vital:", deleteError.message);
    return response.status(500).json({ message: "Unable to delete vitals record." });
  }

  return response.json({ message: "Vitals record deleted successfully.", deletedId: vitalId });
});
// GET lab orders for a specific assignment
studentRouter.get("/assignments/:assignmentId/lab-orders", async (request, response) => {
  const authorization = request.headers.authorization;
  if (!authorization?.startsWith("Bearer ")) {
    return response.status(401).json({ message: "Authentication required." });
  }

  const accessToken = authorization.slice(7);
  const { data: { user }, error: authError } = await supabase.auth.getUser(accessToken);
  if (authError || !user) {
    return response.status(401).json({ message: "Invalid or expired session." });
  }

  try {
    const { assignmentId } = request.params;
    const learning = getSupabaseAdmin().schema("learning");

    const ids = await assignmentIdsForReading(learning, assignmentId, user.id);
    if (!ids) {
      return response.status(403).json({ message: "You do not have access to this case." });
    }

    const { data, error } = await learning
      .from("lab_orders")
      .select("*")
      .in("assignment_id", ids)
      .order("ordered_at", { ascending: false });

    if (error) throw error;
    return response.json(data || []);
  } catch (err) {
    console.error("Error fetching lab orders endpoint:", err);
    return response.status(500).json({ message: err.message });
  }
});

// POST new lab order entry for an assignment
studentRouter.post("/assignments/:assignmentId/lab-orders", async (request, response) => {
  const authorization = request.headers.authorization;
  if (!authorization?.startsWith("Bearer ")) {
    return response.status(401).json({ message: "Authentication required." });
  }

  const accessToken = authorization.slice(7);
  const { data: { user }, error: authError } = await supabase.auth.getUser(accessToken);
  if (authError || !user) {
    return response.status(401).json({ message: "Invalid or expired session." });
  }

  try {
    const { assignmentId } = request.params;
    const {
      test_code,
      test_name,
      category,
      clinical_indication,
      fasting_required,
      specimen_type,
      priority,
      special_instructions,
    } = request.body;

    if (!test_name) {
      return response.status(400).json({ message: "Test name is required." });
    }

    const supabaseAdmin = getSupabaseAdmin();

    const { data, error } = await supabaseAdmin
      .schema("learning")
      .from("lab_orders")
      .insert([
        {
          assignment_id: assignmentId,
          test_code: test_code || null,
          test_name: test_name.trim(),
          category: category || "Chemistry",
          clinical_indication: clinical_indication || null,
          fasting_required: Boolean(fasting_required),
          specimen_type: specimen_type || null,
          priority: priority || "Routine",
          status: "Draft",
          special_instructions: special_instructions || null,
        },
      ])
      .select()
      .single();

    if (error) throw error;
    return response.status(201).json(data);
  } catch (err) {
    console.error("Error creating lab order endpoint:", err);
    return response.status(500).json({ message: err.message });
  }
});

// DELETE a lab order entry 
studentRouter.delete("/lab-orders/:orderId", async (request, response) => {
  const authorization = request.headers.authorization;
  if (!authorization?.startsWith("Bearer ")) {
    return response.status(401).json({ message: "Authentication required." });
  }

  const accessToken = authorization.slice(7);
  const { data: { user }, error: authError } = await supabase.auth.getUser(accessToken);
  if (authError || !user) {
    return response.status(401).json({ message: "Invalid or expired session." });
  }

  const { orderId } = request.params;
  const supabaseAdmin = getSupabaseAdmin();

  const { data: order, error: orderError } = await supabaseAdmin
    .schema("learning")
    .from("lab_orders")
    .select("id, assignment_id")
    .eq("id", orderId)
    .maybeSingle();

  if (orderError || !order) {
    return response.status(404).json({ message: "Lab order not found." });
  }

  const { data: assignment, error: assignmentError } = await supabaseAdmin
    .schema("learning")
    .from("student_case_assignments")
    .select("id")
    .eq("id", order.assignment_id)
    .eq("student_id", user.id)
    .maybeSingle();

  if (assignmentError || !assignment) {
    return response.status(403).json({ message: "You do not have permission to delete this lab order." });
  }

  const { error: deleteError } = await supabaseAdmin
    .schema("learning")
    .from("lab_orders")
    .delete()
    .eq("id", orderId);

  if (deleteError) {
    console.error("Unable to delete lab order:", deleteError.message);
    return response.status(500).json({ message: "Unable to delete lab order." });
  }

  return response.json({ message: "Lab order deleted successfully.", deletedId: orderId });
});

// UPDATE LAB but only if DRAFT
studentRouter.put("/lab-orders/:orderId", async (request, response) => {
  const authorization = request.headers.authorization;
  if (!authorization?.startsWith("Bearer ")) {
    return response.status(401).json({ message: "Authentication required." });
  }

  const accessToken = authorization.slice(7);
  const { data: { user }, error: authError } = await supabase.auth.getUser(accessToken);
  if (authError || !user) {
    return response.status(401).json({ message: "Invalid or expired session." });
  }

  const { orderId } = request.params;
  const {
    test_code,
    test_name,
    category,
    clinical_indication,
    fasting_required,
    specimen_type,
    priority,
    special_instructions,
  } = request.body;

  const supabaseAdmin = getSupabaseAdmin();

  const { data: existing, error: fetchError } = await supabaseAdmin
    .schema("learning")
    .from("lab_orders")
    .select("id, assignment_id, status")
    .eq("id", orderId)
    .maybeSingle();

  if (fetchError || !existing) {
    return response.status(404).json({ message: "Lab order not found." });
  }

  if (existing.status !== "Draft") {
    return response.status(400).json({ message: "Only draft lab orders can be modified." });
  }

  const { data: assignment, error: assignmentError } = await supabaseAdmin
    .schema("learning")
    .from("student_case_assignments")
    .select("id")
    .eq("id", existing.assignment_id)
    .eq("student_id", user.id)
    .maybeSingle();

  if (assignmentError || !assignment) {
    return response.status(403).json({ message: "Permission denied." });
  }

  const { data, error } = await supabaseAdmin
    .schema("learning")
    .from("lab_orders")
    .update({
      test_code: test_code || null,
      test_name: test_name?.trim() || existing.test_name,
      category: category || "Chemistry",
      clinical_indication: clinical_indication || null,
      fasting_required: Boolean(fasting_required),
      specimen_type: specimen_type || null,
      priority: priority || "Routine",
      special_instructions: special_instructions || null,
      updated_at: new Date().toISOString(),
    })
    .eq("id", orderId)
    .select()
    .single();

  if (error) {
    return response.status(500).json({ message: error.message });
  }

  return response.json(data);
});

// PATCH lab order status, submitting the order
studentRouter.patch("/lab-orders/:orderId/status", async (request, response) => {
  const authorization = request.headers.authorization;
  if (!authorization?.startsWith("Bearer ")) {
    return response.status(401).json({ message: "Authentication required." });
  }

  const accessToken = authorization.slice(7);
  const { data: { user }, error: authError } = await supabase.auth.getUser(accessToken);
  if (authError || !user) {
    return response.status(401).json({ message: "Invalid or expired session." });
  }

  const { orderId } = request.params;
  const { status } = request.body;

  if (!["Draft", "Submitted", "Ordered"].includes(status)) {
    return response.status(400).json({ message: "Invalid order status." });
  }

  const supabaseAdmin = getSupabaseAdmin();

  const { data: existing, error: fetchError } = await supabaseAdmin
    .schema("learning")
    .from("lab_orders")
    .select("id, assignment_id")
    .eq("id", orderId)
    .maybeSingle();

  if (fetchError || !existing) {
    return response.status(404).json({ message: "Lab order not found." });
  }

  const { data: assignment, error: assignmentError } = await supabaseAdmin
    .schema("learning")
    .from("student_case_assignments")
    .select("id")
    .eq("id", existing.assignment_id)
    .eq("student_id", user.id)
    .maybeSingle();

  if (assignmentError || !assignment) {
    return response.status(403).json({ message: "Permission denied." });
  }

  const { data, error } = await supabaseAdmin
    .schema("learning")
    .from("lab_orders")
    .update({ status, updated_at: new Date().toISOString() })
    .eq("id", orderId)
    .select()
    .single();

  if (error) {
    return response.status(500).json({ message: error.message });
  }

  return response.json(data);
});

// The student's rubric, points and feedback for one assignment.
studentRouter.get("/assignments/:assignmentId/grading", async (request, response) => {
  const authorization = request.headers.authorization;

  if (!authorization?.startsWith("Bearer ")) {
    return response.status(401).json({ message: "Authentication required." });
  }

  const {
    data: { user },
    error: authError,
  } = await supabase.auth.getUser(authorization.slice(7));

  if (authError || !user) {
    return response.status(401).json({ message: "Invalid or expired session." });
  }

  try {
    const learning = getSupabaseAdmin().schema("learning");

    // The assignment must belong to this student.
    const { data: assignment, error: assignmentError } = await learning
      .from("student_case_assignments")
      .select("id, case_id, due_at")
      .eq("id", request.params.assignmentId)
      .eq("student_id", user.id)
      .maybeSingle();

    if (assignmentError) throw assignmentError;

    if (!assignment) {
      return response.status(403).json({
        message: "You do not have access to this case.",
      });
    }

        // Simulation work is graded once for the whole team (simulation_reviews).
    let simulationReview = null;
    let simulationGraded = true;

    const { data: simStep, error: simStepError } = await learning
      .from("simulation_steps")
      .select("encounter_id")
      .eq("assignment_id", assignment.id)
      .maybeSingle();

    if (simStepError) throw simStepError;

    if (simStep) {
      const [reviewResult, caseResult] = await Promise.all([
        learning
          .from("simulation_reviews")
          .select("status, points, overall_feedback, student_feedback, reviewed_at")
          .eq("encounter_id", simStep.encounter_id)
          .maybeSingle(),
        learning
          .from("cases")
          .select("is_graded")
          .eq("id", assignment.case_id)
          .maybeSingle(),
      ]);

      if (reviewResult.error) throw reviewResult.error;
      if (caseResult.error) throw caseResult.error;

      simulationReview = reviewResult.data || null;
      simulationGraded = caseResult.data?.is_graded !== false;
    }

    const [rubricResult, notesResult] = await Promise.all([
      learning
        .from("rubric_criteria")
        .select("id, description, max_points, position")
        .eq("case_id", assignment.case_id)
        .order("position"),
      learning.from("notes")
              .select("id, status, updated_at")
              .eq("assignment_id", assignment.id)
              .order("updated_at", { ascending: false }),
    ]);

    if (rubricResult.error) throw rubricResult.error;
    if (notesResult.error) throw notesResult.error;

    const noteIds = (notesResult.data || []).map((note) => note.id);

    // Latest instructor review across this assignment's notes.
        // Every instructor review for this assignment's notes, newest first.
    let review = null;
    let attempts = 0;

    if (noteIds.length > 0) {
      const { data, error } = await learning
        .from("note_reviews")
        .select("id, decision, comments, created_at")
        .in("note_id", noteIds)
        .order("created_at", { ascending: false });

      if (error) throw error;

      review = data?.[0] || null;
      attempts = data?.length || 0;
    }

    // Points and per-criterion feedback saved with that review.
    const scoresByCriterion = new Map();

    if (review) {
      const { data, error } = await learning
        .from("review_scores")
        .select("criterion_id, points_awarded, feedback")
        .eq("review_id", review.id);

      if (error) throw error;

      for (const row of data || []) {
        scoresByCriterion.set(row.criterion_id, row);
      }
    }

    // The full rubric, with points filled in where the instructor scored.
    let rubric = (rubricResult.data || []).map((criterion) => {
      const score = scoresByCriterion.get(criterion.id);

      return {
        id: criterion.id,
        description: criterion.description,
        maxPoints: Number(criterion.max_points),
        points: score ? Number(score.points_awarded) : null,
        feedback: score?.feedback || null,
      };
    });

        let reviewOut = review
      ? {
          decision: review.decision,
          comments: review.comments,
          created_at: review.created_at,
        }
      : null;

    if (simulationReview) {
      // Everyone on the team sees the team grade and overall feedback,
      // plus only their own note, never a teammate's.
      const ownFeedback = simulationReview.student_feedback?.[user.id];

      reviewOut = {
        decision: simulationReview.status,
        comments: [
          simulationReview.overall_feedback,
          ownFeedback ? `Feedback for you: ${ownFeedback}` : "",
        ]
          .filter(Boolean)
          .join("\n\n"),
        created_at: simulationReview.reviewed_at,
      };

      rubric = simulationGraded
        ? rubric.map((item, index) => ({
            ...item,
            points: index === 0 ? Number(simulationReview.points ?? 0) : 0,
          }))
        : [];
    }


    return response.json({
      review: reviewOut,
      rubric,
      dueAt: assignment.due_at,
      attempts,
      noteStatus: notesResult.data?.[0]?.status || null,
      totalPoints: rubric.reduce((sum, item) => sum + (item.points ?? 0), 0),
      totalMax: rubric.reduce((sum, item) => sum + item.maxPoints, 0),
      scoredCount: rubric.filter((item) => item.points !== null).length,
    });
  } catch (error) {
    console.error("Unable to load grading:", error.message || error);

    return response.status(500).json({ message: "Unable to load grading." });
  }
});

// ---- Simulation (shared encounter) ----
async function loadSimulationStep(request, response) {
  const token = (request.get("authorization") || "").replace(/^Bearer\s+/i, "");
  if (!token) {
    response.status(401).json({ message: "Missing access token." });
    return null;
  }
  const { data: authData, error: authError } = await supabase.auth.getUser(token);
  if (authError || !authData?.user) {
    response.status(401).json({ message: "Your session has expired." });
    return null;
  }

  const admin = getSupabaseAdmin();
  const learning = admin.schema("learning");
  const { data: step, error } = await learning
    .from("simulation_steps")
    .select("id, encounter_id, step_key, step_order, student_id, status, assignment_id, instructions")
    .eq("assignment_id", request.params.assignmentId)
    .maybeSingle();
  if (error) throw error;
  if (!step) {
    response.status(404).json({ message: "This assignment is not part of a simulation." });
    return null;
  }
  if (step.student_id !== authData.user.id) {
    response.status(403).json({ message: "You do not have access to this case." });
    return null;
  }
  return { admin, learning, step };
}

// The whole encounter as this student should see it:
studentRouter.get("/assignments/:assignmentId/encounter", async (request, response) => {
  try {
    const ctx = await loadSimulationStep(request, response);
    if (!ctx) return;
    const { admin, learning, step } = ctx;

    const [encounterResult, stepsResult] = await Promise.all([
      learning
        .from("simulation_encounters")
        .select("id, case_id, status, shared_data, referral_subrole_id")
        .eq("id", step.encounter_id)
        .single(),
      learning
        .from("simulation_steps")
        .select("step_key, step_order, student_id, assignment_id, status, completed_at")
        .eq("encounter_id", step.encounter_id)
        .order("step_order"),
    ]);
    if (encounterResult.error) throw encounterResult.error;
    if (stepsResult.error) throw stepsResult.error;

    const studentIds = [...new Set(stepsResult.data.map((s) => s.student_id))];
    const { data: people, error: peopleError } = await admin
      .from("profiles")
      .select("id, first_name, last_name")
      .in("id", studentIds);
    if (peopleError) throw peopleError;
    const nameById = new Map(
      (people || []).map((p) => [p.id, `${p.first_name || ""} ${p.last_name || ""}`.trim()]),
    );
    const labelByKey = new Map(SIMULATION_STEPS.map((d) => [d.key, d.label]));
    const encounter = encounterResult.data;

    return response.json({
      encounterId: encounter.id,
      caseId: encounter.case_id,
      status: encounter.status,
      sharedData: encounter.shared_data || {},
      referralSubroleId: encounter.referral_subrole_id,
      current: {
        stepKey: step.step_key,
        stepOrder: step.step_order,
        status: step.status,
        canEdit: step.status === "open" && encounter.status === "active",
        instructions: step.instructions || "",
      },
      steps: stepsResult.data.map((s) => ({
        order: s.step_order,
        key: s.step_key,
        label: labelByKey.get(s.step_key) || s.step_key,
        status: s.status,
        studentName: nameById.get(s.student_id) || "Unknown student",
        isMine: s.step_order === step.step_order,
      })),
      // Lets the vitals/notes/labs routes read everything in this encounter
      assignmentIds: stepsResult.data.map((s) => s.assignment_id).filter(Boolean),
    });
  } catch (error) {
    console.error("Unable to load simulation encounter:", error);
    return response.status(500).json({ message: "Unable to load this simulation." });
  }
});

// Save this step's data into its own key of shared_data:
studentRouter.patch("/assignments/:assignmentId/encounter-data", async (request, response) => {
  try {
    const ctx = await loadSimulationStep(request, response);
    if (!ctx) return;
    const { learning, step } = ctx;

    const data = request.body?.data;
    if (!data || typeof data !== "object" || Array.isArray(data) || JSON.stringify(data).length > 20000) {
      return response.status(400).json({ message: "Send the fields to save as an object." });
    }
    if (step.status !== "open") {
      return response.status(409).json({ message: "This step is not open." });
    }

    const { data: encounter, error: encounterError } = await learning
      .from("simulation_encounters")
      .select("id, status, shared_data")
      .eq("id", step.encounter_id)
      .single();
    if (encounterError) throw encounterError;
    if (encounter.status !== "active") {
      return response.status(409).json({ message: "This simulation is already finished." });
    }

    const key = SHARED_KEY_BY_STEP[step.step_key];
    const current = encounter.shared_data || {};
    const merged = { ...current, [key]: { ...(current[key] || {}), ...data } };

    const { error: updateError } = await learning
      .from("simulation_encounters")
      .update({ shared_data: merged, updated_at: new Date().toISOString() })
      .eq("id", encounter.id);
    if (updateError) throw updateError;

    return response.json({ sharedData: merged, message: "Saved." });
  } catch (error) {
    console.error("Unable to save encounter data:", error);
    return response.status(500).json({ message: "Unable to save your changes." });
  }
});

// Finish this step and open the next one for the next student:
studentRouter.post("/assignments/:assignmentId/complete-step", async (request, response) => {
  try {
    const ctx = await loadSimulationStep(request, response);
    if (!ctx) return;
    const { learning, step } = ctx;

    if (step.status !== "open") {
      return response.status(409).json({ message: "This step is not open." });
    }

    const { data: encounter, error: encounterError } = await learning
      .from("simulation_encounters")
      .select("id, status, shared_data")
      .eq("id", step.encounter_id)
      .single();
    if (encounterError) throw encounterError;
    if (encounter.status !== "active") {
      return response.status(409).json({ message: "This simulation is already finished." });
    }

    const problems = await stepRequirementProblems(learning, {
      step,
      assignmentId: step.assignment_id,
      sharedData: encounter.shared_data || {},
    });
    if (problems.length) {
      return response.status(400).json({ message: problems[0], problems });
    }

    // Mark done only if still open:
    const { data: claimed, error: claimError } = await learning
      .from("simulation_steps")
      .update({ status: "done", completed_at: new Date().toISOString() })
      .eq("id", step.id)
      .eq("status", "open")
      .select("id")
      .maybeSingle();
    if (claimError) throw claimError;
    if (!claimed) {
      return response.status(409).json({ message: "This step was already completed." });
    }

    const { data: nextStep, error: nextError } = await learning
      .from("simulation_steps")
      .select("id, student_id")
      .eq("encounter_id", step.encounter_id)
      .eq("step_order", step.step_order + 1)
      .maybeSingle();
    if (nextError) throw nextError;

    if (!nextStep) {
      await learning
        .from("simulation_encounters")
        .update({ status: "completed", updated_at: new Date().toISOString() })
        .eq("id", step.encounter_id);
      return response.json({ message: "Simulation complete.", completed: true });
    }

    // The next student gets a normal assignment copied from this one:
    try {
      const { data: current, error: currentError } = await learning
        .from("student_case_assignments")
        .select("case_id, classroom_id, due_at, note_type")
        .eq("id", step.assignment_id)
        .single();
      if (currentError) throw currentError;

      await openStep(learning, {
        step: nextStep,
        caseId: current.case_id,
        classroomId: current.classroom_id,
        dueAt: current.due_at,
        noteType: current.note_type,
        encounterStatus: "Checked in",
      });
    } catch (openError) {
      // Undo "done" so the student isn't stuck with nobody next in line:
      await learning
        .from("simulation_steps")
        .update({ status: "open", completed_at: null })
        .eq("id", step.id);
      throw openError;
    }

    return response.json({ message: "Step completed. The next role has been notified.", completed: false });
  } catch (error) {
    console.error("Unable to complete simulation step:", error);
    return response.status(500).json({ message: "Unable to complete this step." });
  }
});



async function getOwnedNoteForAttachments(request, response, noteId) {
  const authorization = request.headers.authorization;
  if (!authorization?.startsWith("Bearer ")) {
    response.status(401).json({ message: "Authentication required." });
    return null;
  }

  const accessToken = authorization.slice(7);
  const {
    data: { user },
    error: authError,
  } = await supabase.auth.getUser(accessToken);

  if (authError || !user) {
    response.status(401).json({ message: "Invalid or expired session." });
    return null;
  }

  const supabaseAdmin = getSupabaseAdmin();
  const learning = supabaseAdmin.schema("learning");

  const { data: note, error: noteError } = await learning
    .from("notes")
    .select("id, assignment_id, status")
    .eq("id", noteId)
    .maybeSingle();

  if (noteError) {
    console.error("Unable to load note:", noteError.message);
    response.status(500).json({ message: "Unable to load note." });
    return null;
  }

  if (!note) {
    response.status(404).json({ message: "Note not found." });
    return null;
  }

  const { data: assignment, error: assignmentError } = await learning
    .from("student_case_assignments")
    .select("id, assignment_id:id")
    .eq("id", note.assignment_id)
    .eq("student_id", user.id)
    .maybeSingle();

  if (assignmentError) {
    console.error("Unable to verify assignment:", assignmentError.message);
    response.status(500).json({ message: "Unable to verify case assignment." });
    return null;
  }

  if (!assignment) {
    response.status(403).json({ message: "You do not have access to this note." });
    return null;
  }

  return { supabaseAdmin, learning, user, note };
}

studentRouter.get("/notes/:noteId/attachments", async (request, response) => {
  try {
    const context = await getOwnedNoteForAttachments(
      request,
      response,
      request.params.noteId,
    );
    if (!context) return;

    const { learning, note } = context;

    const [
      linkedVitalsRes,
      linkedLabOrdersRes,
      assignmentVitalsRes,
      assignmentLabOrdersRes,
    ] = await Promise.all([
      learning
        .from("note_vitals")
        .select("vital_id")
        .eq("note_id", note.id),
      learning
        .from("note_lab_orders")
        .select("lab_order_id")
        .eq("note_id", note.id),
      learning
        .from("vitals")
        .select("*")
        .eq("assignment_id", note.assignment_id)
        .order("recorded_at", { ascending: false }),
      learning
        .from("lab_orders")
        .select("*")
        .eq("assignment_id", note.assignment_id)
        .order("ordered_at", { ascending: false }),
    ]);

    const queryError =
      linkedVitalsRes.error ||
      linkedLabOrdersRes.error ||
      assignmentVitalsRes.error ||
      assignmentLabOrdersRes.error;

    if (queryError) {
      console.error("Unable to load note attachments:", queryError.message);
      return response.status(500).json({ message: "Unable to load note attachments." });
    }

    const linkedVitalIdSet = new Set(
      (linkedVitalsRes.data || []).map((row) => Number(row.vital_id)),
    );
    const linkedLabOrderIdSet = new Set(
      (linkedLabOrdersRes.data || []).map((row) => Number(row.lab_order_id)),
    );

    const vitals = assignmentVitalsRes.data || [];
    const labOrders = assignmentLabOrdersRes.data || [];

    const attachedVitals = vitals.filter((v) => linkedVitalIdSet.has(Number(v.id)));
    const attachedLabOrders = labOrders.filter((o) =>
      linkedLabOrderIdSet.has(Number(o.id)),
    );

    return response.json({
      noteId: note.id,
      vitalId: attachedVitals[0]?.id ?? null,
      vitals: attachedVitals,
      labOrderIds: attachedLabOrders.map((o) => o.id),
      labOrders: attachedLabOrders,
      availableVitals: vitals,
      availableLabOrders: labOrders,
    });
  } catch (error) {
    console.error("Error fetching note attachments:", error);
    return response.status(500).json({ message: "Unable to load note attachments." });
  }
});

studentRouter.put("/notes/:noteId/attachments", async (request, response) => {
  try {
    const context = await getOwnedNoteForAttachments(
      request,
      response,
      request.params.noteId,
    );
    if (!context) return;

    const { supabaseAdmin, learning, user, note } = context;

    if (["Pending Review", "Approved"].includes(note.status)) {
      return response.status(409).json({
        message:
          "Attachments are locked while this note is under review or approved.",
      });
    }

    if (!["Draft", "Returned"].includes(note.status)) {
      return response.status(409).json({
        message: "Attachments cannot be updated in this note status.",
      });
    }

    const body = request.body || {};
    const rawVitalId = body.vitalId ?? null;
    const rawLabOrderIds = Array.isArray(body.labOrderIds) ? body.labOrderIds : null;

    if (
      rawVitalId !== null &&
      rawVitalId !== "" &&
      (!Number.isSafeInteger(Number(rawVitalId)) || Number(rawVitalId) <= 0)
    ) {
      return response.status(400).json({ message: "Invalid vital selection." });
    }

    if (rawLabOrderIds === null) {
      return response.status(400).json({ message: "labOrderIds must be an array." });
    }

    const normalizedLabOrderIds = [];
    for (const rawId of rawLabOrderIds) {
      const numId = Number(rawId);
      if (!Number.isSafeInteger(numId) || numId <= 0) {
        return response.status(400).json({ message: "Invalid lab order ID." });
      }
      if (!normalizedLabOrderIds.includes(numId)) {
        normalizedLabOrderIds.push(numId);
      }
    }

    const vitalId =
      rawVitalId === null || rawVitalId === "" ? null : Number(rawVitalId);

    // Verify selected vital (at most 1) belongs to this assignment
    let selectedVital = null;
    if (vitalId !== null) {
      const { data: vitalRow, error: vitalError } = await learning
        .from("vitals")
        .select("*")
        .eq("id", vitalId)
        .eq("assignment_id", note.assignment_id)
        .maybeSingle();

      if (vitalError) throw vitalError;
      if (!vitalRow) {
        return response.status(400).json({
          message: "Selected vital entry does not belong to this case assignment.",
        });
      }
      selectedVital = vitalRow;
    }

    // Verify selected lab orders belong to this assignment and have no duplicate test_name
    let selectedLabOrders = [];
    if (normalizedLabOrderIds.length > 0) {
      const { data: orderRows, error: ordersError } = await learning
        .from("lab_orders")
        .select("*")
        .eq("assignment_id", note.assignment_id)
        .in("id", normalizedLabOrderIds);

      if (ordersError) throw ordersError;

      if ((orderRows || []).length !== normalizedLabOrderIds.length) {
        return response.status(400).json({
          message: "One or more selected lab orders do not belong to this case assignment.",
        });
      }

      const byId = new Map((orderRows || []).map((row) => [Number(row.id), row]));
      selectedLabOrders = normalizedLabOrderIds.map((id) => byId.get(id)).filter(Boolean);

      const seenTestNames = new Set();
      for (const order of selectedLabOrders) {
        const key = String(order.test_name || "").trim().toLowerCase();
        if (!key) continue;
        if (seenTestNames.has(key)) {
          return response.status(400).json({
            message: `Duplicate lab test "${order.test_name.trim()}" cannot be attached to the same note.`,
          });
        }
        seenTestNames.add(key);
      }
    }

    // Replace note_vitals rows for this note
    const { error: deleteVitalsError } = await learning
      .from("note_vitals")
      .delete()
      .eq("note_id", note.id);
    if (deleteVitalsError) throw deleteVitalsError;

    if (selectedVital) {
      const { error: insertVitalError } = await learning
        .from("note_vitals")
        .insert({ note_id: note.id, vital_id: selectedVital.id });
      if (insertVitalError) throw insertVitalError;
    }

    // Replace note_lab_orders rows for this note
    const { error: deleteOrdersError } = await learning
      .from("note_lab_orders")
      .delete()
      .eq("note_id", note.id);
    if (deleteOrdersError) throw deleteOrdersError;

    if (selectedLabOrders.length > 0) {
      const { error: insertOrdersError } = await learning
        .from("note_lab_orders")
        .insert(
          selectedLabOrders.map((order) => ({
            note_id: note.id,
            lab_order_id: order.id,
          })),
        );
      if (insertOrdersError) throw insertOrdersError;
    }

    try {
      await writeAuditLog(supabaseAdmin, {
        actor_id: user.id,
        action: "note.attachments_updated",
        entity_type: "clinical_note",
        entity_id: String(note.id),
        details: {
          assignment_id: note.assignment_id,
          vital_id: selectedVital?.id ?? null,
          lab_order_ids: selectedLabOrders.map((o) => o.id),
        },
      });
    } catch (auditError) {
      console.error("Unable to record note attachment update:", auditError);
    }

    return response.json({
      message: "Note attachments saved.",
      noteId: note.id,
      vitalId: selectedVital?.id ?? null,
      vitals: selectedVital ? [selectedVital] : [],
      labOrderIds: selectedLabOrders.map((o) => o.id),
      labOrders: selectedLabOrders,
    });
  } catch (error) {
    console.error("Error updating note attachments:", error);
    return response.status(500).json({ message: "Unable to save note attachments." });
  }
});
export default studentRouter;
