import { useCallback, useEffect, useState } from "react";
import { useEncounter } from "./useEncounter.js";

export function useNurseSimulation({ assignmentId, patient }) {
  const {
    isSimulation,
    canEdit,
    valueFor,
    save,
    complete,
  } = useEncounter(assignmentId);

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
  const medReconField = valueFor(
    "nurse",
    "medication_reconciliation",
    null,
  );
  const referralField = valueFor("nurse", "referral", null);

  const [chiefComplaintInput, setChiefComplaintInput] = useState("");
  const [symptomsInput, setSymptomsInput] = useState("");
  const [savingIntake, setSavingIntake] = useState(false);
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

  const saveNurseSection = useCallback(
    async (patch, successText = "Saved nurse simulation data.") => {
      if (!isSimulation || !canEdit) return null;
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
    [isSimulation, canEdit, save],
  );

  const saveNurseIntake = useCallback(
    async (event) => {
      event?.preventDefault?.();
      if (!isSimulation || !canEdit) return null;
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
    [isSimulation, canEdit, chiefComplaintInput, symptomsInput, saveNurseSection],
  );

  const completeNurseStep = useCallback(async () => {
    if (!isSimulation || !canEdit) return null;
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
  }, [isSimulation, canEdit, complete]);

  return {
    isSimulation,
    canEdit,
    valueFor,
    saveNurseSection,
    chiefComplaintField,
    symptomsField,
    allergiesField,
    medReconField,
    referralField,
    chiefComplaintInput,
    setChiefComplaintInput,
    symptomsInput,
    setSymptomsInput,
    savingIntake,
    saveNurseIntake,
    completingStep,
    completeNurseStep,
    statusMessage,
    errorMessage,
  };
}