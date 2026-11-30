import { useCallback, useEffect, useState } from "react";
import { useEncounter } from "./useEncounter.js";

function formatInitialText(val) {
  if (val == null) return "";
  if (Array.isArray(val)) {
    return val
      .map((item) =>
        typeof item === "string"
          ? item
          : item?.name || item?.substance || item?.condition_name || "",
      )
      .filter(Boolean)
      .join(", ");
  }
  if (typeof val === "object") {
    return Object.values(val)
      .filter((v) => typeof v === "string" && v.trim())
      .join(", ");
  }
  return String(val);
}

export function useNurseSimulation({ assignmentId, patient }) {
  const {
    isSimulation,
    sharedData,
    current,
    canEdit,
    valueFor,
    save,
    complete,
  } = useEncounter(assignmentId);

  const stepKey = current?.stepKey ?? null;
  const isNurseStep = isSimulation && stepKey === "nurse_intake";
  const canEditNurse = isNurseStep && canEdit;

  const chiefComplaintField = valueFor(
    "nurse",
    "chief_complaint",
    patient?.chief_complaint ?? "",
  );
  const symptomsField = valueFor("nurse", "symptoms", "");
  const allergiesField = valueFor(
    "nurse",
    "allergies",
    patient?.allergies ?? null,
  );
  const medicalHistoryField = valueFor(
    "nurse",
    "medical_history",
    patient?.medical_history ?? patient?.history ?? null,
  );
  const medReconField = valueFor(
    "nurse",
    "medication_reconciliation",
    null,
  );
  const medicationsField = valueFor(
    "nurse",
    "medications",
    patient?.medications ?? [],
  );
  const referralField = valueFor("nurse", "referral", null);

  const [chiefComplaintInput, setChiefComplaintInput] = useState("");
  const [symptomsInput, setSymptomsInput] = useState("");
  const [allergiesInput, setAllergiesInput] = useState("");
  const [medicalHistoryInput, setMedicalHistoryInput] = useState("");
  const [savingIntake, setSavingIntake] = useState(false);
  const [savingAllergiesHistory, setSavingAllergiesHistory] = useState(false);
  const [savingDraft, setSavingDraft] = useState(false);
  const [completingStep, setCompletingStep] = useState(false);
  const [confirmCompleteOpen, setConfirmCompleteOpen] = useState(false);
  const [statusMessage, setStatusMessage] = useState("");
  const [errorMessage, setErrorMessage] = useState("");

  useEffect(() => {
    setChiefComplaintInput(
      typeof chiefComplaintField.value === "string"
        ? chiefComplaintField.value
        : "",
    );
    setSymptomsInput(
      typeof symptomsField.value === "string" ? symptomsField.value : "",
    );
  }, [chiefComplaintField.value, symptomsField.value]);

  useEffect(() => {
    setAllergiesInput(formatInitialText(allergiesField.value));
  }, [allergiesField.value]);

  useEffect(() => {
    setMedicalHistoryInput(formatInitialText(medicalHistoryField.value));
  }, [medicalHistoryField.value]);

  const nurseMedications = Array.isArray(medicationsField.value)
    ? medicationsField.value
    : Array.isArray(medReconField.value?.selectedDrugs) &&
        medReconField.value.selectedDrugs.length > 0
      ? medReconField.value.selectedDrugs
      : Array.isArray(patient?.medications)
        ? patient.medications
        : [];

  const saveNurseSection = useCallback(
    async (patch, successText = "Saved nurse simulation data.") => {
      if (!canEditNurse) return null;
      try {
        setErrorMessage("");
        setStatusMessage("");
        const result = await save(patch);
        setStatusMessage(successText);
        return result;
      } catch (err) {
        setErrorMessage(err.message || "Unable to save nurse simulation data.");
        throw err;
      }
    },
    [canEditNurse, save],
  );

  const saveNurseIntake = useCallback(
    async (event) => {
      event?.preventDefault?.();
      if (!canEditNurse) return null;
      try {
        setSavingIntake(true);
        return await saveNurseSection(
          {
            chief_complaint: chiefComplaintInput.trim(),
            symptoms: symptomsInput.trim(),
          },
          "Nurse chief complaint and symptoms saved.",
        );
      } catch {
        return null;
      } finally {
        setSavingIntake(false);
      }
    },
    [canEditNurse, chiefComplaintInput, symptomsInput, saveNurseSection],
  );

  const saveNurseAllergiesAndHistory = useCallback(
    async (event) => {
      event?.preventDefault?.();
      if (!canEditNurse) return null;
      try {
        setSavingAllergiesHistory(true);
        const parsedAllergies = allergiesInput
          .split(",")
          .map((item) => item.trim())
          .filter(Boolean);
        return await saveNurseSection(
          {
            allergies: parsedAllergies,
            medical_history: medicalHistoryInput.trim(),
          },
          "Nurse allergies and medical history saved.",
        );
      } catch {
        return null;
      } finally {
        setSavingAllergiesHistory(false);
      }
    },
    [canEditNurse, allergiesInput, medicalHistoryInput, saveNurseSection],
  );

  const saveNurseMedications = useCallback(
    async (nextMedications, reconciliationPatch = null) => {
      if (!canEditNurse) return null;
      const list = Array.isArray(nextMedications) ? nextMedications : [];
      return await saveNurseSection(
        {
          medications: list,
          ...(reconciliationPatch
            ? { medication_reconciliation: reconciliationPatch }
            : {}),
        },
        "Nurse medications saved to simulation.",
      );
    },
    [canEditNurse, saveNurseSection],
  );

  const saveNurseDraft = useCallback(async () => {
    if (!canEditNurse) return null;
    try {
      setSavingDraft(true);
      const parsedAllergies = allergiesInput
        .split(",")
        .map((item) => item.trim())
        .filter(Boolean);

      return await saveNurseSection(
        {
          chief_complaint: chiefComplaintInput.trim(),
          symptoms: symptomsInput.trim(),
          allergies: parsedAllergies,
          medical_history: medicalHistoryInput.trim(),
          ...(Array.isArray(medicationsField.value)
            ? { medications: medicationsField.value }
            : {}),
          ...(medReconField.value
            ? { medication_reconciliation: medReconField.value }
            : {}),
          ...(referralField.value ? { referral: referralField.value } : {}),
          draft_saved_at: new Date().toISOString(),
        },
        "Nurse draft saved.",
      );
    } catch {
      return null;
    } finally {
      setSavingDraft(false);
    }
  }, [
    canEditNurse,
    allergiesInput,
    chiefComplaintInput,
    symptomsInput,
    medicalHistoryInput,
    medicationsField.value,
    medReconField.value,
    referralField.value,
    saveNurseSection,
  ]);

  const completeNurseStep = useCallback(async () => {
    if (!canEditNurse) return null;
    try {
      setCompletingStep(true);
      setErrorMessage("");
      setStatusMessage("");
      const result = await complete();
      setConfirmCompleteOpen(false);
      setStatusMessage("Nurse step completed.");
      return result;
    } catch (err) {
      setErrorMessage(err.message || "Complete all step requirements first.");
      return null;
    } finally {
      setCompletingStep(false);
    }
  }, [canEditNurse, complete]);

  return {
    isSimulation,
    sharedData,
    stepKey,
    isNurseStep,
    canEdit,
    canEditNurse,
    complete,
    valueFor,
    save,
    saveNurseSection,
    chiefComplaintField,
    symptomsField,
    allergiesField,
    medicalHistoryField,
    medReconField,
    medicationsField,
    nurseMedications,
    referralField,
    chiefComplaintInput,
    setChiefComplaintInput,
    symptomsInput,
    setSymptomsInput,
    allergiesInput,
    setAllergiesInput,
    medicalHistoryInput,
    setMedicalHistoryInput,
    savingIntake,
    saveNurseIntake,
    savingAllergiesHistory,
    saveNurseAllergiesAndHistory,
    saveNurseMedications,
    savingDraft,
    saveNurseDraft,
    completingStep,
    completeNurseStep,
    confirmCompleteOpen,
    setConfirmCompleteOpen,
    statusMessage,
    errorMessage,
  };
}
