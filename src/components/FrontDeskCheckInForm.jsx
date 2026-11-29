
import { useRef, useState } from "react";

const FIELD_GROUPS = [
  {
    title: "Patient Demographics",
    fields: [
      { key: "patient_age", label: "Age", type: "number" },
      { key: "patient_sex", label: "Sex" },
      { key: "date_of_birth", label: "Date of Birth", type: "date" },
    ],
  },
  {
    title: "Contact Information",
    fields: [
      { key: "phone", label: "Phone Number", type: "tel" },
      { key: "address", label: "Address" },
    ],
  },
  {
    title: "Insurance Information",
    fields: [
      { key: "insurance_provider", label: "Insurance Provider" },
      { key: "insurance_member_id", label: "Member ID" },
      { key: "insurance_group_number", label: "Group Number" },
    ],
  },
  {
    title: "Care Team",
    fields: [
      { key: "care_team", label: "Assigned Care Team" },
    ],
  },
];

const inputStyle = {
  width: "100%",
  boxSizing: "border-box",
  padding: "10px 12px",
  border: "1px solid #dce3eb",
  borderRadius: 8,
  font: "inherit",
};

const gridStyle = {
  display: "grid",
  gridTemplateColumns: "repeat(auto-fit, minmax(200px, 1fr))",
  gap: 16,
};

function fieldText(value) {
  return typeof value === "string" || typeof value === "number"
    ? String(value)
    : "";
}

export default function FrontDeskCheckInForm({
  patient,
  simulation,
  encounterStatus,
}) {
  const { canEdit, sharedData, save, complete } = simulation;

  const confirmationRef = useRef(null);
  const formRef = useRef(null);

  const [form, setForm] = useState(() => {
    const saved = sharedData?.front_desk ?? {};

    return Object.fromEntries(
      [
        ...FIELD_GROUPS.flatMap((group) =>
          group.fields.map((field) => field.key)
        ),
        "reason_for_visit",
      ].map((key) => [key, fieldText(saved[key])])
    );
  });

  const [saving, setSaving] = useState(false);
  const [completing, setCompleting] = useState(false);
  const [error, setError] = useState("");
  const [message, setMessage] = useState("");

  const caseValues = {
    patient_age: patient.patient_age,
    patient_sex: patient.patient_sex,
    date_of_birth: patient.date_of_birth ?? patient.dob,
    phone: patient.phone ?? patient.phone_number,
    address: patient.address,
    care_team: patient.care_team ?? patient.careTeam,
    reason_for_visit: patient.chief_complaint,
  };

  function updateField(field, value) {
    setForm((previous) => ({
      ...previous,
      [field]: value,
    }));

    setMessage("");
    setError("");
  }

  function buildPayload() {
    const payload = Object.fromEntries(
      Object.entries(form).map(([key, value]) => [
        key,
        value.trim(),
      ])
    );

    payload.patient_age =
      payload.patient_age === ""
        ? null
        : Number(payload.patient_age);

    return payload;
  }

  async function handleSave(event) {
    event.preventDefault();

    if (!canEdit || saving || completing) return;

    setSaving(true);
    setError("");
    setMessage("");

    try {
      await save(buildPayload());

      setMessage(
        "Front Desk information saved successfully."
      );
    } catch (err) {
      setError(
        err.message || "Unable to save check-in information."
      );
    } finally {
      setSaving(false);
    }
  }


  function requestCompletion() {
    if (!canEdit || saving || completing) return;

    setError("");
    setMessage("");

    if (!form.reason_for_visit.trim()) {
      setError("Please enter the patient's reason for visit.");
      return;
    }

    if (encounterStatus !== "Checked in") {
      setError("Please check in the patient before completing this step.");
      return;
    }

    if (!formRef.current?.reportValidity()) return;

    confirmationRef.current?.showModal();
  }

  async function handleComplete() {
    if (!canEdit || saving || completing) return;

    confirmationRef.current?.close();

    setCompleting(true);
    setError("");
    setMessage("");

    try {
      await save(buildPayload());

      await complete();

      setMessage(
        "Front Desk step completed. Patient transferred to Nursing."
      );
    } catch (err) {
      setError(
        err.message || "Unable to complete the Front Desk step."
      );
    } finally {
      setCompleting(false);
    }
  }


  return (
    <section
      className="panel data-panel"
      style={{
        padding: 24,
        marginBottom: 20,
        borderTop: "4px solid #78e3d1",
      }}
    >
      <h2 style={{ margin: "0 0 8px" }}>
        Front Desk Check-In
      </h2>

      <p className="case-help-text">
        Record the patient's information before transferring
        the encounter to Nursing.
      </p>

      {!canEdit && (
        <p role="status" className="status-badge">
          This simulation step is read-only.
        </p>
      )}

      <form ref={formRef} onSubmit={handleSave}>
        <fieldset
          disabled={!canEdit || saving || completing}
          style={{
            border: 0,
            padding: 0,
            margin: 0,
            minWidth: 0,
          }}
        >
          {FIELD_GROUPS.map((group) => (
            <div key={group.title} style={{ marginBottom: 24 }}>
              <h3
                className="clinical-subheading"
                style={{ marginBottom: 12 }}
              >
                {group.title}
              </h3>

              <div style={gridStyle}>
                {group.fields.map((field) => (
                  <label
                    key={field.key}
                    style={{
                      display: "flex",
                      flexDirection: "column",
                      gap: 6,
                    }}
                  >
                    <strong style={{ fontSize: 13 }}>
                      {field.label}
                    </strong>

                    <input
                      type={field.type ?? "text"}
                      value={form[field.key]}
                      min={field.type === "number" ? 0 : undefined}
                      step={field.type === "number" ? 1 : undefined}
                      onChange={(event) =>
                        updateField(field.key, event.target.value)
                      }
                      style={inputStyle}
                    />

                    {fieldText(caseValues[field.key]) && (
                      <small className="case-help-text">
                        Case file: {fieldText(caseValues[field.key])}
                      </small>
                    )}
                  </label>
                ))}
              </div>
            </div>
          ))}

          <div style={{ marginBottom: 20 }}>
            <label
              style={{
                display: "flex",
                flexDirection: "column",
                gap: 8,
              }}
            >
              <strong>Reason for Visit *</strong>

              <textarea
                rows={4}
                value={form.reason_for_visit}
                placeholder="Document the patient's reason for today's visit..."
                onChange={(event) =>
                  updateField("reason_for_visit", event.target.value)
                }
                style={{
                  ...inputStyle,
                  resize: "vertical",
                }}
              />

              {caseValues.reason_for_visit && (
                <small className="case-help-text">
                  Case file: {fieldText(caseValues.reason_for_visit)}
                </small>
              )}
            </label>

            <p className="case-help-text">
              Required before completing the Front Desk step.
            </p>
          </div>

          <div
            style={{
              display: "flex",
              justifyContent: "flex-end",
              gap: 12,
            }}
          >
            <button
              type="submit"
              className="secondary-button"
              disabled={!canEdit || saving || completing}
            >
              {saving ? "Saving..." : "Save Draft"}
            </button>

            <button
              type="button"
              className="primary-button"
              disabled={!canEdit || saving || completing}
              onClick={requestCompletion}
            >
              {completing
                ? "Completing..."
                : "Complete & Send to Nursing"}
            </button>
          </div>
        </fieldset>
      </form>


      <dialog
        ref={confirmationRef}
        aria-labelledby="front-desk-confirmation-title"
        style={{
          width: "min(480px, 90vw)",
          padding: 28,
          border: "1px solid #dce3eb",
          borderRadius: 16,
          color: "#202940",
          boxShadow: "0 20px 60px rgba(0,0,0,0.25)",
        }}
      >
        <h2
          id="front-desk-confirmation-title"
          style={{ margin: "0 0 12px" }}
        >
          Complete Front Desk Step?
        </h2>

        <p style={{ lineHeight: 1.6 }}>
          You are about to transfer this patient to Nursing.
          Please verify that all patient information is accurate
          before continuing.
        </p>

        <div
          style={{
            background: "#fff7e6",
            border: "1px solid #f2d6a2",
            borderRadius: 8,
            padding: 14,
            margin: "20px 0",
            color: "#854d0e",
            fontSize: 14,
          }}
        >
          Once completed, your Front Desk information will become
          read-only and you will no longer be able to make changes.
        </div>

        <div
          style={{
            display: "flex",
            justifyContent: "flex-end",
            flexWrap: "wrap",
            gap: 12,
          }}
        >
          <button
            type="button"
            className="secondary-button"
            autoFocus
            onClick={() => confirmationRef.current?.close()}
          >
            Cancel
          </button>

          <button
            type="button"
            className="primary-button"
            disabled={completing || saving || !canEdit}
            onClick={handleComplete}
          >
            Confirm & Transfer
          </button>
        </div>
      </dialog>


      {error && (
        <p role="alert" style={{ color: "#b91c1c" }}>
          {error}
        </p>
      )}

      {message && (
        <p role="status" style={{ color: "#15803d" }}>
          {message}
        </p>
      )}
    </section>
  );
}
