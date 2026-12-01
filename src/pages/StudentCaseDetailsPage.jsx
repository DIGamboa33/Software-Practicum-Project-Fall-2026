
import { useEffect, useState } from "react";
import { useSearchParams } from "react-router-dom";
import PharmacyNotesPage from "./PharmacyNotesPage";
import NursingNotesPage from "./NursingNotesPage";
import PsychologyNotesPage from "./PsychologyNotesPage";
import VitalEntryForm from "../components/VitalEntryForm";
import VitalsDetailModal from "../components/VitalsDetailModal";
import StudentLabOrderForm from "../components/StudentLabOrderForm";
import LabOrderDetailModal from "../components/LabOrderDetailModal";
import { fetchStudentVitals, createStudentVital, deleteStudentVital } from "../lib/api";
import { fetchStudentLabOrders, updateStudentLabOrder, updateStudentLabOrderStatus, deleteStudentLabOrder } from "../lib/api";
import { fetchStudentNoteAttachments, saveStudentNoteAttachments } from "../lib/api";
import { fetchStudentGrading } from "../lib/api";
import InstructorFeedback from "../components/InstructorFeedback";
import {
  fetchStudentCases,
  fetchStudentPharmacyNotes,
  fetchStudentNursingNotes,
  updateStudentCaseStatus,
} from "../lib/api";
import StudentMedicationsPage from "./StudentMedicationsPage";
import { trainingCases } from "../lib/trainingcases";
import { useNurseSimulation } from "../lib/useNurseSimulation";
import ReferralsCasePage from "../components/ReferralsCasePage";
import { useEncounter } from "../lib/useEncounter";
import FrontDeskCheckInForm from "../components/FrontDeskCheckInForm.jsx";

const TABS = [
  "Instructions",
  "Overview",
  "Medications",
  "Labs",
  "Notes",
  "Appointments",
  "Referrals",
  "Vitals",
];

const STATUSES = [
  "Scheduled",
  "Checked in",
  "Roomed",
  "In progress",
  "Checked out",
];

const ACTIONS = {
  Scheduled: "Check In",
  "Checked in": "Mark as Roomed",
  Roomed: "Start Encounter",
  "In progress": "Check Out",
};


const MINT = "#78e3d1";

function display(value) {
  return value == null || value === ""
    ? "Not recorded"
    : String(value);
}

function formatDate(value) {
  if (!value) return "Not recorded";

  const date = new Date(value);
  return Number.isNaN(date.getTime())
    ? String(value)
    : date.toLocaleDateString();
}

function sortRecent(items, keys) {
  if (!Array.isArray(items)) return [];

  const getTime = (item) => {
    const value = keys.map((key) => item?.[key]).find(Boolean);
    return new Date(value || 0).getTime() || 0;
  };

  return [...items].sort((a, b) => getTime(b) - getTime(a));
}

function Value({ value }) {
  if (value == null || value === "") return "Not recorded";

  if (Array.isArray(value)) {
    if (!value.length) return "Not recorded";

    return (
      <ul>
        {value.map((item, index) => (
          <li key={item?.id ?? index}>
            <Value value={item} />
          </li>
        ))}
      </ul>
    );
  }

  if (typeof value === "object") {
    return (
      <dl>
        {Object.entries(value)
          .filter(
            ([key]) =>
              !["id", "patient_id", "profile_id"].includes(key)
          )
          .map(([key, item]) => (
            <div key={key}>
              <dt>{key.replaceAll("_", " ")}</dt>
              <dd>
                <Value value={item} />
              </dd>
            </div>
          ))}
      </dl>
    );
  }

  return String(value);
}

function Card({ title, action, fullWidth = false, children }) {
  return (
    <section
      className="panel data-panel case-section"
      style={{
        gridColumn: fullWidth ? "1 / -1" : undefined,
        minWidth: 0,
      }}
    >
      <div className="case-section-heading">
        <h2>{title}</h2>
        {action}
      </div>
      {children}
    </section>
  );
}

function Row({ label, value }) {
  return (
    <div className="detail-field">
      <dt>{label}</dt>
      <dd>
        <Value value={value} />
      </dd>
    </div>
  );
}

const SIMULATION_STATE_LABELS = {
  notstarted: "Not started",
  inprogress: "In progress",
  waiting: "Step completed, waiting on the other roles",
  complete: "Simulation complete",
};

function SimulationStatusCard({
  stateKey,
  dueAt,
  graded = false,
  isScored = false,
  totalPoints,
  totalMax,
  rubric = [],
}) {
  const tile = {
    padding: "12px 14px",
    border: "1px solid #e2e8f0",
    borderRadius: 10,
    background: "#f8fafc",
  };
  const label = { margin: 0, fontSize: 12, color: "#64748b", fontWeight: 600 };
  const value = { margin: "4px 0 0", fontSize: 17, fontWeight: 700 };
  const due = dueAt
    ? new Date(dueAt).toLocaleString([], { dateStyle: "medium", timeStyle: "short" })
    : "No due date";

  const gradeText = !graded
    ? "Not required"
    : isScored
      ? `${totalPoints} / ${totalMax}`
      : "Not graded yet";

  return (
    <Card title="Status" fullWidth>
      <div
        style={{
          display: "grid",
          gridTemplateColumns: "repeat(auto-fit, minmax(190px, 1fr))",
          gap: 10,
        }}
      >
        <div style={tile}>
          <p style={label}>Your step</p>
          <p style={value}>{SIMULATION_STATE_LABELS[stateKey] || "Not started"}</p>
        </div>
        <div style={tile}>
          <p style={label}>{graded ? "Grade" : "Grading"}</p>
          <p style={value}>{gradeText}</p>
        </div>
        <div style={tile}>
          <p style={label}>Due</p>
          <p style={value}>{due}</p>
        </div>
      </div>

      {graded && rubric.length > 0 && (
        <div
          style={{
            marginTop: 14,
            padding: 14,
            border: "1px solid #d6e4f7",
            borderRadius: 10,
            background: "#f0f6ff",
          }}
        >
          <div style={{ display: "flex", justifyContent: "space-between", marginBottom: 10 }}>
            <strong>Rubric</strong>
            <span style={{ color: "#64748b", fontSize: 14 }}>{totalMax} points</span>
          </div>

          {rubric.map((criterion, index) => {
            const max = criterion.points ?? criterion.max_points ?? totalMax;
            return (
              <div
                key={criterion.id ?? index}
                style={{
                  display: "flex",
                  justifyContent: "space-between",
                  padding: "12px 16px",
                  background: "#fff",
                  border: "1px solid #e2e8f0",
                  borderRadius: 8,
                  marginTop: index ? 8 : 0,
                }}
              >
                <span>{criterion.description}</span>
                <strong>
                  {isScored ? totalPoints : "–"} / {max}
                </strong>
              </div>
            );
          })}
        </div>
      )}
    </Card>
  );
}

function DataTable({ columns, rows, onRowClick }) {
  if (!rows.length) {
    return <p className="case-help-text">No records available.</p>;
  }

  return (
    <div className="table-wrap">
      <table>
        <thead>
          <tr>
            {columns.map(([label]) => (
              <th key={label} scope="col">
                {label}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {rows.map((item, index) => (
            <tr
              key={item.id ?? index}
              {...(onRowClick ? {
                onClick: () => onRowClick(item),
                style: { cursor: "pointer" }
              } : {})}
            >
              {columns.map(([label, render]) => (
                <td key={label}>{render(item)}</td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

export default function StudentCaseDetailPage({
  selectedCaseId,
  onNavigate,
  user,
  mode = "assessment",
}) {
  const [params] = useSearchParams();

  const caseId =
    params.get("id") ??
    params.get("caseId") ??
    selectedCaseId;

  const [patient, setPatient] = useState(null);
  const nurseSim = useNurseSimulation({
    assignmentId: mode === "training" ? null : patient?.assignment_id,
    patient,
  });

  const isFrontDeskSimulation =
    nurseSim.isSimulation &&
    nurseSim.stepKey === "front_desk_checkin";

  const canEditFrontDesk =
    isFrontDeskSimulation &&
    nurseSim.canEdit &&
    !nurseSim.loading &&
    !nurseSim.error;

  const isSpecialistStep =
    nurseSim.isSimulation &&
    nurseSim.stepKey === "provider_visit";

  const canEditSpecialist =
    isSpecialistStep && nurseSim.canEdit;

  const [completingSpecialist, setCompletingSpecialist] = useState(false);
  const [specialistError, setSpecialistError] = useState("");
  const [specialistMessage, setSpecialistMessage] = useState("");


  async function completeSpecialistStep() {
    if (!canEditSpecialist) return;

    if (!specialistNoteSubmitted) {
      setSpecialistError("Submit your Pharmacy note before completing this step.");
      return;
    }

    try {
      setCompletingSpecialist(true);
      setSpecialistError("");
      setSpecialistMessage("");

      await nurseSim.complete();

      setSpecialistMessage("Specialist step completed.");
    } catch (error) {
      setSpecialistError(error.message || "Unable to complete specialist step.");
    } finally {
      setCompletingSpecialist(false);
    }
  }

  const [tab, setTab] = useState("Overview");
  const [collapsed, setCollapsed] = useState(false);
  const [loading, setLoading] = useState(true);
  const [updating, setUpdating] = useState(false);
  const [error, setError] = useState("");
  const [noteCount, setNoteCount] = useState(0);
  const [vitalStatus, setVitalStatus] = useState("");
  const [vitalsList, setVitalsList] = useState([]);

  const [selectedVitalModal, setSelectedVitalModal] = useState(null);
  const [ordersList, setOrdersList] = useState([])
  const [selectedLabOrderModal, setSelectedLabOrderModal] = useState(null);

  const [attachedVitalId, setAttachedVitalId] = useState(null);
  const [attachedLabOrderIds, setAttachedLabOrderIds] = useState([]);
  const [isVitalPickerOpen, setIsVitalPickerOpen] = useState(false);
  const [isLabOrderPickerOpen, setIsLabOrderPickerOpen] = useState(false);
  const [pickerError, setPickerError] = useState("");

  const [activeNote, setActiveNote] = useState(null);
  const [specialistNoteSubmitted, setSpecialistNoteSubmitted] =
    useState(false);
  const [attachmentStatus, setAttachmentStatus] = useState("");
  const [savingAttachments, setSavingAttachments] = useState(false);

  const activeNoteId = activeNote?.id ?? null;
  const isNoteLocked = ["Pending Review", "Approved"].includes(activeNote?.status);

  useEffect(() => {
    setActiveNote(null);
    setAttachedVitalId(null);
    setAttachedLabOrderIds([]);
    setPickerError("");
    setAttachmentStatus("");
    setVitalStatus("");
  }, [patient?.assignment_id, tab]);

  useEffect(() => {
    if (!activeNoteId) {
      setAttachedVitalId(null);
      setAttachedLabOrderIds([]);
      setAttachmentStatus("");
      return undefined;
    }

    let active = true;

    async function loadNoteAttachments() {
      try {
        setAttachmentStatus("");
        const data = await fetchStudentNoteAttachments(activeNoteId);
        if (!active) return;
        setAttachedVitalId(data.vitalId ?? null);
        setAttachedLabOrderIds(
          Array.isArray(data.labOrderIds) ? data.labOrderIds : [],
        );
      } catch (err) {
        if (active) {
          console.error("Failed to load note attachments:", err);
          setPickerError(err.message || "Unable to load note attachments.");
        }
      }
    }

    loadNoteAttachments();

    return () => {
      active = false;
    };
  }, [activeNoteId, activeNote?.status]);

  useEffect(() => {
    let active = true;

    setLoading(true);
    setError("");
    setPatient(null);
    setTab("Overview");

    async function loadPatient() {
      try {
        if (caseId == null) {
          throw new Error("No case selected.");
        }

        const result =
          mode === "training"
            ? trainingCases
            : await fetchStudentCases();
        const cases = Array.isArray(result)
          ? result
          : result?.cases ?? [];

        const selected =
          cases.find(
            (item) => String(item.assignment_id) === String(caseId)
          ) ??
          cases.find((item) => String(item.id) === String(caseId));

        if (!selected) throw new Error("Case not found.");

        if (active) {
          setPatient(selected);
          const hasInstructions = Boolean(
            selected.instructions?.trim() || selected.step_instructions?.trim(),
          );
          setTab(hasInstructions ? "Instructions" : "Overview");
        }
      } catch (err) {
        if (active) {
          setError(err.message || "Unable to load patient.");
        }
      } finally {
        if (active) setLoading(false);
      }
    }

    loadPatient();

    return () => {
      active = false;
    };
  }, [caseId]);

  useEffect(() => {
    const assignmentId = patient?.assignment_id;

    if (!assignmentId) {
      setNoteCount(0);
      return;
    }

    let active = true;

    async function loadNoteCount() {
      try {
        const result =
          user?.subrole === "Nursing"
            ? await fetchStudentNursingNotes(assignmentId)
            : await fetchStudentPharmacyNotes(assignmentId);

        const notes = Array.isArray(result)
          ? result
          : result?.notes ?? [];

        if (active) setNoteCount(notes.length);
      } catch (err) {
        console.error("Unable to load notes:", err);
        if (active) setNoteCount(0);
      }
    }

    loadNoteCount();
    window.addEventListener("focus", loadNoteCount);
    window.addEventListener("notes-updated", loadNoteCount);

    return () => {
      active = false;
      window.removeEventListener("focus", loadNoteCount);
      window.removeEventListener("notes-updated", loadNoteCount);
    };
  }, [patient?.assignment_id, tab, user?.subrole]);

  useEffect(() => {
    let active = true;
    async function loadVitals() {

      if (!patient?.assignment_id) return;
      try {
        const data = await fetchStudentVitals(patient.assignment_id);
        if (active) setVitalsList(Array.isArray(data) ? data : []);
      } catch (err) {
        console.error("Failed to load vitals history:", err);
      }
    }
    loadVitals();
    return () => { active = false; };
  }, [patient?.assignment_id]);

  useEffect(() => {
    let active = true;
    async function loadLabOrders() {
      if (!patient?.assignment_id) return;
      try {
        const data = await fetchStudentLabOrders(patient.assignment_id);
        if (active) setOrdersList(Array.isArray(data) ? data : []);
      } catch (err) {
        console.error("Failed to load lab orders history:", err);
      }
    }
    loadLabOrders();
    return () => { active = false; };
  }, [patient?.assignment_id]);

  async function advanceStatus() {
    const current =
      patient?.encounter_status ??
      patient?.starting_encounter_status ??
      "Scheduled";

    const index = STATUSES.indexOf(current);

    if (
      updating ||
      index < 0 ||
      index === STATUSES.length - 1
    ) {
      return;
    }

    setUpdating(true);
    setError("");

    try {
      const next = STATUSES[index + 1];

      await updateStudentCaseStatus(
        patient.assignment_id,
        next
      );

      setPatient((previous) => ({
        ...previous,
        encounter_status: next,
      }));
    } catch (err) {
      setError(
        err.message || "Unable to update encounter status."
      );
    } finally {
      setUpdating(false);
    }
  }

  const [grading, setGrading] = useState(null);

  useEffect(() => {
    if (!patient?.assignment_id) return;
    let active = true;

    fetchStudentGrading(patient.assignment_id)
      .then((result) => {
        if (active) setGrading(result);
      })
      .catch((err) => console.error("Unable to load grading:", err));

    return () => {
      active = false;
    };
  }, [patient?.assignment_id]);

  const { encounter: simulation } = useEncounter(patient?.assignment_id);

  if (loading) {
    return (
      <div className="dashboard-page content-page">
        <p role="status">Loading patient record...</p>
      </div>
    );
  }

  if (!patient) {
    return (
      <div className="dashboard-page content-page">
        <p role="alert">{error || "Case not found."}</p>
        <button
          type="button"
          className="secondary-button"
          onClick={() => onNavigate?.("overview")}
        >
          Back to My Cases
        </button>
      </div>
    );
  }

  const activeChiefComplaint = nurseSim.isSimulation
    ? nurseSim.chiefComplaintField.value
    : patient.chief_complaint;

  const encounter =
    patient.encounter_status ??
    patient.starting_encounter_status ??
    "Scheduled";

  const roleInstructions = patient.step_instructions || simulation?.current?.instructions || "";
  const myStep = simulation?.steps?.find((step) => step.isMine);
  const roleLabel = patient.step_label || myStep?.label || "";


  function frontDeskValue(field, caseValue = null) {
    if (!nurseSim.isSimulation) return caseValue;

    return nurseSim.valueFor(
      "front_desk",
      field,
      caseValue
    ).value;
  }

  const overviewAge = frontDeskValue(
    "patient_age", patient.patient_age
  );

  const overviewCareTeam = frontDeskValue(
    "care_team", patient.care_team ?? patient.careTeam
  );

  const labs = sortRecent(patient.labs, [
    "collected_at",
    "recorded_at",
    "date",
  ]);

  const appointments = Array.isArray(patient.appointments)
    ? patient.appointments
    : [];

  const referrals = Array.isArray(patient.referrals)
    ? patient.referrals
    : [];

  const caseVitals = Array.isArray(patient.vitals)
    ? sortRecent(patient.vitals, [
      "recorded_at",
      "measured_at",
      "date",
    ])[0]
    : patient.vitals ?? patient.current_vitals;

  const simulationVitals = sortRecent(vitalsList, [
    "recorded_at",
    "created_at",
    "measured_at",
  ])[0];

  const vitals = nurseSim.isSimulation
    ? simulationVitals ?? caseVitals
    : caseVitals;

  const handleSaveVital = async (formData) => {
    try {

      const { warnings, ...payload } = formData;
      const savedRecord = await createStudentVital(patient.assignment_id, payload);
      setVitalsList((prev) => [savedRecord, ...prev]);
      setVitalStatus("Vitals recorder Successfully");
    } catch (err) {
      setError("Failed to save vitals entry.");
    }
  };
  const handleDeleteVital = async (vitalId) => {
    await deleteStudentVital(vitalId);
    setVitalsList((prev) => prev.filter((item) => item.id !== vitalId));
  };

  const handleOrderCreated = (newOrder) => {
    setOrdersList((prev) => [newOrder, ...prev]);
  };

  const handleUpdateLabOrder = async (orderId, payload) => {
    const updated = await updateStudentLabOrder(orderId, payload);
    setOrdersList((prev) => prev.map((o) => (o.id === orderId ? updated : o)));
  };

  const handleSubmitLabOrderStatus = async (orderId, newStatus) => {
    const updated = await updateStudentLabOrderStatus(orderId, newStatus);
    setOrdersList((prev) => prev.map((o) => (o.id === orderId ? updated : o)));
  };

  const handleDeleteLabOrder = async (orderId) => {
    await deleteStudentLabOrder(orderId);
    setOrdersList((prev) => prev.filter((o) => o.id !== orderId));
  };

  const attachedVital =
    vitalsList.find((v) => String(v.id) === String(attachedVitalId)) ?? null;

  const attachedLabOrders = ordersList.filter((order) =>
    attachedLabOrderIds.some((id) => String(id) === String(order.id)),
  );

  function normalizeTestName(name) {
    return String(name ?? "").trim().toLowerCase();
  }

  async function persistAttachments(nextVitalId, nextLabOrderIds) {
    //console.log("[DEBUG] persistAttachments entry:", { activeNoteId, noteStatus: activeNote?.status, isNoteLocked, savingAttachments, nextVitalId, nextLabOrderIds });
    setAttachmentStatus("");

    if (!activeNoteId) {
      setPickerError("Open or select a note first to attach vitals or lab orders.");
      return;
    }

    if (isNoteLocked) {
      setPickerError(
        "This note is locked while Pending Review or Approved. Attachments cannot be changed.",
      );
      return;
    }

    try {
      setSavingAttachments(true);
      setPickerError("");
      const saved = await saveStudentNoteAttachments(activeNoteId, {
        vitalId: nextVitalId,
        labOrderIds: nextLabOrderIds,
      });
      setAttachedVitalId(saved.vitalId ?? null);
      setAttachedLabOrderIds(
        Array.isArray(saved.labOrderIds) ? saved.labOrderIds : [],
      );
      setAttachmentStatus("Attachments saved to note.");
    } catch (err) {
      setPickerError(err.message || "Unable to save note attachments.");
    } finally {
      setSavingAttachments(false);
    }
  }

  async function handleSelectVital(vitalId) {
    const nextVitalId =
      String(attachedVitalId) === String(vitalId) ? null : vitalId;
    setIsVitalPickerOpen(false);
    await persistAttachments(nextVitalId, attachedLabOrderIds);
  }

  async function handleToggleLabOrder(order) {
    const exists = attachedLabOrderIds.some(
      (id) => String(id) === String(order.id),
    );

    let nextLabOrderIds;
    if (exists) {
      nextLabOrderIds = attachedLabOrderIds.filter(
        (id) => String(id) !== String(order.id),
      );
    } else {
      const candidateKey = normalizeTestName(order.test_name);
      const duplicate = attachedLabOrders.some(
        (selected) =>
          String(selected.id) !== String(order.id) &&
          normalizeTestName(selected.test_name) === candidateKey,
      );

      if (candidateKey && duplicate) {
        setPickerError(
          `"${order.test_name.trim()}" is already selected for this submission. Remove the existing one first to avoid duplicate test names.`,
        );
        return;
      }
      nextLabOrderIds = [...attachedLabOrderIds, order.id];
    }

    await persistAttachments(attachedVitalId, nextLabOrderIds);
  }


  const allergies = patient.allergies;
  const medicalHistory =
    patient.medical_history ?? patient.history;

  const categorizedAllergies =
    allergies &&
    !Array.isArray(allergies) &&
    typeof allergies === "object";

  const allergyGroups = {
    Medication:
      patient.medication_allergies ??
      (categorizedAllergies
        ? allergies.medication ?? allergies.medications
        : null),
    Food:
      patient.food_allergies ??
      (categorizedAllergies ? allergies.food : null),
    Environmental:
      patient.environmental_allergies ??
      (categorizedAllergies ? allergies.environmental : null),
  };

  const hasAllergyGroups = Object.values(allergyGroups).some(
    (value) => value != null
  );

  const nextAppointment =
    [...appointments]
      .filter((item) => {
        const date = new Date(
          item.scheduled_at ??
          item.appointment_date ??
          item.date
        ).getTime();

        return (
          date >= Date.now() &&
          !["cancelled", "canceled"].includes(
            String(item.status || "").toLowerCase()
          )
        );
      })
      .sort(
        (a, b) =>
          new Date(
            a.scheduled_at ?? a.appointment_date ?? a.date
          ) -
          new Date(
            b.scheduled_at ?? b.appointment_date ?? b.date
          )
      )[0] ?? patient.next_appointment;

  const vitalFields = [
    [
      "Blood Pressure",
      vitals?.blood_pressure ??
      (vitals?.systolic != null &&
        vitals?.diastolic != null
        ? `${vitals.systolic}/${vitals.diastolic} mmHg`
        : null),
    ],
    ["Heart Rate", vitals?.heart_rate ?? vitals?.pulse],
    ["Temperature", vitals?.temperature],
    [
      "Respiratory Rate",
      vitals?.respiratory_rate ?? vitals?.respirations,
    ],
    [
      "Oxygen Saturation",
      vitals?.spo2 ?? vitals?.oxygen_saturation,
    ],
    [
      "Weight",
      vitals?.weight_lbs != null
        ? `${vitals.weight_lbs} lbs`
        : vitals?.weight,
    ],
    [
      "Blood Glucose",
      vitals?.blood_glucose_mg_dl != null
        ? `${vitals.blood_glucose_mg_dl} mg/dL`
        : vitals?.blood_glucose,
    ],
  ];

  const viewAll = (target) => (
    <button
      type="button"
      className="secondary-button"
      disabled={isFrontDeskSimulation}
      onClick={() => setTab(target)}
    >
      View All
    </button>
  );

  const SHARED_KEY_BY_STEP = {
    front_desk_checkin: "front_desk",
    nurse_intake: "nurse",
    provider_visit: "provider",
    billing: "billing",
  };
  const mySection =
    simulation?.sharedData?.[SHARED_KEY_BY_STEP[simulation?.current?.stepKey]];
  const hasStarted =
    Boolean(mySection && Object.keys(mySection).length > 0) ||
    Boolean(grading?.noteStatus);

  let simulationState = "notstarted";
  if (simulation?.status === "completed") simulationState = "complete";
  else if (simulation?.current?.status === "done") simulationState = "waiting";
  else if (hasStarted) simulationState = "inprogress";

  const isScored =
    Boolean(grading?.review) &&
    grading?.scoredCount === grading?.rubric?.length;

  const isSimulationCase = Boolean(patient.is_simulation || simulation);

  return (
    <div
      className="dashboard-page content-page"
      style={{ paddingTop: 16 }}
    >
      <section
        className="page-heading case-header"
        style={{
          display: "flex",
          alignItems: "center",
          justifyContent: "space-between",
          flexWrap: "wrap",
          gap: 16,
          marginBottom: 8,
          padding: 0,
        }}
      >
        <div>
          <p
            className="section-label"
            style={{ margin: "0 0 4px" }}
          >
            Student Patient Record · Case {patient.id}
          </p>
          <h1
            style={{
              margin: "0 0 4px",
              fontSize: 28,
              lineHeight: 1.2,
            }}
          >
            {patient.patient_name}
          </h1>
          <p style={{ margin: 0, fontSize: 14 }}>
            {patient.title}
          </p>
        </div>

        <button
          type="button"
          className="secondary-button"
          onClick={() => onNavigate?.("overview")}
          style={{ flexShrink: 0 }}
        >
          Back to My Cases
        </button>
      </section>

      {error && <p role="alert">{error}</p>}

      {nurseSim.error && (
        <p role="alert">{nurseSim.error}</p>
      )}

      {isFrontDeskSimulation && (
        <section
          className="panel data-panel"
          style={{
            marginBottom: 16,
            padding: "16px 20px",
            borderLeft: "4px solid #78e3d1",
          }}
        >
          <h3 style={{ margin: "0 0 8px" }}>
            Simulation Mode: Front Desk
          </h3>

          <p style={{ margin: "0 0 8px" }}>
            {canEditFrontDesk
              ? "Complete the patient check-in information before transferring the encounter to Nursing."
              : nurseSim.loading
                ? "Refreshing simulation status..."
                : "Your Front Desk step is read-only."}
          </p>

          <span className="status-badge">
            Step 1 of 4
          </span>
        </section>
      )}

      {isSpecialistStep && (
        <section
          className="panel data-panel"
          style={{
            marginBottom: 16,
            padding: "16px 20px",
            borderLeft: "4px solid #78e3d1",
          }}
        >
          <h3 style={{ margin: "0 0 8px" }}>
            Simulation Mode: Pharmacy Specialist
          </h3>

          <p style={{ margin: "0 0 8px" }}>
            {canEditSpecialist
              ? "Complete and submit your clinical note before transferring the encounter to Billing."
              : "Your Specialist step is read-only."}
          </p>

          <span className="status-badge">
            Step 3 of 4
          </span>
        </section>
      )}
      {nurseSim.isNurseStep && (
        <section
          className="panel data-panel"
          style={{
            marginBottom: 16,
            padding: "16px 20px",
            borderLeft: "4px solid #78e3d1",
          }}
        >
          <h3 style={{ margin: "0 0 8px" }}>
            Simulation Mode: Nursing
          </h3>

          <p style={{ margin: "0 0 8px" }}>
            {nurseSim.canEditNurse
              ? "Your Nursing step is active: complete chief complaint/symptoms, vitals, allergies, medical history, medication reconciliation, and referrals before transferring the encounter to the Specialist."
              : nurseSim.loading
                ? "Your Nursing step is refreshing simulation status..."
                : "Your Nursing step is complete and read-only."}
          </p>

          <span className="status-badge">
            Step 2 of 4
          </span>
        </section>
      )}

      <div
        className="patient-workspace"
        style={{
          display: "grid",
          gridTemplateColumns: collapsed
            ? "50px minmax(0, 1fr)"
            : "150px minmax(0, 1fr)",
          gap: 12,
          alignItems: "start",
        }}
      >
        <aside
          className="panel data-panel"
          style={{
            padding: collapsed ? "10px 5px" : "12px 8px",
          }}
        >
          <div
            style={{
              display: "flex",
              alignItems: "center",
              justifyContent: "space-between",
              gap: 4,
              marginBottom: 12,
            }}
          >
            {!collapsed && (
              <h2
                style={{
                  margin: 0,
                  fontSize: 13,
                  whiteSpace: "nowrap",
                }}
              >
                Patient Chart
              </h2>
            )}

            <button
              type="button"
              className="secondary-button"
              style={{
                padding: "5px 7px",
                minWidth: 26,
              }}
              onClick={() => setCollapsed(!collapsed)}
              aria-label={
                collapsed
                  ? "Expand navigation"
                  : "Collapse navigation"
              }
            >
              {collapsed ? "»" : "«"}
            </button>
          </div>

          <nav
            aria-label="Patient record sections"
            style={{
              display: "flex",
              flexDirection: "column",
              gap: 7,
            }}
          >
            {TABS.map((item) => {
              const isDisabledForNurseSim =
                (isFrontDeskSimulation && !["Overview", "Instructions"].includes(item)) ||
                (nurseSim.isNurseStep &&
                  ["Labs", "Notes"].includes(item)) ||

                (isSpecialistStep &&
                  ["Appointments", "Referrals", "Vitals"].includes(item));

              return (
                <button
                  key={item}
                  type="button"
                  className="patient-nav-button"
                  disabled={isDisabledForNurseSim}
                  aria-current={
                    tab === item ? "page" : undefined
                  }
                  title={
                    isDisabledForNurseSim
                      ? `${item} is outside your simulation step`
                      : item
                  }
                  onClick={() => {
                    if (!isDisabledForNurseSim) setTab(item);
                  }}
                  style={{
                    width: "100%",
                    padding: "11px 8px",
                    textAlign: collapsed ? "center" : "left",
                    border: `1px solid ${tab === item ? MINT : "#e5e9f0"
                      }`,
                    borderRadius: 9,
                    background:
                      tab === item ? MINT : "#f7f9fc",
                    color:
                      tab === item ? "#183b43" : "#53627b",
                    fontWeight: tab === item ? 700 : 600,
                    fontSize: 12,
                    cursor: isDisabledForNurseSim ? "not-allowed" : "pointer",
                    opacity: isDisabledForNurseSim ? 0.5 : 1,
                  }}
                >
                  {collapsed
                    ? item[0]
                    : item === "Notes"
                      ? `Notes (${noteCount})`
                      : item}
                </button>
              );
            })}
          </nav>
        </aside>

        <main style={{ minWidth: 0 }}>
          <section
            className="panel data-panel"
            style={{
              display: "flex",
              alignItems: "center",
              justifyContent: "space-between",
              flexWrap: "wrap",
              gap: 12,
              padding: "10px 16px",
              marginBottom: 12,
            }}
          >
            <div
              style={{
                flex: "1 1 200px",
                minWidth: 0,
              }}
            >
              <p
                className="section-label"
                style={{
                  margin: "0 0 4px",
                  fontSize: 11,
                }}
              >
                Chief Complaint
                {nurseSim.isSimulation && nurseSim.chiefComplaintField.fromCase
                  ? " · from case file"
                  : ""}
              </p>
              <strong style={{ fontSize: 13 }}>
                {display(activeChiefComplaint)}
              </strong>
            </div>

            <div style={{ minWidth: 110 }}>
              <p
                className="section-label"
                style={{
                  margin: "0 0 4px",
                  fontSize: 11,
                }}
              >
                Encounter Status
              </p>
              <span className="status-badge">
                {encounter}
              </span>
            </div>
            <div style={{ display: "flex", gap: 8, flexWrap: "wrap" }}>
              {ACTIONS[encounter] &&
                (!isFrontDeskSimulation ||
                  (canEditFrontDesk && encounter === "Scheduled")) && (
                  <button
                    type="button"
                    className="primary-button"
                    disabled={
                      updating ||
                      nurseSim.loading ||
                      Boolean(nurseSim.error) ||
                      (nurseSim.isSimulation && !nurseSim.canEdit)
                    }
                    onClick={advanceStatus}
                    style={{
                      padding: "8px 12px",
                      fontSize: 12,
                      flexShrink: 0,
                    }}
                  >
                    {updating
                      ? "Updating..."
                      : ACTIONS[encounter]}
                  </button>
                )}
              {nurseSim.canEditNurse && (
                <>
                  <button
                    type="button"
                    className="secondary-button"
                    disabled={
                      nurseSim.savingDraft ||
                      nurseSim.savingIntake ||
                      nurseSim.savingAllergiesHistory ||
                      nurseSim.completingStep
                    }
                    onClick={nurseSim.saveNurseDraft}
                    style={{
                      padding: "8px 12px",
                      fontSize: 12,
                      flexShrink: 0,
                    }}
                  >
                    {nurseSim.savingDraft ? "Saving Draft..." : "Save Draft"}
                  </button>

                  <button
                    type="button"
                    className="primary-button"
                    disabled={nurseSim.completingStep}
                    onClick={() => nurseSim.setConfirmCompleteOpen(true)}
                    style={{
                      padding: "8px 12px",
                      fontSize: 12,
                      flexShrink: 0,
                    }}
                  >
                    {nurseSim.completingStep ? "Completing..." : "Complete Step"}
                  </button>
                </>
              )}

              {canEditSpecialist && (
                <button
                  type="button"
                  className="primary-button"
                  disabled={!specialistNoteSubmitted || completingSpecialist}
                  onClick={completeSpecialistStep}
                  style={{
                    padding: "8px 12px",
                    fontSize: 12,
                    fontWeight: 600,
                  }}
                >
                  {completingSpecialist
                    ? "Completing..."
                    : "Complete & Send to Billing"}
                </button>
              )}
            </div>


          </section>
          {nurseSim.errorMessage && (
            <p role="alert" style={{ color: "#d9534f", marginBottom: 12 }}>
              {nurseSim.errorMessage}
            </p>
          )}
          {nurseSim.statusMessage && (
            <p role="status" style={{ color: "#2e7665", marginBottom: 12 }}>
              {nurseSim.statusMessage}
            </p>
          )}
          {nurseSim.confirmCompleteOpen && (
            <div
              role="dialog"
              aria-modal="true"
              aria-labelledby="complete-nurse-step-disclaimer-title"
              style={{
                position: "fixed",
                inset: 0,
                background: "rgba(0, 0, 0, 0.45)",
                display: "flex",
                alignItems: "center",
                justifyContent: "center",
                padding: 16,
                zIndex: 1100,
              }}
            >
              <div
                className="panel data-panel"
                style={{
                  maxWidth: 460,
                  width: "100%",
                  padding: 20,
                  background: "#fff",
                  borderRadius: 12,
                }}
              >
                <h3
                  id="complete-nurse-step-disclaimer-title"
                  style={{ margin: "0 0 8px" }}
                >
                  Complete Nursing Step?
                </h3>
                <p style={{ margin: "0 0 16px", fontSize: 14 }}>
                  Once you complete your Nursing step, everything will become{" "}
                  <strong>read-only</strong> and you will no longer be able to edit
                  or save changes.
                </p>
                <div style={{ display: "flex", justifyContent: "flex-end", gap: 8 }}>
                  <button
                    type="button"
                    className="secondary-button"
                    disabled={nurseSim.completingStep}
                    onClick={() => nurseSim.setConfirmCompleteOpen(false)}
                  >
                    Cancel
                  </button>
                  <button
                    type="button"
                    className="primary-button"
                    disabled={nurseSim.completingStep}
                    onClick={nurseSim.completeNurseStep}
                  >
                    {nurseSim.completingStep
                      ? "Completing..."
                      : "Yes, Complete Step"}
                  </button>
                </div>
              </div>
            </div>
          )}

          {specialistError && (
            <p role="alert" style={{ color: "#d9534f" }}>
              {specialistError}
            </p>
          )}

          {specialistMessage && (
            <p role="status" style={{ color: "#198754" }}>
              {specialistMessage}
            </p>
          )}

          {tab === "Overview" && (
            <>
              <div
                className="case-section-heading"
                style={{ marginBottom: 12 }}
              >
                <h2 style={{ margin: 0 }}>
                  Patient Overview
                </h2>
              </div>

              {nurseSim.isNurseStep && (
                <form
                  onSubmit={nurseSim.saveNurseAllergiesAndHistory}
                  className="panel data-panel"
                  style={{ padding: 16, marginBottom: 16 }}
                >
                  <div
                    className="case-section-heading"
                    style={{ marginBottom: 12 }}
                  >
                    <h3 style={{ margin: 0, fontSize: 17 }}>
                      Nurse Allergies &amp; Medical History
                    </h3>
                    {(nurseSim.allergiesField.fromCase ||
                      nurseSim.medicalHistoryField.fromCase) && (
                        <span className="status-badge">from case file</span>
                      )}
                  </div>

                  <div style={{ display: "grid", gap: 12 }}>
                    <label
                      style={{
                        display: "grid",
                        gap: 4,
                        fontSize: 12,
                        fontWeight: 600,
                      }}
                    >
                      Allergies (comma-separated)
                      <input
                        type="text"
                        value={nurseSim.allergiesInput}
                        disabled={
                          !nurseSim.canEditNurse ||
                          nurseSim.savingAllergiesHistory
                        }
                        onChange={(e) =>
                          nurseSim.setAllergiesInput(e.target.value)
                        }
                        placeholder="e.g., Penicillin, Sulfa"
                        style={{
                          padding: 8,
                          borderRadius: 6,
                          border: "1px solid #ccc",
                        }}
                      />
                    </label>

                    <label
                      style={{
                        display: "grid",
                        gap: 4,
                        fontSize: 12,
                        fontWeight: 600,
                      }}
                    >
                      Medical History Notes
                      <textarea
                        rows={2}
                        value={nurseSim.medicalHistoryInput}
                        disabled={
                          !nurseSim.canEditNurse ||
                          nurseSim.savingAllergiesHistory
                        }
                        onChange={(e) =>
                          nurseSim.setMedicalHistoryInput(e.target.value)
                        }
                        placeholder="Document relevant past medical history"
                        style={{
                          padding: 8,
                          borderRadius: 6,
                          border: "1px solid #ccc",
                        }}
                      />
                    </label>

                    {nurseSim.canEditNurse && (
                      <div
                        style={{
                          display: "flex",
                          justifyContent: "flex-end",
                        }}
                      >
                        <button
                          type="submit"
                          className="primary-button"
                          disabled={nurseSim.savingAllergiesHistory}
                        >
                          {nurseSim.savingAllergiesHistory
                            ? "Saving..."
                            : "Save Allergies & History"}
                        </button>
                      </div>
                    )}
                  </div>
                </form>
              )}

              {isFrontDeskSimulation && (
                <FrontDeskCheckInForm
                  key={patient.assignment_id}
                  patient={patient}
                  simulation={{
                    ...nurseSim,
                    canEdit: canEditFrontDesk,
                  }}
                  encounterStatus={encounter}
                />
              )}

              <div className="clinical-summary-grid">
                <div className="overview-column">
                  <Card title="Demographics">
                    <dl className="detail-form-grid">
                      <Row
                        label="Age"
                        value={
                          overviewAge != null
                            ? `${overviewAge} years`
                            : null
                        }
                      />

                      <Row
                        label="Sex"
                        value={frontDeskValue(
                          "patient_sex", patient.patient_sex
                        )}
                      />

                      <Row
                        label="Date of Birth"
                        value={frontDeskValue(
                          "date_of_birth",
                          formatDate(patient.date_of_birth ?? patient.dob)
                        )}
                      />
                    </dl>
                  </Card>

                  <Card title="Medical History & Diagnoses">
                    <div className="overview-record-list">
                      <div className="overview-record">
                        <strong>
                          Medical History &amp; Active Conditions
                          {nurseSim.isSimulation &&
                            nurseSim.medicalHistoryField.fromCase
                            ? " · from case file"
                            : ""}
                        </strong>

                        <Value
                          value={
                            nurseSim.isSimulation
                              ? nurseSim.medicalHistoryField.value
                              : patient.medical_history ??
                              patient.history ??
                              patient.diagnoses
                          }
                        />
                      </div>

                      <div className="overview-record">
                        <strong>Surgical History</strong>

                        <span className="overview-record-secondary">
                          <Value value={patient.surgical_history} />
                        </span>
                      </div>
                    </div>
                  </Card>

                  <Card
                    title="Current Medications"
                    action={viewAll("Medications")}
                  >
                    {(() => {
                      const overviewMedications = nurseSim.isNurseStep
                        ? nurseSim.nurseMedications
                        : patient.medications;

                      if (
                        Array.isArray(overviewMedications) &&
                        overviewMedications.length > 0
                      ) {
                        return (
                          <div className="overview-record-list">
                            {overviewMedications.map((medication, index) => {
                              const text =
                                typeof medication === "string"
                                  ? medication
                                  : medication?.name ||
                                  medication?.drug_name ||
                                  JSON.stringify(medication);

                              const match = text.match(
                                /^(.*?\d+(?:\.\d+)?\s*(?:mcg|mg|g|mL|units?))\s+(.*)$/i
                              );

                              return (
                                <div className="overview-record" key={index}>
                                  <strong>
                                    {match ? match[1] : text}
                                  </strong>

                                  {match && (
                                    <span className="overview-record-secondary">
                                      {match[2]}
                                    </span>
                                  )}
                                </div>
                              );
                            })}
                          </div>
                        );
                      }

                      return <Value value={overviewMedications} />;
                    })()}
                  </Card>

                  <Card title="Clinical Updates">
                    {Array.isArray(patient.clinical_updates) &&
                      patient.clinical_updates.length > 0 ? (
                      <div className="overview-record-list">
                        {sortRecent(patient.clinical_updates, [
                          "created_at",
                          "date",
                        ]).map((update, index) => (
                          <div
                            className="overview-record"
                            key={update.id ?? index}
                          >
                            <div className="clinical-update-meta">
                              <span className="clinical-update-type">
                                {String(update.type ?? update.update_type ?? "Update")
                                  .replaceAll("_", " ")}
                              </span>

                              <span className="overview-record-secondary">
                                {formatDate(update.created_at ?? update.date)}
                              </span>
                            </div>

                            <strong>{update.title || "Clinical Update"}</strong>

                            <p className="clinical-update-content">
                              {update.content}
                            </p>
                          </div>
                        ))}
                      </div>
                    ) : (
                      <p className="case-help-text">
                        No clinical updates recorded.
                      </p>
                    )}
                  </Card>

                  <Card
                    title="Referrals"
                    action={
                      <button
                        type="button"
                        className="secondary-button"
                        disabled={isFrontDeskSimulation}
                        onClick={() => setTab("Referrals")}
                      >
                        View All
                      </button>
                    }
                  >
                    {referrals.length > 0 ? (
                      <div className="overview-record-list">
                        {referrals.map((referral, index) => (
                          <div
                            className="overview-record"
                            key={referral.id ?? index}
                          >
                            <div className="overview-referral-header">
                              <strong>
                                {referral.specialty || "Specialty not recorded"}
                              </strong>

                              <span className="clinical-update-type">
                                {referral.status || "Unknown status"}
                              </span>
                            </div>

                            <p className="clinical-update-content">
                              {referral.reason || "No reason recorded."}
                            </p>

                            {(referral.referred_date ||
                              referral.created_at ||
                              referral.date) && (
                                <span className="overview-record-secondary">
                                  Referred:{" "}
                                  {formatDate(
                                    referral.referred_date ??
                                    referral.created_at ??
                                    referral.date
                                  )}
                                </span>
                              )}
                          </div>
                        ))}
                      </div>
                    ) : (
                      <p className="case-help-text">
                        No referrals recorded.
                      </p>
                    )}
                  </Card>
                </div>

                <div className="overview-column">
                  <Card title="Contact Information">
                    <dl className="detail-form-grid">
                      <Row
                        label="Phone"
                        value={frontDeskValue(
                          "phone",
                          patient.phone ?? patient.phone_number
                        )}
                      />

                      <Row
                        label="Address"
                        value={frontDeskValue("address", patient.address)}
                      />
                    </dl>
                  </Card>

                  {nurseSim.isSimulation && (
                    <Card title="Insurance Information">
                      <dl className="detail-form-grid">
                        <Row
                          label="Insurance Provider"
                          value={frontDeskValue(
                            "insurance_provider",
                            patient.insurance_provider
                          )}
                        />
                        <Row
                          label="Member ID"
                          value={frontDeskValue(
                            "insurance_member_id",
                            patient.insurance_member_id
                          )}
                        />
                        <Row
                          label="Group Number"
                          value={frontDeskValue(
                            "insurance_group_number",
                            patient.insurance_group_number
                          )}
                        />
                      </dl>
                    </Card>
                  )}

                  {nurseSim.isSimulation && (
                    <Card title="Reason for Visit">
                      <Value
                        value={frontDeskValue(
                          "reason_for_visit",
                          patient.chief_complaint
                        )}
                      />
                    </Card>
                  )}

                  <Card
                    title="Allergies"
                    action={
                      nurseSim.isSimulation &&
                        nurseSim.allergiesField.fromCase ? (
                        <span className="status-badge">from case file</span>
                      ) : null
                    }
                  >
                    {(() => {
                      const activeAllergies = nurseSim.isSimulation
                        ? nurseSim.allergiesField.value
                        : patient.allergies;

                      if (Array.isArray(activeAllergies) && activeAllergies.length > 0) {
                        return (
                          <div className="overview-record-list">
                            {activeAllergies.map((allergy, index) => {
                              const text =
                                typeof allergy === "string"
                                  ? allergy
                                  : allergy?.name ||
                                  allergy?.substance ||
                                  JSON.stringify(allergy);

                              const match = text.match(
                                /^(.*?)\s*[–—-]\s*(.*?)\s*\((.*?)\)$/
                              );

                              const name = match ? match[1] : text;
                              const reaction = match ? match[2] : null;
                              const severity = match ? match[3] : null;

                              return (
                                <div className="overview-record" key={index}>
                                  <div className="overview-referral-header">
                                    <strong>{name}</strong>

                                    {severity && (
                                      <span
                                        className={`allergy-severity ${severity.toLowerCase()}`}
                                      >
                                        {severity}
                                      </span>
                                    )}
                                  </div>

                                  {reaction && (
                                    <span className="overview-record-secondary">
                                      {reaction}
                                    </span>
                                  )}
                                </div>
                              );
                            })}
                          </div>
                        );
                      }

                      return <Value value={activeAllergies} />;
                    })()}
                  </Card>

                  <Card title="Current Vitals">
                    {vitals ? (
                      <>
                        <dl className="detail-form-grid">
                          {vitalFields.map(([label, value]) => (
                            <Row
                              key={label}
                              label={label}
                              value={value}
                            />
                          ))}
                        </dl>
                        <p className="case-help-text">
                          Last recorded:{" "}
                          {formatDate(
                            vitals.recorded_at ??
                            vitals.measured_at ??
                            vitals.date
                          )}
                        </p>
                      </>
                    ) : (
                      <p className="case-help-text">
                        No vitals recorded.
                      </p>
                    )}
                  </Card>

                  <Card
                    title="Recent Labs"
                    action={viewAll("Labs")}
                  >
                    {labs.length ? (
                      <dl className="detail-form-grid">
                        {labs.slice(0, 5).map((lab, index) => (
                          <Row
                            key={lab.id ?? index}
                            label={
                              lab.test_name ?? lab.name ?? "Lab"
                            }
                            value={`${display(
                              lab.result ?? lab.value
                            )} ${lab.unit || ""}`}
                          />
                        ))}
                      </dl>
                    ) : (
                      <p className="case-help-text">
                        No structured labs recorded.
                      </p>
                    )}

                    {patient.results && (
                      <dl>
                      </dl>
                    )}
                  </Card>

                  <Card title="Care Team">
                    {Array.isArray(overviewCareTeam) &&
                      overviewCareTeam.length > 0 ? (
                      <div className="overview-record-list">
                        {overviewCareTeam.map((provider, index) => (
                          <div
                            className="overview-record"
                            key={provider.id ?? index}
                          >
                            <strong>{provider.name}</strong>

                            <span className="overview-record-secondary">
                              {provider.specialty || "Specialty not recorded"}
                            </span>

                            {provider.is_primary && (
                              <span className="overview-primary-provider">
                                Primary Provider
                              </span>
                            )}
                          </div>
                        ))}
                      </div>
                    ) : (
                      <Value value={overviewCareTeam} />
                    )}
                  </Card>

                  <Card
                    title="Next Appointment"
                    action={viewAll("Appointments")}
                  >
                    {nextAppointment ? (
                      typeof nextAppointment === "object" ? (
                        <dl className="detail-form-grid">
                          <Row
                            label="Appointment"
                            value={
                              nextAppointment.title ??
                              nextAppointment.type ??
                              nextAppointment.reason ??
                              "Appointment"
                            }
                          />
                          <Row
                            label="Date"
                            value={formatDate(
                              nextAppointment.scheduled_at ??
                              nextAppointment.appointment_date ??
                              nextAppointment.date
                            )}
                          />
                          <Row
                            label="Reason"
                            value={nextAppointment.reason}
                          />
                          <Row
                            label="Location"
                            value={nextAppointment.location}
                          />
                          <Row
                            label="Status"
                            value={nextAppointment.status}
                          />
                          <Row
                            label="Provider"
                            value={nextAppointment.provider}
                          />
                        </dl>
                      ) : (
                        <Value value={nextAppointment} />
                      )
                    ) : (
                      <p className="case-help-text">
                        No upcoming appointment.
                      </p>
                    )}
                  </Card>
                </div>
              </div>
            </>
          )}

          {tab === "Instructions" && (
            <>
              <Card title="Instructions" fullWidth>
                <div style={{ marginTop: -22 }}>
                  {roleInstructions.trim() && (
                    <div style={{ marginBottom: patient.instructions?.trim() ? 20 : 0 }}>
                      <h3 style={{ margin: "0 0 4px", fontSize: 16 }}>
                        Your role{roleLabel ? `: ${roleLabel}` : ""}
                      </h3>
                      <p style={{ margin: 0, whiteSpace: "pre-wrap" }}>
                        {roleInstructions}
                      </p>
                    </div>
                  )}

                  {patient.instructions?.trim() && (
                    <div>
                      <h3 style={{ margin: "0 0 4px", fontSize: 16 }}>
                        Case instructions
                      </h3>
                      <p style={{ margin: 0, whiteSpace: "pre-wrap" }}>
                        {patient.instructions}
                      </p>
                    </div>
                  )}

                  {!roleInstructions.trim() && !patient.instructions?.trim() && (
                    <p className="case-help-text" style={{ margin: 0 }}>
                      No instructions were added for this case.
                    </p>
                  )}
                </div>
              </Card>

              {isSimulationCase ? (
                grading?.review && isScored && patient.is_graded !== false ? (
                  <InstructorFeedback
                    grading={grading}
                    simulation
                    simulationState={simulationState}
                  />
                ) : (
                  <SimulationStatusCard
                    stateKey={simulationState}
                    dueAt={patient.due_at}
                    graded={patient.is_graded !== false}
                    isScored={isScored}
                    totalPoints={grading?.totalPoints}
                    totalMax={grading?.totalMax}
                    rubric={grading?.rubric || []}
                  />
                )
              ) : (
                <InstructorFeedback grading={grading} />
              )}
            </>
          )}
          {tab === "Medications" && (
            <StudentMedicationsPage
              patient={patient}
              medications={
                nurseSim.isNurseStep
                  ? nurseSim.nurseMedications
                  : patient.medications
              }
              assignmentId={patient.assignment_id}
              isSimulation={nurseSim.isNurseStep}
              canEdit={nurseSim.canEditNurse}
              savedReconciliation={nurseSim.medReconField.value}
              onSaveReconciliation={nurseSim.saveNurseSection}
              onSaveMedications={nurseSim.saveNurseMedications}
            />
          )}

          {tab === "Labs" && (
            <div>
              <StudentLabOrderForm assignmentId={patient.assignment_id} />

              <Card title="Active Lab Orders">
                <p className="case-help-text" style={{ marginBottom: 12 }}>Click any order row to inspect, edit drafts, or submit orders.</p>
                <DataTable
                  rows={ordersList}
                  onRowClick={(item) => setSelectedLabOrderModal(item)}
                  columns={[
                    ["Test Name", (item) => item.test_name],
                    ["Category", (item) => item.category],
                    ["Priority", (item) => item.priority],
                    ["Status", (item) => <span className="status-badge">{item.status}</span>],
                    ["Date", (item) => formatDate(item.ordered_at ?? item.created_at)],
                  ]}
                />
              </Card>

              {selectedLabOrderModal && (
                <LabOrderDetailModal
                  order={selectedLabOrderModal}
                  onClose={() => setSelectedLabOrderModal(null)}
                  onUpdate={handleUpdateLabOrder}
                  onSubmitOrder={handleSubmitLabOrderStatus}
                  onDelete={handleDeleteLabOrder}
                />
              )}
            </div>
          )}

          {tab === "Vitals" && (
            <div>
              {nurseSim.isNurseStep && (
                <form
                  onSubmit={nurseSim.saveNurseIntake}
                  className="panel data-panel"
                  style={{ padding: 16, marginBottom: 16 }}
                >
                  <div className="case-section-heading" style={{ marginBottom: 12 }}>
                    <h2 style={{ margin: 0, fontSize: 18 }}>
                      Chief Complaint &amp; Symptoms (Nurse Step)
                    </h2>
                    {nurseSim.chiefComplaintField.fromCase && (
                      <span className="status-badge">from case file</span>
                    )}
                  </div>

                  <div style={{ display: "grid", gap: 12 }}>
                    <label style={{ display: "grid", gap: 4, fontSize: 12, fontWeight: 600 }}>
                      Chief Complaint *
                      <input
                        type="text"
                        value={nurseSim.chiefComplaintInput}
                        disabled={!nurseSim.canEdit || nurseSim.savingIntake}
                        onChange={(e) => nurseSim.setChiefComplaintInput(e.target.value)}
                        placeholder="Enter chief complaint"
                        style={{ padding: 8, borderRadius: 6, border: "1px solid #ccc" }}
                      />
                    </label>

                    <label style={{ display: "grid", gap: 4, fontSize: 12, fontWeight: 600 }}>
                      Symptoms
                      <textarea
                        rows={2}
                        value={nurseSim.symptomsInput}
                        disabled={!nurseSim.canEdit || nurseSim.savingIntake}
                        onChange={(e) => nurseSim.setSymptomsInput(e.target.value)}
                        placeholder="Document reported symptoms"
                        style={{ padding: 8, borderRadius: 6, border: "1px solid #ccc" }}
                      />
                    </label>

                    {nurseSim.canEdit && (
                      <div style={{ display: "flex", justifyContent: "flex-end" }}>
                        <button
                          type="submit"
                          className="primary-button"
                          disabled={nurseSim.savingIntake}
                        >
                          {nurseSim.savingIntake
                            ? "Saving..."
                            : "Save Chief Complaint & Symptoms"}
                        </button>
                      </div>
                    )}
                  </div>
                </form>
              )}
              {vitalStatus && (
                <p role="status" style={{ color: "#2e7665", marginBottom: 12 }}>
                  {vitalStatus}
                </p>
              )}

              {(!nurseSim.isSimulation || nurseSim.canEditNurse) && (
                <VitalEntryForm
                  patientAge={patient.patient_age}
                  onSubmitVital={handleSaveVital}
                />
              )}



              <Card title="Historical Vitals">
                <p className="case-help-text" style={{ marginBottom: 12 }}>Click any row to inspect full measurements and clinical warnings.</p>
                <div style={{ cursor: "pointer" }}>
                  <DataTable
                    rows={vitalsList}
                    onRowClick={(item) => setSelectedVitalModal(item)}
                    columns={[
                      ["Date", (item) => formatDate(item.recorded_at ?? item.created_at)],
                      ["BP", (item) => item.systolic && item.diastolic ? `${item.systolic}/${item.diastolic} mmHg` : "Not recorded"],
                      ["HR", (item) => item.heart_rate ? `${item.heart_rate} bpm` : "Not recorded"],
                      ["Temp", (item) => item.temperature ? `${item.temperature} °F` : "Not recorded"],
                      ["SpO2", (item) => item.spo2 ? `${item.spo2}%` : "Not recorded"],
                      ["Resp Rate", (item) => item.respiratory_rate ? `${item.respiratory_rate}/min` : "Not recorded"],
                      ["Weight", (item) => item.weight_lbs ? `${item.weight_lbs} lbs` : "Not recorded"],
                      ["Glucose", (item) => item.blood_glucose_mg_dl ? `${item.blood_glucose_mg_dl} mg/dL` : "Not recorded"],
                    ]}
                  />
                </div>
              </Card>

              {selectedVitalModal && (
                <VitalsDetailModal
                  vital={selectedVitalModal}
                  patientAge={patient.patient_age}
                  onClose={() => setSelectedVitalModal(null)}
                  onDelete={
                    !nurseSim.isSimulation || nurseSim.canEditNurse
                      ? handleDeleteVital
                      : undefined
                  }
                />
              )}
            </div>
          )}

          {tab === "Notes" && (
            <>
              {grading?.rubric?.length > 0 &&
                ["Returned", "Approved"].includes(grading.noteStatus) && (
                  <section
                    className="panel data-panel"
                    style={{
                      display: "flex",
                      alignItems: "center",
                      justifyContent: "space-between",
                      flexWrap: "wrap",
                      gap: 12,
                      padding: "18px 22px",
                      marginBottom: 12,
                      borderLeft: `4px solid ${grading.noteStatus === "Returned" ? "#f59e0b" : MINT
                        }`,
                    }}
                  >
                    <div style={{ display: "flex", alignItems: "center", gap: 12, flexWrap: "wrap" }}>
                      <span
                        className="status-badge"
                        style={{ fontSize: 18, fontWeight: 700, padding: "6px 14px" }}
                      >
                        {grading.noteStatus === "Returned" ? "Returned for revision" : "Approved"}
                      </span>
                      <span style={{ fontSize: 16 }}>
                        {grading.noteStatus === "Returned"
                          ? "Your instructor left feedback on your note."
                          : "Your instructor has reviewed your note."}
                      </span>
                    </div>

                    <button
                      className="primary-button"
                      onClick={() => setTab("Instructions")}
                      style={{ padding: "8px 14px", fontSize: 14 }}
                      type="button"
                    >
                      View grade and feedback
                    </button>
                  </section>
                )}

              {user?.subrole === "Nursing" ? (
                <NursingNotesPage
                  selectedCaseId={patient.id}
                  user={user}
                  onNavigate={onNavigate}
                  embedded
                />
              ) : user?.subrole === "Psychology" ? (
                <PsychologyNotesPage
                  selectedCaseId={patient.id}
                  user={user}
                  onNavigate={onNavigate}
                  embedded
                />
              ) : (
                <PharmacyNotesPage
                  selectedCaseId={patient.id}
                  user={user}
                  onNavigate={onNavigate}
                  onSelectNote={setActiveNote}
                  onSubmissionStatusChange={setSpecialistNoteSubmitted}
                  simulationReadOnly={
                    nurseSim.isSimulation && !canEditSpecialist
                  }
                  patientChart={{
                    ...patient,

                    chief_complaint:
                      activeChiefComplaint ||
                      frontDeskValue(
                        "reason_for_visit",
                        patient.chief_complaint
                      ),

                    history: nurseSim.isSimulation
                      ? nurseSim.medicalHistoryField.value
                      : patient.medical_history ?? patient.history,

                    allergies: nurseSim.isSimulation
                      ? nurseSim.allergiesField.value
                      : patient.allergies,

                    medications: patient.medications,
                  }}
                  chartVitals={vitalFields}
                  embedded
                />
              )}

              {activeNoteId && (
                <Card
                  title="Submission Attachments (Vitals & Lab Orders)"
                  fullWidth
                  action={
                    <div style={{ display: "flex", gap: 8, flexWrap: "wrap" }}>
                      <button
                        type="button"
                        className="secondary-button"
                        disabled={isNoteLocked || savingAttachments}
                        onClick={() => {
                          setPickerError("");
                          setAttachmentStatus("");
                          setIsVitalPickerOpen(true);
                        }}
                      >
                        {attachedVital
                          ? "Change Vital Entry"
                          : "Select Vital Entry (Optional)"}
                      </button>
                      <button
                        type="button"
                        className="secondary-button"
                        disabled={isNoteLocked || savingAttachments}
                        onClick={() => {
                          setPickerError("");
                          setAttachmentStatus("");
                          setIsLabOrderPickerOpen(true);
                        }}
                      >
                        Select Lab Orders (Optional)
                      </button>
                    </div>
                  }
                >

                  {!activeNoteId && (
                    <p className="case-help-text" style={{ marginTop: 0 }}>
                      Create or select a note above to save vitals or lab orders to that note.
                    </p>
                  )}

                  {isNoteLocked && (
                    <p className="case-help-text" style={{ marginTop: 0 }}>
                      This note is {activeNote?.status}. Attachments are locked unless returned for revision.
                    </p>
                  )}

                  {pickerError && (
                    <p role="alert" style={{ color: "#d9534f", fontSize: 13, marginTop: 0 }}>
                      {pickerError}
                    </p>
                  )}

                  {attachmentStatus && (
                    <p role="status" style={{ color: "#2e7665", fontSize: 13, marginTop: 0 }}>
                      {attachmentStatus}
                    </p>
                  )}

                  <div
                    style={{
                      display: "grid",
                      gridTemplateColumns: "repeat(auto-fit, minmax(260px, 1fr))",
                      gap: 16,
                    }}
                  >
                    <div
                      style={{
                        border: "1px solid #e5e9f0",
                        borderRadius: 10,
                        padding: 14,
                        background: "#f9fbff",
                      }}
                    >
                      <div
                        style={{
                          display: "flex",
                          justifyContent: "space-between",
                          alignItems: "center",
                          marginBottom: 8,
                        }}
                      >
                        <strong style={{ fontSize: 13 }}>Attached Vital Entry (Max 1)</strong>
                        {attachedVital && (
                          <button
                            type="button"
                            className="text-button text-button--danger"
                            disabled={isNoteLocked || savingAttachments || !activeNoteId}
                            onClick={() => persistAttachments(null, attachedLabOrderIds)}
                          >
                            Remove
                          </button>
                        )}
                      </div>
                      {attachedVital ? (
                        <p className="case-help-text" style={{ margin: 0 }}>
                          {formatDate(attachedVital.recorded_at ?? attachedVital.created_at)} —{" "}
                          {attachedVital.systolic && attachedVital.diastolic
                            ? `BP ${attachedVital.systolic}/${attachedVital.diastolic} mmHg`
                            : "BP N/A"}
                          {attachedVital.heart_rate ? `, HR ${attachedVital.heart_rate} bpm` : ""}
                          {attachedVital.spo2 ? `, SpO2 ${attachedVital.spo2}%` : ""}
                        </p>
                      ) : (
                        <p className="case-help-text" style={{ margin: 0 }}>
                          No vital entry selected.
                        </p>
                      )}
                    </div>

                    <div
                      style={{
                        border: "1px solid #e5e9f0",
                        borderRadius: 10,
                        padding: 14,
                        background: "#f9fbff",
                      }}
                    >
                      <div
                        style={{
                          display: "flex",
                          justifyContent: "space-between",
                          alignItems: "center",
                          marginBottom: 8,
                        }}
                      >
                        <strong style={{ fontSize: 13 }}>
                          Attached Lab Orders ({attachedLabOrders.length})
                        </strong>
                        {attachedLabOrders.length > 0 && (
                          <button
                            type="button"
                            className="text-button text-button--danger"
                            disabled={isNoteLocked || savingAttachments || !activeNoteId}
                            onClick={() => persistAttachments(attachedVitalId, [])}
                          >
                            Clear all
                          </button>
                        )}
                      </div>
                      {attachedLabOrders.length > 0 ? (
                        <ul style={{ margin: 0, paddingLeft: 18 }}>
                          {attachedLabOrders.map((order) => (
                            <li
                              key={order.id}
                              style={{
                                display: "flex",
                                justifyContent: "space-between",
                                alignItems: "center",
                                gap: 8,
                                marginBottom: 6,
                                fontSize: 13,
                              }}
                            >
                              <span>
                                <strong>{order.test_name}</strong>{" "}
                                <span className="case-help-text">
                                  ({order.category || "General"} · {order.priority || "Routine"})
                                </span>
                              </span>
                              <button
                                type="button"
                                className="text-button text-button--danger"
                                disabled={isNoteLocked || savingAttachments || !activeNoteId}
                                onClick={() =>
                                  persistAttachments(
                                    attachedVitalId,
                                    attachedLabOrderIds.filter(
                                      (id) => String(id) !== String(order.id),
                                    ),
                                  )
                                }
                              >
                                Remove
                              </button>
                            </li>
                          ))}
                        </ul>
                      ) : (
                        <p className="case-help-text" style={{ margin: 0 }}>
                          No lab orders selected.
                        </p>
                      )}
                    </div>
                  </div>
                </Card>
              )}

              {isVitalPickerOpen && (
                <div
                  style={{
                    position: "fixed",
                    inset: 0,
                    width: "100%",
                    height: "100%",
                    overflowX: "hidden",
                    boxSizing: "border-box",
                    background: "rgba(0, 0, 0, 0.5)",
                    display: "flex",
                    alignItems: "center",
                    justifyContent: "center",
                    padding: 16,
                    zIndex: 1000,
                  }}
                >
                  <div
                    className="panel data-panel"
                    style={{
                      width: "100%",
                      maxWidth: 560,
                      padding: 24,
                      background: "#fff",
                      borderRadius: 12,
                      maxHeight: "85vh",
                      overflowY: "auto",
                    }}
                  >
                    <div
                      style={{
                        display: "flex",
                        justifyContent: "space-between",
                        alignItems: "center",
                        marginBottom: 12,
                      }}
                    >
                      <h2 style={{ margin: 0, fontSize: 18 }}>Select Vital Entry (Choose 1)</h2>
                      <button
                        type="button"
                        className="secondary-button"
                        onClick={() => setIsVitalPickerOpen(false)}
                        style={{ padding: "4px 8px" }}
                      >
                        ✕
                      </button>
                    </div>
                    <p className="case-help-text" style={{ marginBottom: 12 }}>
                      Condensed case vitals list. Selecting a vital replaces any previously chosen vital.
                    </p>

                    {vitalsList.length === 0 ? (
                      <p className="case-help-text">No vitals recorded for this case yet.</p>
                    ) : (
                      <div style={{ display: "grid", gap: 8, marginBottom: 16 }}>
                        {vitalsList.map((vital) => {
                          const isSelected = String(vital.id) === String(attachedVitalId);
                          return (
                            <div
                              key={vital.id}
                              style={{
                                display: "flex",
                                justifyContent: "space-between",
                                alignItems: "center",
                                gap: 12,
                                padding: 12,
                                borderRadius: 8,
                                border: `1px solid ${isSelected ? MINT : "#e2e8f0"}`,
                                background: isSelected ? "#eefcf8" : "#fff",
                              }}
                            >
                              <div style={{ fontSize: 13 }}>
                                <strong>
                                  {formatDate(vital.recorded_at ?? vital.created_at)}
                                </strong>
                                <div className="case-help-text">
                                  BP:{" "}
                                  {vital.systolic && vital.diastolic
                                    ? `${vital.systolic}/${vital.diastolic}`
                                    : "—"}{" "}
                                  | HR: {vital.heart_rate ?? "—"} | SpO2:{" "}
                                  {vital.spo2 ?? "—"}% | Temp: {vital.temperature ?? "—"}°F
                                </div>
                              </div>
                              <button
                                type="button"
                                className={isSelected ? "secondary-button" : "primary-button"}
                                disabled={savingAttachments}
                                onClick={() => handleSelectVital(vital.id)}
                              >
                                {isSelected ? "Selected" : "Select"}
                              </button>
                            </div>
                          );
                        })}
                      </div>
                    )}

                    <div style={{ display: "flex", justifyContent: "flex-end", gap: 8 }}>
                      {attachedVitalId != null && (
                        <button
                          type="button"
                          className="secondary-button"
                          disabled={savingAttachments}
                          onClick={async () => {
                            setIsVitalPickerOpen(false);
                            await persistAttachments(null, attachedLabOrderIds);
                          }}
                        >
                          Clear Selection
                        </button>
                      )}
                      <button
                        type="button"
                        className="secondary-button"
                        onClick={() => setIsVitalPickerOpen(false)}
                      >
                        Close
                      </button>
                    </div>
                  </div>
                </div>
              )}

              {isLabOrderPickerOpen && (
                <div
                  style={{
                    position: "fixed",
                    inset: 0,
                    width: "100%",
                    height: "100%",
                    overflowX: "hidden",
                    boxSizing: "border-box",
                    background: "rgba(0, 0, 0, 0.5)",
                    display: "flex",
                    alignItems: "center",
                    justifyContent: "center",
                    padding: 16,
                    zIndex: 1000,
                  }}
                >
                  <div
                    className="panel data-panel"
                    style={{
                      width: "100%",
                      maxWidth: 600,
                      padding: 24,
                      background: "#fff",
                      borderRadius: 12,
                      maxHeight: "85vh",
                      overflowY: "auto",
                    }}
                  >
                    <div
                      style={{
                        display: "flex",
                        justifyContent: "space-between",
                        alignItems: "center",
                        marginBottom: 12,
                      }}
                    >
                      <h2 style={{ margin: 0, fontSize: 18 }}>
                        Select Lab Orders ({attachedLabOrderIds.length} selected)
                      </h2>
                      <button
                        type="button"
                        className="secondary-button"
                        onClick={() => {
                          setPickerError("");
                          setIsLabOrderPickerOpen(false);
                        }}
                        style={{ padding: "4px 8px" }}
                      >
                        ✕
                      </button>
                    </div>
                    <p className="case-help-text" style={{ marginBottom: 12 }}>
                      Select one or more lab orders with distinct test names.
                    </p>

                    {pickerError && (
                      <p role="alert" style={{ color: "#d9534f", fontSize: 13, marginBottom: 12 }}>
                        {pickerError}
                      </p>
                    )}

                    {ordersList.length === 0 ? (
                      <p className="case-help-text">No lab orders available for this case yet.</p>
                    ) : (
                      <div style={{ display: "grid", gap: 8, marginBottom: 16 }}>
                        {ordersList.map((order) => {
                          const isChecked = attachedLabOrderIds.some(
                            (id) => String(id) === String(order.id),
                          );
                          return (
                            <label
                              key={order.id}
                              style={{
                                display: "flex",
                                alignItems: "center",
                                justifyContent: "space-between",
                                gap: 12,
                                padding: 12,
                                borderRadius: 8,
                                border: `1px solid ${isChecked ? MINT : "#e2e8f0"}`,
                                background: isChecked ? "#eefcf8" : "#fff",
                                cursor: "pointer",
                              }}
                            >
                              <div style={{ display: "flex", alignItems: "center", gap: 10 }}>
                                <input
                                  type="checkbox"
                                  checked={isChecked}
                                  disabled={savingAttachments}
                                  onChange={() => handleToggleLabOrder(order)}
                                />
                                <div>
                                  <strong style={{ fontSize: 13 }}>{order.test_name}</strong>
                                  <div className="case-help-text">
                                    {order.category || "General"} · {order.priority || "Routine"} ·{" "}
                                    {order.status || "Draft"}
                                  </div>
                                </div>
                              </div>
                            </label>
                          );
                        })}
                      </div>
                    )}

                    <div style={{ display: "flex", justifyContent: "flex-end", gap: 8 }}>
                      <button
                        type="button"
                        className="primary-button"
                        onClick={() => {
                          setPickerError("");
                          setIsLabOrderPickerOpen(false);
                        }}
                      >
                        Done
                      </button>
                    </div>
                  </div>
                </div>
              )}
            </>
          )}


          {tab === "Appointments" && (
            <Card title="Appointments" fullWidth>
              {appointments.length > 0 ? (
                <div className="student-appointments-wrapper">
                  <table className="student-appointments-table">
                    <thead>
                      <tr>
                        <th>Reason for Visit</th>
                        <th>Date</th>
                        <th>Provider</th>
                        <th>Status</th>
                      </tr>
                    </thead>

                    <tbody>
                      {sortRecent(appointments, [
                        "appointment_date",
                        "scheduled_at",
                        "date",
                      ]).map((appointment, index) => (
                        <tr key={appointment.id ?? index}>
                          <td className="appointment-reason">
                            {appointment.reason ||
                              appointment.title ||
                              "Not recorded"}
                          </td>

                          <td>
                            {formatDate(
                              appointment.appointment_date ??
                              appointment.scheduled_at ??
                              appointment.date
                            )}
                          </td>

                          <td>
                            {appointment.provider?.trim() ||
                              "Not assigned"}
                          </td>

                          <td>
                            <span
                              className={`appointment-status ${String(appointment.status ?? "")
                                  .toLowerCase()
                                  .replaceAll(" ", "-")
                                }`}
                            >
                              {appointment.status || "Unknown"}
                            </span>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              ) : (
                <p className="case-help-text">
                  No appointments recorded.
                </p>
              )}
            </Card>
          )}

          {tab === "Referrals" && (
            <ReferralsCasePage
              referrals={referrals}
              isSimulation={nurseSim.isSimulation}
              canEdit={nurseSim.canEditNurse}
              referralField={nurseSim.referralField}
              onSaveReferral={nurseSim.saveNurseSection}
            />
          )}
        </main>
      </div>
    </div>
  );
}
