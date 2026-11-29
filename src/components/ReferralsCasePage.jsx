import { useEffect, useState } from "react";

function display(value) {
  return value == null || value === "" ? "Not recorded" : String(value);
}

function formatDate(value) {
  if (!value) return "Not recorded";
  const date = new Date(value);
  return Number.isNaN(date.getTime())
    ? String(value)
    : date.toLocaleDateString();
}

function ReferralTable({ rows }) {
  if (!Array.isArray(rows) || rows.length === 0) {
    return <p className="case-help-text">No referrals recorded.</p>;
  }

  return (
    <div className="table-wrap">
      <table>
        <thead>
          <tr>
            <th scope="col">Specialty</th>
            <th scope="col">Reason</th>
            <th scope="col">Status</th>
            <th scope="col">Date</th>
          </tr>
        </thead>
        <tbody>
          {rows.map((item, index) => (
            <tr key={item.id ?? index}>
              <td>{display(item.specialty)}</td>
              <td>{display(item.reason)}</td>
              <td>{display(item.status)}</td>
              <td>{formatDate(item.created_at ?? item.date)}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

export default function ReferralsCasePage({
  referrals = [],
  isSimulation = false,
  canEdit = false,
  referralField = { value: null, fromCase: false },
  onSaveReferral,
}) {
  const initialRef =
    referralField?.value && typeof referralField.value === "object"
      ? referralField.value
      : {};

  const [specialty, setSpecialty] = useState(initialRef.specialty || "");
  const [reason, setReason] = useState(initialRef.reason || "");
  const [notes, setNotes] = useState(initialRef.notes || "");
  const [saving, setSaving] = useState(false);
  const [localError, setLocalError] = useState("");

  useEffect(() => {
    const next =
      referralField?.value && typeof referralField.value === "object"
        ? referralField.value
        : {};
    setSpecialty(next.specialty || "");
    setReason(next.reason || "");
    setNotes(next.notes || "");
  }, [referralField?.value]);

  const rows = isSimulation
    ? [
        ...(specialty.trim() || reason.trim()
          ? [
              {
                id: "nurse-referral-entry",
                specialty: specialty.trim() || "Not recorded",
                reason: reason.trim() || "Not recorded",
                status: canEdit ? "Nurse Draft" : "Recorded",
                created_at: new Date().toISOString(),
              },
            ]
          : []),
        ...referrals,
      ]
    : referrals;

  async function handleSubmit(event) {
    event.preventDefault();
    if (!isSimulation || !canEdit || typeof onSaveReferral !== "function") {
      return;
    }

    try {
      setSaving(true);
      setLocalError("");
      await onSaveReferral(
        {
          referral: {
            specialty: specialty.trim(),
            reason: reason.trim(),
            notes: notes.trim(),
          },
        },
        "Nurse referral saved.",
      );
    } catch (err) {
      setLocalError(err.message || "Unable to save referral.");
    } finally {
      setSaving(false);
    }
  }

  return (
    <section className="panel data-panel case-section" style={{ minWidth: 0 }}>
      <div className="case-section-heading">
        <h2>Referrals</h2>
        {isSimulation && referralField?.fromCase && (
          <span className="status-badge">from case file</span>
        )}
      </div>

      <ReferralTable rows={rows} />

      {isSimulation && (
        <form
          onSubmit={handleSubmit}
          style={{
            marginTop: 16,
            paddingTop: 16,
            borderTop: "1px solid #edf0f5",
            display: "grid",
            gap: 12,
          }}
        >
          <div className="case-section-heading">
            <h3 style={{ margin: 0, fontSize: 16 }}>Nurse Referral</h3>
            {!canEdit && (
              <span className="case-help-text">
                Read-only (outside active edit window)
              </span>
            )}
          </div>

          {localError && (
            <p role="alert" style={{ color: "#d9534f", margin: 0, fontSize: 13 }}>
              {localError}
            </p>
          )}

          <div
            style={{
              display: "grid",
              gridTemplateColumns: "repeat(auto-fit, minmax(200px, 1fr))",
              gap: 12,
            }}
          >
            <label style={{ display: "grid", gap: 4, fontSize: 12, fontWeight: 600 }}>
              Specialty
              <input
                type="text"
                value={specialty}
                disabled={!canEdit || saving}
                onChange={(e) => setSpecialty(e.target.value)}
                placeholder="e.g., Cardiology, Pharmacy"
                style={{ padding: 8, borderRadius: 6, border: "1px solid #ccc" }}
              />
            </label>

            <label style={{ display: "grid", gap: 4, fontSize: 12, fontWeight: 600 }}>
              Reason
              <input
                type="text"
                value={reason}
                disabled={!canEdit || saving}
                onChange={(e) => setReason(e.target.value)}
                placeholder="Reason for referral"
                style={{ padding: 8, borderRadius: 6, border: "1px solid #ccc" }}
              />
            </label>
          </div>

          <label style={{ display: "grid", gap: 4, fontSize: 12, fontWeight: 600 }}>
            Referral Notes
            <textarea
              rows={2}
              value={notes}
              disabled={!canEdit || saving}
              onChange={(e) => setNotes(e.target.value)}
              placeholder="Clinical context or handoff notes"
              style={{ padding: 8, borderRadius: 6, border: "1px solid #ccc" }}
            />
          </label>

          {canEdit && (
            <div style={{ display: "flex", justifyContent: "flex-end" }}>
              <button
                type="submit"
                className="primary-button"
                disabled={saving}
              >
                {saving ? "Saving..." : "Save Referral"}
              </button>
            </div>
          )}
        </form>
      )}
    </section>
  );
}