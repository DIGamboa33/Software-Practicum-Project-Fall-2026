import { useEffect, useState } from "react";
import { useSearchParams } from "react-router-dom";
import { createPortal } from "react-dom";
import {
  fetchStudentCases,
  fetchStudentPsychologyNotes,
  saveStudentNote,
  updateStudentNote,
  submitStudentPharmacyNote,
  fetchStudentClassroomInstructors,
  deleteStudentPharmacyNote,
} from "../lib/api";

const TEMPLATES = {
  "psychology_soap": {
    "label": "Psychology SOAP Note",
    "sections": [
      [
        "Subjective",
        [
          [
            "chiefComplaint",
            "Chief Complaint"
          ],
          [
            "psychologicalSymptoms",
            "Psychological Symptoms"
          ],
          [
            "psychosocialHistory",
            "Psychosocial History"
          ],
          [
            "patientConcerns",
            "Patient Concerns"
          ],
          [
            "progressSincePreviousSession",
            "Progress Since Previous Session"
          ]
        ]
      ],
      [
        "Objective",
        [
          [
            "appearanceAndBehavior",
            "Appearance and Behavior"
          ],
          [
            "moodAndAffect",
            "Mood and Affect"
          ],
          [
            "speechAndThoughtProcess",
            "Speech and Thought Process"
          ],
          [
            "cognitionAndOrientation",
            "Cognition and Orientation"
          ],
          [
            "insightAndJudgment",
            "Insight and Judgment"
          ],
          [
            "relevantTestingResults",
            "Relevant Testing Results"
          ]
        ]
      ],
      [
        "Assessment",
        [
          [
            "psychologicalAssessment",
            "Psychological Assessment"
          ],
          [
            "diagnosticImpressions",
            "Diagnostic Impressions"
          ],
          [
            "functionalLimitations",
            "Functional Limitations"
          ],
          [
            "riskAssessment",
            "Risk Assessment"
          ],
          [
            "protectiveFactors",
            "Protective Factors"
          ]
        ]
      ],
      [
        "Plan",
        [
          [
            "therapeuticInterventions",
            "Therapeutic Interventions"
          ],
          [
            "treatmentGoals",
            "Treatment Goals"
          ],
          [
            "safetyPlan",
            "Safety Plan"
          ],
          [
            "patientEducation",
            "Patient Education"
          ],
          [
            "followUpReferrals",
            "Follow-up / Referrals"
          ]
        ]
      ]
    ]
  },
  "psychology_testing": {
    "label": "Psychological / Neuropsychological Testing",
    "sections": [
      [
        "Background",
        [
          [
            "reasonForTesting",
            "Reason for Testing"
          ],
          [
            "relevantHistory",
            "Relevant History"
          ]
        ]
      ],
      [
        "Testing",
        [
          [
            "testsAdministered",
            "Tests Administered"
          ],
          [
            "behavioralObservations",
            "Behavioral Observations"
          ],
          [
            "testResults",
            "Test Results"
          ]
        ]
      ],
      [
        "Interpretation",
        [
          [
            "clinicalInterpretation",
            "Clinical Interpretation"
          ],
          [
            "validityLimitations",
            "Validity / Limitations"
          ],
          [
            "recommendations",
            "Recommendations"
          ]
        ]
      ]
    ]
  },
  "psychology_treatment_plan": {
    "label": "Psychology Treatment Plan",
    "sections": [
      [
        "Assessment",
        [
          [
            "presentingProblems",
            "Presenting Problems"
          ],
          [
            "diagnosisClinicalImpression",
            "Diagnosis / Clinical Impression"
          ]
        ]
      ],
      [
        "Goals",
        [
          [
            "shortTermGoals",
            "Short-Term Goals"
          ],
          [
            "longTermGoals",
            "Long-Term Goals"
          ]
        ]
      ],
      [
        "Interventions",
        [
          [
            "therapeuticInterventions",
            "Therapeutic Interventions"
          ],
          [
            "treatmentFrequencyAndDuration",
            "Treatment Frequency and Duration"
          ],
          [
            "riskAssessmentAndSafetyPlan",
            "Risk Assessment and Safety Plan"
          ]
        ]
      ],
      [
        "Evaluation",
        [
          [
            "progressEvaluation",
            "Progress Evaluation"
          ],
          [
            "reviewDateFollowUp",
            "Review Date / Follow-up"
          ]
        ]
      ]
    ]
  },
  "psychology_phone": {
    "label": "Phone Note",
    "sections": [
      [
        "Call Details",
        [
          [
            "dateTimeOfCall",
            "Date / Time of Call"
          ],
          [
            "callerPersonContacted",
            "Caller / Person Contacted"
          ],
          [
            "callDirection",
            "Call Direction"
          ],
          [
            "reasonForCall",
            "Reason for Call"
          ],
          [
            "summaryOfConversation",
            "Summary of Conversation"
          ],
          [
            "psychologicalAssessment",
            "Psychological Assessment"
          ],
          [
            "actionsTakenRecommendations",
            "Actions Taken / Recommendations"
          ],
          [
            "callOutcomeResponse",
            "Call Outcome / Response"
          ],
          [
            "followUpRequired",
            "Follow-up Required"
          ]
        ]
      ]
    ]
  },
  "psychology_telehealth": {
    "label": "Telehealth Visit Note",
    "sections": [
      [
        "Visit Information",
        [
          [
            "visitDateTime",
            "Visit Date / Time"
          ],
          [
            "telehealthPlatformMethod",
            "Telehealth Platform / Method"
          ],
          [
            "participantsPresent",
            "Participants Present"
          ],
          [
            "patientLocation",
            "Patient Location"
          ],
          [
            "providerLocation",
            "Provider Location"
          ],
          [
            "patientConsentForTelehealth",
            "Patient Consent for Telehealth"
          ],
          [
            "reasonForVisit",
            "Reason for Visit"
          ]
        ]
      ],
      [
        "Subjective",
        [
          [
            "chiefComplaint",
            "Chief Complaint"
          ],
          [
            "psychologicalSymptoms",
            "Psychological Symptoms"
          ],
          [
            "relevantHistory",
            "Relevant History"
          ],
          [
            "patientConcerns",
            "Patient Concerns"
          ]
        ]
      ],
      [
        "Objective",
        [
          [
            "remoteMentalStatusObservations",
            "Remote Mental Status Observations"
          ],
          [
            "moodAndAffect",
            "Mood and Affect"
          ],
          [
            "behaviorAndCognition",
            "Behavior and Cognition"
          ],
          [
            "limitationsOfRemoteAssessment",
            "Limitations of Remote Assessment"
          ]
        ]
      ],
      [
        "Assessment & Plan",
        [
          [
            "clinicalAssessment",
            "Clinical Assessment"
          ],
          [
            "riskAssessment",
            "Risk Assessment"
          ],
          [
            "therapeuticInterventions",
            "Therapeutic Interventions"
          ],
          [
            "safetyPlan",
            "Safety Plan"
          ],
          [
            "patientEducationCounseling",
            "Patient Education / Counseling"
          ],
          [
            "followUpNextSteps",
            "Follow-up / Next Steps"
          ]
        ]
      ]
    ]
  }
};

const uid = () => crypto.randomUUID();

function mapDatabaseNote(note) {
  const stored =
    note.content && typeof note.content === "object"
      ? note.content
      : {};

  return {
    id: note.id,
    title: note.title || stored.title || "Untitled Note",
    type: note.note_type || stored.type || "psychology_soap",
    status: note.status || "Draft",
    content:
      stored.content && typeof stored.content === "object"
        ? stored.content
        : stored,
    vitals: stored.vitals || {},
    problems: Array.isArray(stored.problems) ? stored.problems : [],
    medications: Array.isArray(stored.medications)
      ? stored.medications
      : [],
    createdAt: note.created_at,
    updatedAt: note.updated_at,
    submittedAt: note.submitted_at || stored.submittedAt || null,
    feedback: note.feedback || null,
    fromDatabase: true,
  };
}

const shown = (value) => {
  if (value == null || value === "") return "Not provided";

  if (Array.isArray(value)) {
    return value.map(shown).join(", ") || "Not provided";
  }

  return typeof value === "object"
    ? JSON.stringify(value)
    : String(value);
};

const formatDate = (value) =>
  value ? new Date(value).toLocaleString() : "—";

const locked = (note) =>
  ["Pending Review", "Submitted", "Approved", "Signed"].includes(
    note?.status
  );

const row = {
  display: "flex",
  gap: ".75rem",
  flexWrap: "wrap",
  alignItems: "center",
};

const box = {
  padding: "1rem",
  marginBottom: "1rem",
};

const modal = {
  position: "fixed",
  inset: 0,
  zIndex: 1000,
  background: "#0009",
  display: "grid",
  placeItems: "center",
  padding: "1rem",
};

function Field({
  label,
  value,
  change,
  type = "textarea",
  options,
  disabled,
}) {
  return (
    <label
      className="detail-field"
      style={{ display: "block", marginBottom: "1rem" }}
    >
      <span style={{ display: "block", marginBottom: 6 }}>
        {label}
      </span>

      {options ? (
        <select
          value={value ?? ""}
          disabled={disabled}
          onChange={(e) => change(e.target.value)}
        >
          {options.map((option) => {
            const item =
              typeof option === "string"
                ? { value: option, label: option }
                : option;

            return (
              <option key={item.value} value={item.value}>
                {item.label}
              </option>
            );
          })}
        </select>
      ) : type === "textarea" ? (
        <textarea
          rows={3}
          value={value ?? ""}
          disabled={disabled}
          onChange={(e) => change(e.target.value)}
          style={{ width: "100%", boxSizing: "border-box" }}
        />
      ) : (
        <input
          type={type}
          value={value ?? ""}
          disabled={disabled}
          onChange={(e) => change(e.target.value)}
        />
      )}
    </label>
  );
}

function Details({ items }) {
  return items.map(([label, value]) => (
    <p key={label}>
      <strong>{label}:</strong> {shown(value)}
    </p>
  ));
}

export default function PsychologyNotesPage({
  onNavigate,
  user,
  selectedCaseId,
  embedded = false,
}) {
  const [params] = useSearchParams();
  const caseId =
    selectedCaseId ?? params.get("id") ?? params.get("caseId");

  const [patient, setPatient] = useState(null);
  const [notes, setNotes] = useState([]);
  const [draft, setDraft] = useState(null);
  const [tab, setTab] = useState(0);
  const [editor, setEditor] = useState(null);
  const [showPatient, setShowPatient] = useState(false);
  const [loading, setLoading] = useState(true);
  const [notesLoading, setNotesLoading] = useState(false);
  const [saving, setSaving] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState("");
  const [message, setMessage] = useState("");

  const [showInstructorPicker, setShowInstructorPicker] = useState(false);
  const [instructors, setInstructors] = useState([]);
  const [instructorsLoading, setInstructorsLoading] = useState(false);
  const [instructorsError, setInstructorsError] = useState("");
    useEffect(() => {
    if (!showInstructorPicker || !patient?.assignment_id) return;

    let active = true;

    async function loadInstructors() {
      setInstructorsLoading(true);
      setInstructorsError("");
      setInstructors([]);

      try {
        const result = await fetchStudentClassroomInstructors(
          patient.assignment_id
        );

        if (active) {
          setInstructors(
            Array.isArray(result)
              ? result
              : Array.isArray(result?.instructors) ? result.instructors : []
          );
        }
      } catch (err) {
        if (active) {
          setInstructorsError(
            err.message || "Unable to load classroom instructors."
          );
        }
      } finally {
        if (active) setInstructorsLoading(false);
      }
    }

    loadInstructors();

    return () => {
      active = false;
    };
  }, [showInstructorPicker, patient?.assignment_id]);
  const saved = notes.find((note) => note.id === draft?.id);
  const readOnly = locked(draft);
  const template = TEMPLATES[draft?.type] || TEMPLATES.psychology_soap;
  const [sectionName, sectionFields] =
    template.sections[tab] || template.sections[0];

  const soap = draft?.type === "psychology_soap";
  const content = draft?.content || {};
  const chart = [
    ["Chief Complaint", patient?.chief_complaint],
    ["Medical / Surgical History", patient?.history],
    ["Chart Diagnoses", patient?.diagnoses ?? patient?.diagnosis],
    ["Current Medications", patient?.medications],
    ["Allergies", patient?.allergies],
  ];

  useEffect(() => {
    let active = true;

    async function load() {
      setLoading(true);
      setError("");
      setPatient(null);

      try {
        if (!caseId) throw new Error("No case selected.");

        const result = await fetchStudentCases();
        const cases = Array.isArray(result)
          ? result
          : result?.cases || [];

        const found =
          cases.find(
            (item) => String(item.id) === String(caseId)
          ) ||
          cases.find(
            (item) => String(item.assignment_id) === String(caseId)
          );

        if (!found) throw new Error("Case not found.");
        if (active) setPatient(found);
      } catch (err) {
        if (active) setError(err.message);
      } finally {
        if (active) setLoading(false);
      }
    }

    load();

    return () => {
      active = false;
    };
  }, [caseId]);

  useEffect(() => {
    if (!patient?.assignment_id) {
      setNotes([]);
      setDraft(null);
      return;
    }

    let active = true;

    async function loadNotes() {
      setNotesLoading(true);
      setError("");
      setDraft(null);
      setEditor(null);

      try {
        const records = await fetchStudentPsychologyNotes(
          patient.assignment_id
        );

        if (active) setNotes((Array.isArray(records) ? records : []).map(mapDatabaseNote));
      } catch (err) {
        if (active) {
          setError(err.message || "Unable to load Psychology notes.");
          setNotes([]);
        }
      } finally {
        if (active) setNotesLoading(false);
      }
    }

    loadNotes();

    return () => {
      active = false;
    };
  }, [patient?.assignment_id]);

  async function persist(note, close = false) {
    if (
      !patient?.assignment_id ||
      !note ||
      saving ||
      locked(note)
    ) {
      return false;
    }

    if (editor) {
      setError("Save or cancel the open editor first.");
      return false;
    }

    setSaving(true);
    setError("");

    try {
      const title =
        note.title?.trim() ||
        TEMPLATES[note.type]?.label ||
        "Untitled Note";

      const noteContent = {
        content: note.content || {},
        vitals: note.vitals || {},
        problems: note.problems || [],
        medications: note.medications || [],
      };

      const record = note.fromDatabase
        ? await updateStudentNote(note.id, {
            title,
            content: noteContent,
          })
        : await saveStudentNote({
            assignmentId: patient.assignment_id,
            discipline: "Psychology",
            noteType: note.type,
            title,
            content: noteContent,
          });

      const updated = mapDatabaseNote(record);

      setNotes((current) => [
        updated,
        ...current.filter(
          (item) => String(item.id) !== String(updated.id)
        ),
      ]);

      setDraft(close ? null : updated);
      setMessage("Draft saved to database.");
      window.dispatchEvent(new Event("notes-updated"));

      return true;
    } catch (err) {
      setError(err.message || "Unable to save note.");
      return false;
    } finally {
      setSaving(false);
    }
  }

  async function submitNote() {
    if (!draft?.fromDatabase || !draft?.id) {
      setError("Save this note before submitting.");
      return;
    }

    if (draft.dirty) {
      setError("Save your latest changes before submitting.");
      return;
    }

    if (editor) {
      setError("Save or cancel the open editor first.");
      return;
    }

    if (!["Draft", "Returned"].includes(draft.status)) {
      setError("This note cannot be submitted.");
      return;
    }

    if (saving || submitting) return;

    if (
      instructorsLoading ||
      instructorsError ||
      !instructors.length
    ) {
      setError("No eligible classroom instructors available.");
      return;
    }

    setSubmitting(true);
    setError("");
    setMessage("");

    try {
      const result = await submitStudentPharmacyNote(draft.id);

      const updated = mapDatabaseNote(result.note);

      setNotes((current) =>
        current.map((note) =>
          String(note.id) === String(updated.id)
            ? updated
            : note
        )
      );

      setDraft(updated);
      setShowInstructorPicker(false);
      setMessage("Note submitted for instructor review.");
      window.dispatchEvent(new Event("notes-updated"));
    } catch (err) {
      setError(err.message || "Unable to submit note.");
    } finally {
      setSubmitting(false);
    }
  }

  async function deleteDraft(note) {
    if (!note || saving || deleting) return;

    if (note.status !== "Draft") {
      setError("Only draft notes can be deleted.");
      return;
    }

    const confirmed = window.confirm(
      `Permanently delete "${note.title || "Untitled Note"}"? This cannot be undone.`
    );

    if (!confirmed) return;

    if (!note.fromDatabase) {
      setNotes((current) =>
        current.filter(
          (item) => String(item.id) !== String(note.id)
        )
      );

      if (String(draft?.id) === String(note.id)) {
        setDraft(null);
        setEditor(null);
      }

      setMessage("Unsaved draft discarded.");
      return;
    }

    setDeleting(true);
    setError("");
    setMessage("");

    try {
      await deleteStudentPharmacyNote(note.id);

      setNotes((current) =>
        current.filter(
          (item) => String(item.id) !== String(note.id)
        )
      );

      if (String(draft?.id) === String(note.id)) {
        setDraft(null);
        setEditor(null);
      }

      setMessage("Draft deleted successfully.");
      window.dispatchEvent(new Event("notes-updated"));
    } catch (err) {
      setError(err.message || "Unable to delete draft.");
    } finally {
      setDeleting(false);
    }
  }

  function update(patch) {
    if (readOnly || !draft || saving) return;

    setDraft((current) =>
      current ? { ...current, ...patch, dirty: true } : current
    );

    setMessage("Unsaved changes");
  }

  const contentField = (field, value) =>
    update({
      content: {
        ...content,
        [field]: value,
      },
    });

  const fields = (
    list,
    values,
    change,
    disabled = readOnly
  ) =>
    list.map(([key, label]) => (
      <Field
        key={key}
        label={label}
        value={values[key]}
        disabled={disabled}
        change={(value) => change(key, value)}
      />
    ));

  function open(note) {
    if (
      editor &&
      !window.confirm("Discard open editor changes?")
    ) {
      return;
    }

    setDraft(
      note
        ? {
            ...note,
            content: note.content || {},
            vitals: note.vitals || {},
            problems: note.problems || [],
            medications: note.medications || [],
          }
        : {
            id: uid(),
            fromDatabase: false,
            title: "",
            type: "psychology_soap",
            status: "Draft",
            content: {},
            vitals: {},
            problems: [],
            medications: [],
          }
    );

    setEditor(null);
    setTab(0);
    setMessage("");
  }

  if (loading) {
    return (
      <div
        className={
          embedded ? "" : "dashboard-page content-page"
        }
      >
        Loading notes...
      </div>
    );
  }

  if (!patient) {
    return (
      <div
        className={
          embedded ? "" : "dashboard-page content-page"
        }
      >
        <p role="alert">{error || "Case not found."}</p>

        {!embedded && (
          <button
            className="secondary-button"
            onClick={() => onNavigate?.("overview")}
          >
            Back to My Cases
          </button>
        )}
      </div>
    );
  }

  return (
    <div
      className={
        embedded
          ? "pharmacy-notes-embedded"
          : "dashboard-page content-page"
      }
    >
      {!embedded && (
        <section className="page-heading">
          <div>
            <p className="section-label">
              Student Documentation
            </p>
            <h1>Psychology Notes</h1>
            <p>
              {patient.patient_name} · {patient.title}
            </p>
          </div>

          <div style={row}>
            <button
              className="secondary-button"
              onClick={() => setShowPatient(true)}
            >
              Patient Information
            </button>

            <button
              className="secondary-button"
              onClick={() =>
                onNavigate?.("caseDetail", { caseId })
              }
            >
              Back to Case
            </button>
          </div>
        </section>
      )}

      {error && <p role="alert">{error}</p>}

      {!draft ? (
        <section className="panel data-panel">
          <div className="case-section-heading">
            <h2>Existing Notes</h2>

            <button
              className="primary-button"
              onClick={() => open(null)}
            >
              + New Note
            </button>
          </div>

          {notesLoading ? (
            <p>Loading Psychology notes...</p>
          ) : !notes.length ? (
            <p>No notes created yet.</p>
          ) : (
            <div className="table-wrap">
              <table>
                <thead>
                  <tr>
                    {[
                      "Action",
                      "Status",
                      "Title",
                      "Note Type",
                      "Updated",
                    ].map((heading) => (
                      <th key={heading}>{heading}</th>
                    ))}
                  </tr>
                </thead>

                <tbody>
                  {notes.map((note) => (
                    <tr
                      key={`${
                        note.fromDatabase ? "db" : "local"
                      }-${note.id}`}
                    >
                      <td style={{ whiteSpace: "nowrap" }}>
                        <button
                          type="button"
                          className="secondary-button"
                          onClick={() => open(note)}
                        >
                          {locked(note) ? "View" : "Continue"}
                        </button>

                        {note.status === "Draft" && (
                          <button
                            type="button"
                            className="secondary-button"
                            style={{
                              marginLeft: "8px",
                              color: "#dc2626",
                              borderColor: "#dc2626",
                            }}
                            disabled={saving || deleting}
                            onClick={() => deleteDraft(note)}
                          >
                            {deleting
                              ? "Deleting..."
                              : "Delete"}
                          </button>
                        )}
                      </td>

                      <td>{note.status || "Draft"}</td>
                      <td>{note.title}</td>

                      <td>
                        {TEMPLATES[note.type]?.label ||
                          note.type}
                      </td>

                      <td>{formatDate(note.updatedAt)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </section>
      ) : (
        <section className="panel data-panel">
          <div className="case-section-heading">
            <div>
              <h2>
                {readOnly
                  ? "View Note"
                  : saved
                    ? "Edit Note"
                    : "New Note"}
              </h2>
              <small role="status">{message}</small>
            </div>

            <button
              className="secondary-button"
              onClick={() => {
                if (
                  (!draft.dirty ||
                    window.confirm(
                      "Discard unsaved changes?"
                    )) &&
                  (!editor ||
                    window.confirm(
                      "Discard open editor changes?"
                    ))
                ) {
                  setDraft(null);
                  setEditor(null);
                }
              }}
            >
              Back to Notes
            </button>
          </div>

          <div className="detail-form-grid">
            <Field
              label="Note Title"
              type="text"
              value={draft.title}
              disabled={readOnly}
              change={(title) => update({ title })}
            />

            <Field
              label="Note Type"
              value={draft.type}
              disabled={readOnly || draft.fromDatabase}
              options={Object.entries(TEMPLATES).map(
                ([value, item]) => ({
                  value,
                  label: item.label,
                })
              )}
              change={(type) => {
                if (type === draft.type) return;

                update({
                  type,
                  content: {},
                  vitals: {},
                  problems: [],
                  medications: [],
                });

                setTab(0);
                setEditor(null);
              }}
            />
          </div>

          <p>
            <strong>Patient:</strong>{" "}
            {patient.patient_name} ·{" "}
            <strong>Author:</strong>{" "}
            {user?.full_name ||
              user?.name ||
              "Current Student"}
          </p>

          <p>
            <strong>Status:</strong>{" "}
            {draft.status || "Draft"}
            {draft.submittedAt &&
              ` · Submitted: ${formatDate(draft.submittedAt)}`}
          </p>

          {draft.feedback && (
            <div className="panel" style={box}>
              <h3>Instructor Feedback</h3>

              <p>
                <strong>Decision:</strong>{" "}
                {draft.feedback.decision || "Not provided"}
              </p>

              <p>
                <strong>Comments:</strong>{" "}
                {draft.feedback.comments ||
                  "No comments provided."}
              </p>

              <p>
                <strong>Reviewed:</strong>{" "}
                {formatDate(draft.feedback.created_at)}
              </p>
            </div>
          )}

          {readOnly && (
            <p>
              This note is read-only while its status is{" "}
              <strong>{draft.status}</strong>.
            </p>
          )}

          <nav aria-label="Note sections" style={row}>
            {template.sections.map(([name], index) => (
              <button
                key={name}
                type="button"
                className={
                  tab === index
                    ? "primary-button"
                    : "secondary-button"
                }
                onClick={() => {
                  setEditor(null);
                  setTab(index);
                }}
              >
                {name}
              </button>
            ))}
          </nav>

          <div
            key={`${draft.type}-${tab}`}
            style={{
              height: "min(60vh, 550px)",
              minHeight: 280,
              overflowY: "auto",
              padding: "1.5rem",
              marginTop: "1rem",
              border: "1px solid #ddd",
              borderRadius: 8,
            }}
          >
            <h3>{sectionName}</h3>

            {soap && tab === 0 && (
              <>
                <div className="panel" style={box}>
                  <h4>Patient Chart (Read-only)</h4>
                  <Details items={chart} />
                </div>

                <h4>Patient-Reported Information</h4>
              </>
            )}

            {fields(
              sectionFields,
              content,
              contentField
            )}

          </div>

          <div
            className="form-actions"
            style={{
              ...row,
              justifyContent: "space-between",
              marginTop: "1.5rem",
            }}
          >
            <div style={row}>
              <button
                className="secondary-button"
                disabled={!tab}
                onClick={() => {
                  setEditor(null);
                  setTab(tab - 1);
                }}
              >
                Previous
              </button>

              <button
                className="secondary-button"
                disabled={
                  tab === template.sections.length - 1
                }
                onClick={() => {
                  setEditor(null);
                  setTab(tab + 1);
                }}
              >
                Next
              </button>
            </div>

            <div style={row}>
              {!readOnly && (
                <>
                  {draft.status === "Draft" && (
                    <button
                      type="button"
                      className="secondary-button"
                      style={{
                        color: "#dc2626",
                        borderColor: "#dc2626",
                      }}
                      disabled={saving || deleting}
                      onClick={() => deleteDraft(draft)}
                    >
                      {deleting
                        ? "Deleting..."
                        : "Delete Draft"}
                    </button>
                  )}

                  <button
                    type="button"
                    className="secondary-button"
                    disabled={
                      saving || submitting || notesLoading
                    }
                    onClick={() => persist(draft, false)}
                  >
                    {saving ? "Saving..." : "Save Draft"}
                  </button>

                  {draft.fromDatabase &&
                    ["Draft", "Returned"].includes(
                      draft.status
                    ) && (
                      <button
                        type="button"
                        className="primary-button"
                        disabled={
                          saving ||
                          submitting ||
                          notesLoading ||
                          draft.dirty ||
                          Boolean(editor)
                        }
                      onClick={() => {
                        setError("");
                        setInstructors([]);
                        setInstructorsError("");
                        setInstructorsLoading(true);
                        setShowInstructorPicker(true);
                      }}
                      >
                        {submitting
                          ? "Submitting..."
                          : "Submit for Review"}
                      </button>
                    )}
                </>
              )}
            </div>
          </div>
        </section>
      )}

      {showInstructorPicker && createPortal(
      <div
        style={{
          position: "fixed",
          inset: 0,
          zIndex: 9999,
          display: "flex",
          alignItems: "center",
          justifyContent: "center",
          background: "rgba(0, 0, 0, 0.6)",
          padding: "20px",
          boxSizing: "border-box",
          overflow: "hidden",
        }}
      >
        <section
          className="panel data-panel"
          role="dialog"
          aria-modal="true"
          aria-labelledby="instructor-picker-title"
          style={{
            position: "relative",
            inset: "auto",
            transform: "none",
            margin: 0,
            width: "100%",
            maxWidth: "560px",
            maxHeight: "calc(100dvh - 40px)",
            overflowY: "auto",
            boxSizing: "border-box",
            background: "#ffffff",
            borderRadius: "16px",
            padding: "28px",
            flexShrink: 0,
          }}
        >
          <h2 id="instructor-picker-title">
            Submit for Instructor Review
          </h2>

          <p>
            Your note will be available to your classroom instructors
            for review and grading.
          </p>

          <div
            style={{
              padding: "12px",
              border: "1px solid #e2e8f0",
              borderRadius: "8px",
              marginBottom: "16px",
            }}
          >
            <strong>Classroom Instructors</strong>

            {instructorsLoading ? (
              <p>Loading instructors...</p>
            ) : instructorsError ? (
              <p role="alert" style={{ color: "#dc2626" }}>
                {instructorsError}
              </p>
            ) : instructors.length === 0 ? (
              <p>No eligible classroom instructors found.</p>
            ) : (
              <ul style={{ paddingLeft: "20px", marginBottom: 0 }}>
                {instructors.map((instructor) => (
                  <li key={instructor.id}>
                    {instructor.name}
                  </li>
                ))}
              </ul>
            )}
          </div>

          <p>
            After submission, your note will be read-only
            until returned for revision.
          </p>

          {error && <p role="alert">{error}</p>}

          <div style={row}>
            <button
              type="button"
              className="secondary-button"
              disabled={submitting}
              onClick={() => {
                setShowInstructorPicker(false);
                setError("");
              }}
            >
              Cancel
            </button>

            <button
              type="button"
              className="primary-button"
              disabled={
                submitting ||
                instructorsLoading ||
                Boolean(instructorsError) ||
                !instructors.length
              }
              onClick={() => submitNote()}
            >
              {submitting ? "Submitting..." : "Submit"}
            </button>
          </div>
        </section>
      </div>,
      document.body
    )}

      {showPatient && (
        <div
          style={modal}
          onMouseDown={(event) => {
            if (event.target === event.currentTarget) {
              setShowPatient(false);
            }
          }}
        >
          <section
            className="panel data-panel"
            role="dialog"
            aria-modal="true"
            style={{
              maxWidth: 650,
              maxHeight: "85vh",
              overflowY: "auto",
              width: "100%",
            }}
          >
            <h2>Patient Information</h2>

            <Details
              items={[
                ["Name", patient.patient_name],
                [
                  "Date of Birth",
                  patient.date_of_birth ?? patient.dob,
                ],
                [
                  "MRN",
                  patient.mrn ?? patient.medical_record_number,
                ],
                ["Age", patient.patient_age],
                ["Sex", patient.patient_sex],
                ...chart,
                ["Clinical Results", patient.results],
              ]}
            />

            <button
              className="secondary-button"
              onClick={() => setShowPatient(false)}
            >
              Close
            </button>
          </section>
        </div>
      )}
    </div>
  );
}