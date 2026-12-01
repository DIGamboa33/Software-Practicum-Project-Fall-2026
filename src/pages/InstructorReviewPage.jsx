import { useEffect, useRef, useState } from "react";
import ReviewDecisionPanel from "../components/ReviewDecisionPanel";
import Icon from "../components/Icon";
import { fetchInstructorSubmissionAttachments } from "../lib/api";

const STATUS_OPTIONS = [
  "All",
  "Pending Review",
  "Approved",
  "Returned",
];

const TEMPLATE_NAMES = {
  pharmacy_soap: "Pharmacy SOAP Note",
  pharmacy_sbar: "Pharmacy SBAR Note",
  pharmacy_mtm: "Pharmacy MTM Note",
};

function getAccessToken() {
  return sessionStorage.getItem("careflow-access-token");
}

async function instructorRequest(path) {
  const token = getAccessToken();

  if (!token) {
    throw new Error("Please sign in again.");
  }

  const response = await fetch(`/api/instructor${path}`, {
    headers: {
      Authorization: `Bearer ${token}`,
    },
  });

  const result = await response.json().catch(() => ({}));

  if (!response.ok) {
    throw new Error(
      result.message || "Unable to load instructor reviews."
    );
  }

  return result;
}

function formatDate(value) {
  if (!value) return "Date unavailable";

  const date = new Date(value);

  return Number.isNaN(date.getTime())
    ? "Date unavailable"
    : date.toLocaleString();
}

function formatStudent(student) {
  if (!student) return "Unknown student";

  if (student.name) return student.name;

  return (
    [student.first_name, student.last_name]
      .filter(Boolean)
      .join(" ") || "Unknown student"
  );
}

function formatLabel(value) {
  return String(value)
    .replace(/_/g, " ")
    .replace(/([a-z])([A-Z])/g, "$1 $2")
    .replace(/\b\w/g, (char) => char.toUpperCase());
}

function getTemplateName(note) {
  const type =
    note?.note_type ||
    note?.noteType ||
    note?.type ||
    note?.content?.type ||
    "soap";

  return TEMPLATE_NAMES[type] || `${formatLabel(type)} Note`;
}

function DisplayValue({ value }) {
  if (
    value === null ||
    value === undefined ||
    value === ""
  ) {
    return (
      <span
        style={{
          color: "#94a3b8",
          fontSize: "14px",
        }}
      >
        Not provided
      </span>
    );
  }

  if (Array.isArray(value)) {
    if (value.length === 0) {
      return (
        <span
          style={{
            color: "#94a3b8",
            fontSize: "14px",
          }}
        >
          None recorded
        </span>
      );
    }

    return (
      <ul
        style={{
          margin: "6px 0",
          paddingLeft: "20px",
          color: "#334155",
        }}
      >
        {value.map((item, index) => (
          <li
            key={index}
            style={{ marginBottom: "6px" }}
          >
            <DisplayValue value={item} />
          </li>
        ))}
      </ul>
    );
  }

  if (typeof value === "object") {
    const entries = Object.entries(value).filter(
      ([key]) =>
        key !== "medication_id" &&
        key !== "id"
    );

    if (entries.length === 0) {
      return (
        <span style={{ color: "#94a3b8" }}>
          No information recorded
        </span>
      );
    }

    return (
      <div
        style={{
          display: "grid",
          gap: "12px",
          marginTop: "8px",
        }}
      >
        {entries.map(([key, item]) => (
          <div
            key={key}
            style={{
              padding: "12px 16px",
              background: "#f8fafc",
              border: "1px solid #e2e8f0",
              borderRadius: "8px",
            }}
          >
            <strong
              style={{
                display: "block",
                marginBottom: "5px",
                fontSize: "13px",
                fontWeight: 600,
                color: "#475569",
              }}
            >
              {formatLabel(key)}
            </strong>

            <DisplayValue value={item} />
          </div>
        ))}
      </div>
    );
  }

  return (
    <p
      style={{
        margin: 0,
        fontSize: "14px",
        lineHeight: 1.7,
        color: "#334155",
        whiteSpace: "pre-wrap",
        overflowWrap: "anywhere",
      }}
    >
      {String(value)}
    </p>
  );
}

function NoteDetails({ note }) {
  if (!note) {
    return (
      <p>No note available for this submission.</p>
    );
  }

  const rawContent =
    note.content &&
      typeof note.content === "object"
      ? note.content
      : {};

  const noteTitle =
    note.title ||
    rawContent.title ||
    "Untitled Note";

  const templateName = getTemplateName(note);

  // Pharmacy templates store their form fields
  // inside content.content.
  const mainContent =
    rawContent.content &&
      typeof rawContent.content === "object" &&
      !Array.isArray(rawContent.content)
      ? rawContent.content
      : rawContent;

  const excludedFields = [
    "title",
    "type",
    "instructorId",
    "instructorName",
    "submittedAt",
    "createdAt",
    "updatedAt",
  ];

  const contentSections =
    mainContent &&
      typeof mainContent === "object" &&
      !Array.isArray(mainContent)
      ? Object.entries(mainContent).filter(
        ([key]) => !excludedFields.includes(key)
      )
      : [];

  // These are saved separately from the main
  // template content in Pharmacy notes.
  const additionalSections = [];

  if (
    mainContent !== rawContent &&
    rawContent.vitals &&
    Object.keys(rawContent.vitals).length > 0
  ) {
    additionalSections.push([
      "Vitals",
      rawContent.vitals,
    ]);
  }

  if (
    mainContent !== rawContent &&
    Array.isArray(rawContent.problems) &&
    rawContent.problems.length > 0
  ) {
    additionalSections.push([
      "Problems",
      rawContent.problems,
    ]);
  }

  if (
    mainContent !== rawContent &&
    Array.isArray(rawContent.medications) &&
    rawContent.medications.length > 0
  ) {
    additionalSections.push([
      "Medications",
      rawContent.medications,
    ]);
  }

  const allSections = [
    ...contentSections,
    ...additionalSections,
  ];

  return (
    <article style={{ marginTop: "24px" }}>
      <div
        style={{
          padding: "20px",
          border: "1px solid #e2e8f0",
          borderRadius: "12px",
          background: "#f8fafc",
          marginBottom: "20px",
        }}
      >
        <p
          style={{
            margin: "0 0 8px",
            fontSize: "12px",
            fontWeight: 700,
            color: "#64748b",
            textTransform: "uppercase",
            letterSpacing: "0.5px",
          }}
        >
          {templateName}
        </p>

        <h2
          style={{
            margin: "0 0 12px",
            color: "#0f172a",
          }}
        >
          {noteTitle}
        </h2>

        <div
          style={{
            display: "flex",
            flexWrap: "wrap",
            gap: "16px",
            color: "#64748b",
            fontSize: "13px",
          }}
        >
          <span>
            <strong>Status:</strong>{" "}
            {note.status || "Unknown"}
          </span>

          <span>
            <strong>Last Updated:</strong>{" "}
            {formatDate(note.updated_at || note.updatedAt)}
          </span>
        </div>
      </div>

      {allSections.length === 0 ? (
        <p>No note content available.</p>
      ) : (
        <div
          style={{
            display: "grid",
            gap: "16px",
          }}
        >
          {allSections.map(([section, value]) => (
            <div
              key={section}
              style={{
                padding: "20px",
                border: "1px solid #e2e8f0",
                borderRadius: "12px",
                background: "#fff",
              }}
            >
              <h3
                style={{
                  margin: "0 0 14px",
                  color: "#0f172a",
                  fontSize: "16px",
                  fontWeight: 650,
                }}
              >
                {formatLabel(section)}
              </h3>

              <DisplayValue value={value} />
            </div>
          ))}
        </div>
      )}
    </article>
  );
}

function NoteAttachments({ attachedVitals = [], attachedLabOrders = [] }) {
  return (
    <section
      aria-label="Attached vitals and lab orders"
      style={{
        marginTop: "20px",
        padding: "20px",
        border: "1px solid #e2e8f0",
        borderRadius: "12px",
        background: "#fff",
      }}
    >
      <h3
        style={{
          margin: "0 0 14px",
          color: "#0f172a",
          fontSize: "16px",
          fontWeight: 650,
        }}
      >
        Attached Vitals &amp; Lab Orders
      </h3>

      <div
        style={{
          display: "grid",
          gridTemplateColumns: "repeat(auto-fit, minmax(260px, 1fr))",
          gap: "16px",
        }}
      >
        <div
          style={{
            padding: "14px 16px",
            background: "#f8fafc",
            border: "1px solid #e2e8f0",
            borderRadius: "8px",
          }}
        >
          <strong
            style={{
              display: "block",
              marginBottom: "8px",
              fontSize: "13px",
              color: "#475569",
            }}
          >
            Attached Vital Entry
          </strong>

          {attachedVitals.length === 0 ? (
            <span style={{ color: "#94a3b8", fontSize: "14px" }}>
              None attached
            </span>
          ) : (
            attachedVitals.map((vital) => (
              <div
                key={vital.id}
                style={{ fontSize: "13px", color: "#334155", lineHeight: 1.6 }}
              >
                <div>
                  <strong>Recorded:</strong>{" "}
                  {formatDate(vital.recorded_at || vital.created_at)}
                </div>
                <div>
                  <strong>BP:</strong>{" "}
                  {vital.systolic != null && vital.diastolic != null
                    ? `${vital.systolic}/${vital.diastolic} mmHg`
                    : "Not recorded"}{" "}
                  · <strong>HR:</strong>{" "}
                  {vital.heart_rate != null ? `${vital.heart_rate} bpm` : "—"} ·{" "}
                  <strong>SpO2:</strong>{" "}
                  {vital.spo2 != null ? `${vital.spo2}%` : "—"}
                </div>
                <div>
                  <strong>Temp:</strong>{" "}
                  {vital.temperature != null ? `${vital.temperature}°F` : "—"}{" "}
                  · <strong>RR:</strong>{" "}
                  {vital.respiratory_rate != null
                    ? `${vital.respiratory_rate}/min`
                    : "—"}{" "}
                  · <strong>Glucose:</strong>{" "}
                  {vital.blood_glucose_mg_dl != null
                    ? `${vital.blood_glucose_mg_dl} mg/dL`
                    : "—"}
                </div>
              </div>
            ))
          )}
        </div>

        <div
          style={{
            padding: "14px 16px",
            background: "#f8fafc",
            border: "1px solid #e2e8f0",
            borderRadius: "8px",
          }}
        >
          <strong
            style={{
              display: "block",
              marginBottom: "8px",
              fontSize: "13px",
              color: "#475569",
            }}
          >
            Attached Lab Orders ({attachedLabOrders.length})
          </strong>

          {attachedLabOrders.length === 0 ? (
            <span style={{ color: "#94a3b8", fontSize: "14px" }}>
              None attached
            </span>
          ) : (
            <ul
              style={{
                margin: 0,
                paddingLeft: "18px",
                color: "#334155",
                fontSize: "13px",
              }}
            >
              {attachedLabOrders.map((order) => (
                <li key={order.id} style={{ marginBottom: "6px" }}>
                  <strong>{order.test_name}</strong>
                  {order.test_code ? ` (${order.test_code})` : ""} —{" "}
                  {[
                    order.category,
                    order.priority,
                    order.specimen_type,
                    order.status,
                  ]
                    .filter(Boolean)
                    .join(" · ")}
                  {order.clinical_indication ? (
                    <div style={{ color: "#64748b", fontSize: "12px" }}>
                      Indication: {order.clinical_indication}
                    </div>
                  ) : null}
                </li>
              ))}
            </ul>
          )}
        </div>
      </div>
    </section>
  );
}

async function instructorSend(path, method, body) {
  const token = getAccessToken();
  if (!token) throw new Error("Please sign in again.");

  const response = await fetch(`/api/instructor${path}`, {
    method,
    headers: {
      "Content-Type": "application/json",
      Authorization: `Bearer ${token}`,
    },
    body: JSON.stringify(body),
  });
  const result = await response.json().catch(() => ({}));
  if (!response.ok) throw new Error(result.message || "Request failed.");
  return result;
}

const simButton = {
  padding: "9px 15px",
  border: "1px solid #cbd5e1",
  borderRadius: "9px",
  background: "#fff",
  color: "#334155",
  font: "inherit",
  fontSize: "13px",
  fontWeight: 600,
  cursor: "pointer",
};

const SHARED_KEY_BY_STEP = {
  front_desk_checkin: "front_desk",
  nurse_intake: "nurse",
  provider_visit: "provider",
  billing: "billing",
};

function cleanShared(section) {
  if (!section || typeof section !== "object") return null;
  const { draft_saved_at, ...rest } = section;
  return Object.keys(rest).length ? rest : null;
}

function simulationStatus(sim) {
  if (sim.review?.status === "approved") return "Approved";
  if (sim.review?.status === "reviewed") return "Reviewed";
  if (sim.status === "completed") return "Ready to review";
  return "In progress";
}

function simulationStatusStyle(label) {
  if (label === "Approved") return { background: "#dcfce7", color: "#166534" };
  if (label === "Reviewed") return { background: "#eef2ff", color: "#4338ca" };
  if (label === "Ready to review") return { background: "#fef3c7", color: "#92400e" };
  return { background: "#f1f5f9", color: "#475569" };
}

function SimulationReviewDialog({ encounterId, onClose, onSaved }) {
  const dialogRef = useRef(null);
  const [data, setData] = useState(null);
  const [note, setNote] = useState(null);
  const [attachments, setAttachments] = useState({
    attachedVitals: [],
    attachedLabOrders: [],
  });
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [message, setMessage] = useState("");
  const [saving, setSaving] = useState(false);
  const [status, setStatus] = useState("reviewed");
  const [points, setPoints] = useState("");
  const [overall, setOverall] = useState("");
  const [studentFeedback, setStudentFeedback] = useState({});

  useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog) return;
    if (encounterId && !dialog.open) dialog.showModal();
    if (!encounterId && dialog.open) dialog.close();
  }, [encounterId]);

  useEffect(() => {
    if (!encounterId) return undefined;
    let active = true;

    setData(null);
    setNote(null);
    setAttachments({ attachedVitals: [], attachedLabOrders: [] });
    setError("");
    setMessage("");
    setLoading(true);

    async function load() {
      try {
        const result = await instructorRequest(`/simulations/${encounterId}`);
        if (!active) return;

        setData(result);
        const review = result.review;
        setStatus(review?.status === "approved" ? "approved" : "reviewed");
        setPoints(review?.points ?? "");
        setOverall(review?.overallFeedback || "");
        setStudentFeedback(review?.studentFeedback || {});

        const providerStep = result.steps.find((s) => s.stepKey === "provider_visit");
        if (providerStep?.assignmentId) {
          try {
            const [noteResult, attachmentResult] = await Promise.all([
              instructorRequest(`/submissions/${providerStep.assignmentId}`),
              fetchInstructorSubmissionAttachments(providerStep.assignmentId),
            ]);
            if (!active) return;
            setNote(noteResult.note || null);
            setAttachments({
              attachedVitals: attachmentResult.attachedVitals || [],
              attachedLabOrders: attachmentResult.attachedLabOrders || [],
            });
          } catch {
            // The specialist hasn't submitted a note yet.
          }
        }
      } catch (loadError) {
        if (active) {
          setError(loadError instanceof Error ? loadError.message : "Unable to open simulation.");
        }
      } finally {
        if (active) setLoading(false);
      }
    }

    load();
    return () => {
      active = false;
    };
  }, [encounterId]);

  async function save(event) {
    event.preventDefault();
    setSaving(true);
    setError("");
    setMessage("");

    try {
      await instructorSend(`/simulations/${encounterId}/review`, "PATCH", {
        status,
        points: data.case?.is_graded === false ? null : Number(points),
        overallFeedback: overall,
        studentFeedback,
      });
      setMessage("Review saved.");
      await onSaved();
    } catch (saveError) {
      setError(saveError instanceof Error ? saveError.message : "Unable to save review.");
    } finally {
      setSaving(false);
    }
  }

  const isGraded = data?.case?.is_graded !== false;
  const isCompleted = data?.status === "completed";

  // A student can hold more than one role, so list each student once.
  const students = [];
  for (const step of data?.steps || []) {
    if (step.studentId && !students.some((s) => s.id === step.studentId)) {
      students.push({ id: step.studentId, name: step.studentName, role: step.label });
    }
  }

  const stepStatusLabel = (value) =>
    value === "done" ? "Completed" : value === "open" ? "In progress" : "Not started";

  return (
    <dialog
      ref={dialogRef}
      className="assign-modal"
      onClose={onClose}
      onClick={(event) => {
        if (event.target === event.currentTarget) onClose();
      }}
      style={{ width: "min(960px, 94vw)", overflow: "visible", outline: "none" }}
    >
      {encounterId && (
        <div
          style={{
            margin: "14px 0",
            padding: "14px 32px",
            maxHeight: "calc(90vh - 28px)",
            overflowY: "auto",
            borderRadius: "inherit",
          }}
        >
          <header style={{ marginBottom: "16px" }}>
            <p className="section-label">Simulation review</p>
            <h2>{data?.case?.title || "Simulation"}</h2>
            {data?.case?.patient_name && (
              <p style={{ margin: "4px 0 0", color: "#64748b" }}>
                Patient: {data.case.patient_name}
              </p>
            )}
          </header>

          {loading && <p className="directory-loading">Loading simulation…</p>}
          {error && <p className="directory-error">{error}</p>}

          {data && (
            <>
              {data.steps.map((step) => {
                const section = cleanShared(data.sharedData?.[SHARED_KEY_BY_STEP[step.stepKey]]);
                const isProvider = step.stepKey === "provider_visit";
                return (
                  <section
                    key={step.stepKey}
                    style={{
                      margin: "0 0 16px",
                      padding: "20px",
                      border: "1px solid #e2e8f0",
                      borderRadius: "12px",
                      background: "#fff",
                    }}
                  >
                    <header
                      style={{
                        display: "flex",
                        justifyContent: "space-between",
                        flexWrap: "wrap",
                        gap: "8px",
                        marginBottom: "12px",
                      }}
                    >
                      <h3 style={{ margin: 0, fontSize: "16px", color: "#0f172a" }}>
                        {step.label}
                      </h3>
                      <span style={{ color: "#64748b", fontSize: "13px" }}>
                        {step.studentName} · {stepStatusLabel(step.status)}
                      </span>
                    </header>

                    {section && <DisplayValue value={section} />}

                    {!isProvider && !section && (
                      <span style={{ color: "#94a3b8", fontSize: "14px" }}>
                        Nothing was entered for this step.
                      </span>
                    )}

                    {isProvider &&
                      (note ? (
                        <>
                          <NoteDetails note={note} />
                          <NoteAttachments
                            attachedVitals={attachments.attachedVitals}
                            attachedLabOrders={attachments.attachedLabOrders}
                          />
                        </>
                      ) : (
                        !section && (
                          <span style={{ color: "#94a3b8", fontSize: "14px" }}>
                            No note was submitted.
                          </span>
                        )
                      ))}
                  </section>
                );
              })}

              <form
                onSubmit={save}
                style={{
                  padding: "20px",
                  border: "1px solid #e2e8f0",
                  borderRadius: "12px",
                  background: "#f8fafc",
                  display: "grid",
                  gap: "14px",
                }}
              >
                <h3 style={{ margin: 0, fontSize: "16px", color: "#0f172a" }}>Your review</h3>

                {!isCompleted && (
                  <p className="case-help-text" style={{ margin: 0 }}>
                    You can save a review once every role has completed its step.
                  </p>
                )}

                <div style={{ display: "flex", gap: "20px", flexWrap: "wrap" }}>
                  {[
                    ["reviewed", "Reviewed"],
                    ["approved", "Approved"],
                  ].map(([value, label]) => (
                    <label
                      key={value}
                      style={{ display: "flex", alignItems: "center", gap: "8px" }}
                    >
                      <input
                        type="radio"
                        name="simulation-decision"
                        checked={status === value}
                        onChange={() => setStatus(value)}
                      />
                      {label}
                    </label>
                  ))}
                </div>

                {isGraded && (
                  <label style={{ display: "grid", gap: "4px", maxWidth: "220px" }}>
                    <span style={{ fontSize: "13px", fontWeight: 600 }}>
                      Points (0 to {data.maxPoints})
                    </span>
                    <input
                      type="number"
                      min="0"
                      max={data.maxPoints}
                      step="0.5"
                      required
                      value={points}
                      onChange={(event) => setPoints(event.target.value)}
                      style={{ padding: "10px 12px", border: "1px solid #dbe2ea", borderRadius: "8px" }}
                    />
                  </label>
                )}

                <label style={{ display: "grid", gap: "4px" }}>
                  <span style={{ fontSize: "13px", fontWeight: 600 }}>
                    Overall feedback (optional)
                  </span>
                  <textarea
                    rows={3}
                    maxLength={4000}
                    value={overall}
                    onChange={(event) => setOverall(event.target.value)}
                    style={{ padding: "10px 12px", border: "1px solid #dbe2ea", borderRadius: "8px" }}
                  />
                </label>

                {students.length > 0 && (
                  <div style={{ display: "grid", gap: "10px" }}>
                    <strong style={{ fontSize: "13px" }}>Feedback for each student (optional)</strong>
                    {students.map((student) => (
                      <label key={student.id} style={{ display: "grid", gap: "4px" }}>
                        <span style={{ fontSize: "13px", color: "#475569" }}>
                          {student.name} · {student.role}
                        </span>
                        <textarea
                          rows={2}
                          maxLength={2000}
                          value={studentFeedback[student.id] || ""}
                          onChange={(event) =>
                            setStudentFeedback((current) => ({
                              ...current,
                              [student.id]: event.target.value,
                            }))
                          }
                          style={{ padding: "10px 12px", border: "1px solid #dbe2ea", borderRadius: "8px" }}
                        />
                      </label>
                    ))}
                  </div>
                )}

                {message && <p role="status" style={{ margin: 0, color: "#166534" }}>{message}</p>}

                <div style={{ display: "flex", justifyContent: "flex-end", gap: "10px" }}>
                  <button type="button" style={simButton} onClick={onClose}>
                    Close
                  </button>
                  <button
                    type="submit"
                    className="primary-button"
                    disabled={saving || !isCompleted}
                  >
                    {saving ? "Saving…" : data.review ? "Update review" : "Save review"}
                  </button>
                </div>
              </form>
            </>
          )}
        </div>
      )}
    </dialog>
  );
}

function InstructorReviewPage() {
  const [submissions, setSubmissions] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  const [filter, setFilter] = useState("All");
  const [search, setSearch] = useState("");

  const [selectedAssignmentId, setSelectedAssignmentId] =
    useState(null);

  const [details, setDetails] = useState(null);
  const [detailsLoading, setDetailsLoading] =
    useState(false);
  const [detailsError, setDetailsError] = useState("");

  const dialogRef = useRef(null);

    const [tab, setTab] = useState("simulations");
  const [simulations, setSimulations] = useState([]);
  const [simLoading, setSimLoading] = useState(true);
  const [simError, setSimError] = useState("");
  const [simFilter, setSimFilter] = useState("All");
  const [selectedEncounterId, setSelectedEncounterId] = useState(null);

  async function loadSimulations() {
    try {
      setSimError("");
      const result = await instructorRequest("/simulations");
      setSimulations(result.simulations || []);
    } catch (loadError) {
      setSimError(loadError instanceof Error ? loadError.message : "Unable to load simulations.");
    } finally {
      setSimLoading(false);
    }
  }

  useEffect(() => {
    loadSimulations();
  }, []);

  const simulationAssignmentIds = new Set(
    simulations.flatMap((sim) => sim.assignmentIds || []),
  );
  const regularSubmissions = submissions.filter(
    (item) => !simulationAssignmentIds.has(item.assignmentId),
  );
  const visibleSimulations = simulations.filter(
    (sim) => simFilter === "All" || simulationStatus(sim) === simFilter,
  );

  const simReadyCount = simulations.filter(
    (sim) => simulationStatus(sim) === "Ready to review",
  ).length;
  const simApprovedCount = simulations.filter(
    (sim) => simulationStatus(sim) === "Approved",
  ).length;

  const [submissionAttachments, setSubmissionAttachments] = useState({
    attachedVitals: [],
    attachedLabOrders: [],
  });

  // Open or close the popup whenever a submission is selected
  useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog) return;

    if (selectedAssignmentId !== null && !dialog.open) dialog.showModal();
    if (selectedAssignmentId === null && dialog.open) dialog.close();
  }, [selectedAssignmentId]);

  function closeSubmission() {
    setSelectedAssignmentId(null);
    setDetails(null);
    setDetailsError("");
    setSubmissionAttachments({ attachedVitals: [], attachedLabOrders: [] });
  }

  async function loadSubmissions() {
    setLoading(true);
    setError("");

    try {
      const result = await instructorRequest(
        "/submissions"
      );

      setSubmissions(result.submissions || []);
    } catch (loadError) {
      setError(
        loadError instanceof Error
          ? loadError.message
          : "Unable to load submissions."
      );
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    let active = true;

    async function load() {
      try {
        const result = await instructorRequest(
          "/submissions"
        );

        if (active) {
          setSubmissions(result.submissions || []);
        }
      } catch (loadError) {
        if (active) {
          setError(
            loadError instanceof Error
              ? loadError.message
              : "Unable to load submissions."
          );
        }
      } finally {
        if (active) {
          setLoading(false);
        }
      }
    }

    load();

    return () => {
      active = false;
    };
  }, []);

  async function loadSubmissionAttachments(assignmentId) {
    try {
      const attachmentResult =
        await fetchInstructorSubmissionAttachments(assignmentId);
      setSubmissionAttachments({
        attachedVitals: attachmentResult.attachedVitals || [],
        attachedLabOrders: attachmentResult.attachedLabOrders || [],
      });
    } catch {
      setSubmissionAttachments({ attachedVitals: [], attachedLabOrders: [] });
    }
  }

    async function refreshAfterReview() {
      await loadSubmissions();

      if (!details?.assignmentId) return;

      try {
        const [result] = await Promise.all([
          instructorRequest(`/submissions/${details.assignmentId}`),
          loadSubmissionAttachments(details.assignmentId),
        ]);

        setDetails(result);
        setDetailsError("");
      } catch (refreshError) {
        setDetailsError(
          refreshError.message ||
          "Unable to refresh this submission."
        );
      }
    }


    async function openSubmission(assignmentId) {

      setSelectedAssignmentId(assignmentId);
      setDetails(null);
      setDetailsError("");
      setSubmissionAttachments({ attachedVitals: [], attachedLabOrders: [] });
      setDetailsLoading(true);

      try {
        const [result] = await Promise.all([
          instructorRequest(`/submissions/${assignmentId}`),
          loadSubmissionAttachments(assignmentId),
        ]);

        setDetails(result);
      } catch (loadError) {
        setDetailsError(
          loadError instanceof Error
            ? loadError.message
            : "Unable to open submission."
        );
      } finally {
        setDetailsLoading(false);
      }
    }

    const pendingCount =
      regularSubmissions.filter((item) => item.status === "Pending Review").length +
      simulations.filter((sim) => simulationStatus(sim) === "Ready to review").length;

    const approvedCount =
      regularSubmissions.filter((item) => item.status === "Approved").length +
      simulations.filter((sim) => simulationStatus(sim) === "Approved").length;

    const returnedCount = regularSubmissions.filter(
      (item) => item.status === "Returned"
    ).length;

    const visibleSubmissions = regularSubmissions.filter(
      (item) => {
        if (
          filter !== "All" &&
          item.status !== filter
        ) {
          return false;
        }

        const searchableText = [
          formatStudent(item.student),
          item.patientCase?.title,
          item.patientCase?.patient_name,
          item.noteTitle,
          item.noteType,
          item.status,
        ]
          .filter(Boolean)
          .join(" ")
          .toLowerCase();

        return searchableText.includes(
          search.toLowerCase().trim()
        );
      }
    );

    const styles = {
      toolbar: {
        display: "flex",
        alignItems: "center",
        flexWrap: "wrap",
        gap: "12px",
        marginBottom: "24px",
      },

      input: {
        flex: "1 1 240px",
        minWidth: 0,
        padding: "12px 14px",
        border: "1px solid #dbe2ea",
        borderRadius: "10px",
        background: "#fff",
        color: "#334155",
        font: "inherit",
        fontSize: "14px",
      },

      select: {
        minWidth: "170px",
        padding: "12px 14px",
        border: "1px solid #dbe2ea",
        borderRadius: "10px",
        background: "#fff",
        color: "#334155",
        font: "inherit",
        fontSize: "14px",
      },

      list: {
        display: "grid",
        gap: "14px",
      },

      card: {
        padding: "20px",
        border: "1px solid #e2e8f0",
        borderRadius: "12px",
        background: "#fff",
      },

      cardHeader: {
        display: "flex",
        justifyContent: "space-between",
        alignItems: "flex-start",
        flexWrap: "wrap",
        gap: "16px",
      },

      cardFooter: {
        display: "flex",
        justifyContent: "space-between",
        alignItems: "center",
        flexWrap: "wrap",
        gap: "16px",
        marginTop: "18px",
        paddingTop: "14px",
        borderTop: "1px solid #e2e8f0",
      },

      metadata: {
        display: "flex",
        flexWrap: "wrap",
        gap: "16px",
        color: "#64748b",
        fontSize: "13px",
      },

      button: {
        padding: "9px 15px",
        border: "1px solid #cbd5e1",
        borderRadius: "9px",
        background: "#fff",
        color: "#334155",
        font: "inherit",
        fontSize: "13px",
        fontWeight: 600,
        cursor: "pointer",
      },

      status: {
        display: "inline-flex",
        alignItems: "center",
        padding: "6px 11px",
        borderRadius: "999px",
        fontSize: "12px",
        fontWeight: 650,
        whiteSpace: "nowrap",
      },
    };

    function statusStyle(status) {
      if (status === "Pending Review") {
        return {
          background: "#eef2ff",
          color: "#4338ca",
        };
      }

      if (status === "Approved") {
        return {
          background: "#dcfce7",
          color: "#166534",
        };
      }

      if (status === "Returned") {
        return {
          background: "#fef3c7",
          color: "#92400e",
        };
      }

      return {
        background: "#f1f5f9",
        color: "#475569",
      };
    }

    return (
      <div className="dashboard-page content-page instructor-workspace">
        <section className="page-heading">
          <div>
            <p className="section-label">
              Instructor workspace · documentation
            </p>

            <h1>Review &amp; Cosign</h1>

            <p>
              View submitted student documentation
              awaiting instructor review.
            </p>
          </div>
        </section>

        {/* Overview metrics */}
        <section className="instructor-overview-metrics">
          {[
            {
              label: "Pending Review",
              value: pendingCount,
              tone: "indigo",
              icon: "bell",
            },
            {
              label: "Approved",
              value: approvedCount,
              tone: "teal",
              icon: "chart",
            },
            {
              label: "Returned",
              value: returnedCount,
              tone: "amber",
              icon: "arrow",
            },
          ].map((metric) => (
            <article
              key={metric.label}
              className={`panel instructor-overview-metric instructor-overview-metric--${metric.tone}`}
            >
              <div className="patient-metric-heading"><span>{metric.label}</span><Icon name={metric.icon} size={17} /></div>

              <strong>
                {loading || error ? "—" : metric.value}
              </strong>

              <small>Student documentation</small>
            </article>
          ))}
        </section>

        <div className="class-workspace-tabs__bar instructor-insights-tabs" role="tablist" style={{ marginBottom: "16px" }}>
          <button
            aria-selected={tab === "simulations"}
            className={tab === "simulations" ? "class-workspace-tab class-workspace-tab--active" : "class-workspace-tab"}
            onClick={() => setTab("simulations")}
            role="tab"
            type="button"
          >
            Simulations <span>{simulations.length}</span>
          </button>
          <button
            aria-selected={tab === "regular"}
            className={tab === "regular" ? "class-workspace-tab class-workspace-tab--active" : "class-workspace-tab"}
            onClick={() => setTab("regular")}
            role="tab"
            type="button"
          >
            Regular cases <span>{regularSubmissions.length}</span>
          </button>
        </div>

        {tab === "simulations" && (
          <section className="panel review-queue-panel">
            <div className="panel__header" style={{ marginBottom: "24px" }}>
              <div>
                <p className="section-label">Simulation queue</p>
                <h2>Team simulations</h2>
                <p style={{ marginTop: "6px", color: "#64748b", fontSize: "14px" }}>
                  Open a simulation to see everything each role entered, then mark it reviewed or approved.
                </p>
              </div>
              <select
                value={simFilter}
                onChange={(event) => setSimFilter(event.target.value)}
                aria-label="Filter simulations"
                style={styles.select}
              >
                {["All", "Ready to review", "In progress", "Reviewed", "Approved"].map((option) => (
                  <option key={option} value={option}>{option}</option>
                ))}
              </select>
            </div>

            {simError && <p className="directory-error">{simError}</p>}
            {simLoading && <p className="directory-loading">Loading simulations…</p>}
            {!simLoading && !simError && visibleSimulations.length === 0 && (
              <p className="directory-loading">No simulations match your current filter.</p>
            )}

            {!simLoading && visibleSimulations.length > 0 && (
              <div className="table-wrap admin-scroll-table">
                <table>
                  <thead>
                    <tr>
                      <th>Simulation</th>
                      <th>Class</th>
                      <th>Steps</th>
                      <th>Status</th>
                      <th>Grade</th>
                      <th aria-label="Open" />
                    </tr>
                  </thead>
                  <tbody>
                    {visibleSimulations.map((sim) => {
                      const label = simulationStatus(sim);
                      return (
                        <tr key={sim.encounterId}>
                          <td>
                            <strong>{sim.title}</strong>
                            <small>Patient: {sim.patientName}</small>
                          </td>
                          <td>{sim.classroomName || "—"}</td>
                          <td>{sim.stepsDone} / {sim.stepsTotal}</td>
                          <td>
                            <span style={{ ...styles.status, ...simulationStatusStyle(label) }}>
                              {label}
                            </span>
                          </td>
                          <td>
                            {sim.isGraded
                              ? `${sim.review?.points ?? "—"} / ${sim.maxPoints}`
                              : "Not graded"}
                          </td>
                          <td>
                            <button
                              type="button"
                              style={styles.button}
                              onClick={() => setSelectedEncounterId(sim.encounterId)}
                            >
                              {sim.review ? "View review" : "Review"}
                            </button>
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            )}
          </section>
        )}

        {/* Submission queue */}
        {tab === "regular" && (
        <section className="panel review-queue-panel">
          <div
            className="panel__header"
            style={{
              display: "flex",
              justifyContent: "space-between",
              alignItems: "flex-start",
              flexWrap: "wrap",
              gap: "16px",
              marginBottom: "24px",
            }}
          >
            <div>
              <p className="section-label">
                Documentation queue
              </p>

              <h2>Student Submissions</h2>

              <p
                style={{
                  marginTop: "6px",
                  color: "#64748b",
                  fontSize: "14px",
                }}
              >
                Review submitted student notes,
                including SOAP, SBAR, and MTM documentation.
              </p>
            </div>

            <button
              type="button"
              style={styles.button}
              onClick={loadSubmissions}
              disabled={loading}
            >
              Refresh
            </button>
          </div>

          {/* Search and filters */}
          <div style={styles.toolbar}>
            <input
              type="search"
              value={search}
              onChange={(event) =>
                setSearch(event.target.value)
              }
              placeholder="Search student, patient, or note..."
              aria-label="Search submissions"
              style={styles.input}
            />

            <select
              value={filter}
              onChange={(event) =>
                setFilter(event.target.value)
              }
              aria-label="Filter by status"
              style={styles.select}
            >
              {STATUS_OPTIONS.map((status) => (
                <option
                  key={status}
                  value={status}
                >
                  {status}
                </option>
              ))}
            </select>
          </div>

          {error && (
            <p className="directory-error">
              {error}
            </p>
          )}

          {loading && (
            <p className="directory-loading">
              Loading student submissions…
            </p>
          )}

          {!loading &&
            !error &&
            visibleSubmissions.length === 0 && (
              <p className="directory-loading">
                No submissions match your current filters.
              </p>
            )}

          {!loading &&
            !error &&
            visibleSubmissions.length > 0 && (
              <div style={styles.list}>
                {visibleSubmissions.map(
                  (submission) => (
                    <article
                      key={submission.id}
                      style={styles.card}
                    >
                      <div style={styles.cardHeader}>
                        <div>
                          <h3
                            style={{
                              margin: "0 0 6px",
                              fontSize: "17px",
                              fontWeight: 650,
                              color: "#0f172a",
                            }}
                          >
                            {formatStudent(
                              submission.student
                            )}
                          </h3>

                          <p
                            style={{
                              margin: "0 0 5px",
                              color: "#334155",
                            }}
                          >
                            {submission.patientCase?.title ||
                              "Untitled case"}
                          </p>

                          <small
                            style={{
                              color: "#64748b",
                            }}
                          >
                            Patient:{" "}
                            {submission.patientCase
                              ?.patient_name ||
                              "Unknown patient"}
                          </small>
                        </div>

                        <span
                          style={{
                            ...styles.status,
                            ...statusStyle(
                              submission.status
                            ),
                          }}
                        >
                          {submission.status}
                        </span>
                      </div>

                      <div style={styles.cardFooter}>
                        <div style={styles.metadata}>
                          <span>
                            {getTemplateName({
                              note_type:
                                submission.noteType,
                            })}
                          </span>

                          <span>
                            {formatDate(
                              submission.updatedAt
                            )}
                          </span>
                        </div>

                        <button
                          type="button"
                          style={styles.button}
                          onClick={() =>
                            openSubmission(
                              submission.assignmentId
                            )
                          }
                        >
                          {selectedAssignmentId ===
                            submission.assignmentId
                            ? "Close Details"
                            : "View Submission"}
                        </button>
                      </div>
                    </article>
                  )
                )}
              </div>
            )}
        </section>
        )}

        {/* Submission details popup */}
        <dialog
          ref={dialogRef}
          className="assign-modal"
          onClose={closeSubmission}
          onClick={(event) => {
            // clicking the dark backdrop closes the popup
            if (event.target === event.currentTarget) closeSubmission();
          }}
          style={{
            width: "min(960px, 94vw)",
            overflow: "visible",
            outline: "none",
          }}
        >
          <button
            type="button"
            aria-label="Close"
            onClick={closeSubmission}
            style={{
              position: "absolute",
              top: "-10px",
              right: "-10px",
              zIndex: 1,
              display: "flex",
              alignItems: "center",
              justifyContent: "center",
              width: "26px",
              height: "26px",
              padding: 0,
              border: "1px solid #e2e8f0",
              borderRadius: "999px",
              background: "#ffffff",
              color: "#64748b",
              cursor: "pointer",
            }}
          >
            <svg width="10" height="10" viewBox="0 0 10 10" aria-hidden="true">
              <path
                d="M1 1l8 8M9 1L1 9"
                stroke="currentColor"
                strokeWidth="1.6"
                strokeLinecap="round"
                fill="none"
              />
            </svg>
          </button>
          {selectedAssignmentId !== null && (
            <div
              style={{
                margin: "14px 0",
                padding: "14px 32px",
                maxHeight: "calc(90vh - 28px)",
                overflowY: "auto",
                borderRadius: "inherit",
              }}>
              <header style={{ marginBottom: "16px" }}>
                <p className="section-label">Student documentation</p>
                <h2>Submission Details</h2>
              </header>

              {detailsLoading && (
                <p className="directory-loading">Loading documentation…</p>
              )}

              {detailsError && <p className="directory-error">{detailsError}</p>}

              {!detailsLoading && details && (
                <>
                  <div className="scope-rule">
                    <strong>Student</strong>
                    <span>{formatStudent(details.student)}</span>
                  </div>

                  <div className="scope-rule">
                    <strong>Patient</strong>
                    <span>{details.patientCase?.patient_name || "Unknown patient"}</span>
                  </div>

                  <div className="scope-rule">
                    <strong>Case</strong>
                    <span>{details.patientCase?.title || "Untitled case"}</span>
                  </div>

                  <div className="scope-rule">
                    <strong>Status</strong>
                    <span>{details.note?.status || "Unknown"}</span>
                  </div>

                  <NoteDetails note={details.note} />

                  <NoteAttachments
                    attachedVitals={submissionAttachments.attachedVitals}
                    attachedLabOrders={submissionAttachments.attachedLabOrders}
                  />

                  <div style={{ marginTop: "28px" }}>
                    <ReviewDecisionPanel
                      assignmentId={details.assignmentId}
                      status={details.note?.status}
                      criteria={details.rubric || []}
                      onReviewed={refreshAfterReview}
                    />
                  </div>
                </>
              )}
              <div style={{ marginTop: "16px", textAlign: "right" }}>
                <button type="button" style={styles.button} onClick={closeSubmission}>
                  Close
                </button>
              </div>
            </div>
          )}
        </dialog>
        <SimulationReviewDialog
          encounterId={selectedEncounterId}
          onClose={() => setSelectedEncounterId(null)}
          onSaved={loadSimulations}
        />
      </div>
    );
  }


  export default InstructorReviewPage;
