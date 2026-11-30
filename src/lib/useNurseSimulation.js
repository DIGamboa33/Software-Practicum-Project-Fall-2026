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
    current,
    loading,
    error,
    canEdit,
    sharedData,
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
  const referralField = valueFor("nurse", "referral", null);

  const [chiefComplaintInput, setChiefComplaintInput] = useState("");
  const [symptomsInput, setSymptomsInput] = useState("");
  const [allergiesInput, setAllergiesInput] = useState("");
  const [medicalHistoryInput, setMedicalHistoryInput] = useState("");
  const [savingIntake, setSavingIntake] = useState(false);
  const [savingAllergiesHistory, setSavingAllergiesHistory] = useState(false);
  const [completingStep, setCompletingStep] = useState(false);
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

  const completeNurseStep = useCallback(async () => {
    if (!canEditNurse) return null;
    try {
      setCompletingStep(true);
      setErrorMessage("");
      setStatusMessage("");
      const result = await complete();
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
    valueFor,
    loading,
    error,
    save,
    complete,
    saveNurseSection,
    chiefComplaintField,
    symptomsField,
    allergiesField,
    medicalHistoryField,
    medReconField,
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
    completingStep,
    completeNurseStep,
    statusMessage,
    errorMessage,
  };
}
