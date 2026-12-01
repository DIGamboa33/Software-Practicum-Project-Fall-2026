
export const trainingCases = [
  // ==================================================
  // TRAINING CASE 1 — HYPERTENSION FOLLOW-UP
  // ==================================================
  {
    id: "training-1",
    title: "Hypertension Follow-up",
    patient_name: "Maria Hernandez",
    patient_age: 62,
    patient_sex: "Female",
    date_of_birth: "1964-05-14",

    // Contact and insurance
    phone: "915-555-0101",
    email: "maria.hernandez@example.com",
    address: "101 Example Street, El Paso, TX",
    insurance_provider: "Demo Health Insurance",
    insurance_member_id: "TRAIN-001",
    insurance_group_number: "DEMO-100",

    // Chief complaint and history
    chief_complaint:
      "Elevated blood pressure, intermittent headaches, and dizziness.",

    history_of_present_illness:
      "Patient presents for a routine hypertension follow-up. " +
      "Reports elevated home blood pressure readings over the past two weeks, " +
      "with occasional headaches and dizziness. Reports missing several " +
      "medication doses during the past month. Denies chest pain, " +
      "shortness of breath, or recent loss of consciousness.",

    history:
      "Hypertension diagnosed in 2016. Type 2 diabetes diagnosed in 2019. " +
      "Hyperlipidemia diagnosed in 2021. No known history of stroke " +
      "or myocardial infarction.",

    medical_history:
      "Hypertension, type 2 diabetes mellitus, and hyperlipidemia.",

    surgical_history:
      "Cholecystectomy in 2012. No reported surgical complications.",

    family_history:
      "Mother had hypertension and type 2 diabetes. " +
      "Father had coronary artery disease.",

    social_history:
      "Retired office worker. Lives with spouse. Denies tobacco use. " +
      "Occasional alcohol consumption. Limited physical activity. " +
      "Reports frequent consumption of high-sodium foods.",

    // Diagnoses
    diagnoses: [
      "Essential hypertension (I10)",
      "Type 2 diabetes mellitus without complications (E11.9)",
      "Hyperlipidemia, unspecified (E78.5)",
    ],

    // Medications
    medications: [
      "Lisinopril 10 mg orally once daily",
      "Metformin 500 mg orally twice daily with meals",
      "Atorvastatin 20 mg orally once daily",
      "Acetaminophen 500 mg orally as needed for headache",
    ],

    medication_adherence:
      "Reports missing lisinopril approximately twice per week.",

    // Allergies
    allergies: [
      "Penicillin — rash and itching",
    ],

    medication_allergies: [
      "Penicillin — rash and itching",
    ],

    food_allergies: [],
    environmental_allergies: [],

    // Structured vital signs
    vitals: {
      systolic: 148,
      diastolic: 92,
      blood_pressure: "148/92 mmHg",
      heart_rate: 78,
      temperature: 98.2,
      respiratory_rate: 16,
      spo2: 98,
      weight_lbs: 182,
      blood_glucose_mg_dl: 142,
      recorded_at: "2026-11-30T09:00:00",
    },

    // Laboratory results
    results:
      "BP 148/92 mmHg; HbA1c 7.2%; fasting glucose 142 mg/dL; " +
      "LDL 118 mg/dL; HDL 46 mg/dL; triglycerides 165 mg/dL; " +
      "serum creatinine 0.9 mg/dL; potassium 4.3 mmol/L.",

    labs: [
      {
        id: "training-1-lab-1",
        test_name: "Hemoglobin A1c",
        result: "7.2%",
        status: "Completed",
        created_at: "2026-11-25T09:00:00",
      },
      {
        id: "training-1-lab-2",
        test_name: "Lipid Panel",
        result: "LDL 118, HDL 46, triglycerides 165 mg/dL",
        status: "Completed",
        created_at: "2026-11-25T09:00:00",
      },
      {
        id: "training-1-lab-3",
        test_name: "Basic Metabolic Panel",
        result: "Creatinine 0.9 mg/dL; potassium 4.3 mmol/L",
        status: "Completed",
        created_at: "2026-11-25T09:00:00",
      },
    ],

    // Additional assessment information
    functional_status:
      "Independent with activities of daily living. " +
      "Occasional dizziness when standing quickly.",

    patient_concerns:
      "Concerned about long-term cardiovascular complications " +
      "and difficulty remembering daily medications.",

    encounter_status: "Scheduled",
    starting_encounter_status: "Scheduled",
  },

  // ==================================================
  // TRAINING CASE 2 — DIABETES FOLLOW-UP
  // ==================================================
  {
    id: "training-2",
    title: "Diabetes Follow-up",
    patient_name: "Carlos Martinez",
    patient_age: 54,
    patient_sex: "Male",
    date_of_birth: "1972-03-22",

    // Contact and insurance
    phone: "915-555-0102",
    email: "carlos.martinez@example.com",
    address: "102 Example Street, El Paso, TX",
    insurance_provider: "Demo Health Insurance",
    insurance_member_id: "TRAIN-002",
    insurance_group_number: "DEMO-100",

    // Chief complaint and history
    chief_complaint:
      "Elevated blood glucose, fatigue, increased thirst, and frequent urination.",

    history_of_present_illness:
      "Patient presents for routine diabetes management. Reports fasting " +
      "blood glucose readings between 160 and 210 mg/dL during the past month. " +
      "Reports increased thirst, frequent urination, and fatigue. " +
      "Occasionally misses evening metformin doses due to work schedule. " +
      "Reports intermittent tingling in both feet. Denies vomiting, " +
      "abdominal pain, or recent hypoglycemic episodes.",

    history:
      "Type 2 diabetes diagnosed in 2018. Hypertension diagnosed in 2020. " +
      "History of obesity and hyperlipidemia.",

    medical_history:
      "Type 2 diabetes mellitus, hypertension, obesity, and hyperlipidemia.",

    surgical_history:
      "Appendectomy in 2005.",

    family_history:
      "Both parents had type 2 diabetes. Older brother has hypertension.",

    social_history:
      "Works as a delivery driver. Lives with spouse and two children. " +
      "Former smoker who quit in 2020. Reports irregular meal schedules, " +
      "frequent sugary beverages, and limited exercise.",

    // Diagnoses
    diagnoses: [
      "Type 2 diabetes mellitus with hyperglycemia (E11.65)",
      "Essential hypertension (I10)",
      "Hyperlipidemia, unspecified (E78.5)",
      "Obesity, unspecified (E66.9)",
    ],

    // Medications
    medications: [
      "Metformin 500 mg orally twice daily with meals",
      "Losartan 50 mg orally once daily",
      "Atorvastatin 20 mg orally once daily",
    ],

    medication_adherence:
      "Reports missing evening metformin doses two to three times per week.",

    // Allergies
    allergies: [],
    medication_allergies: [],
    food_allergies: [],
    environmental_allergies: [],

    // Structured vital signs
    vitals: {
      systolic: 136,
      diastolic: 84,
      blood_pressure: "136/84 mmHg",
      heart_rate: 82,
      temperature: 98.4,
      respiratory_rate: 18,
      spo2: 97,
      weight_lbs: 224,
      blood_glucose_mg_dl: 186,
      recorded_at: "2026-11-30T10:00:00",
    },

    // Laboratory results
    results:
      "HbA1c 8.1%; fasting glucose 186 mg/dL; LDL 126 mg/dL; " +
      "HDL 38 mg/dL; triglycerides 210 mg/dL; creatinine 1.0 mg/dL; " +
      "eGFR 88 mL/min/1.73 m²; urine albumin-to-creatinine ratio 22 mg/g.",

    labs: [
      {
        id: "training-2-lab-1",
        test_name: "Hemoglobin A1c",
        result: "8.1%",
        status: "Completed",
        created_at: "2026-11-26T09:00:00",
      },
      {
        id: "training-2-lab-2",
        test_name: "Comprehensive Metabolic Panel",
        result: "Glucose 186 mg/dL; creatinine 1.0 mg/dL; eGFR 88",
        status: "Completed",
        created_at: "2026-11-26T09:00:00",
      },
      {
        id: "training-2-lab-3",
        test_name: "Lipid Panel",
        result: "LDL 126, HDL 38, triglycerides 210 mg/dL",
        status: "Completed",
        created_at: "2026-11-26T09:00:00",
      },
      {
        id: "training-2-lab-4",
        test_name: "Urine Albumin-to-Creatinine Ratio",
        result: "22 mg/g",
        status: "Completed",
        created_at: "2026-11-26T09:00:00",
      },
    ],

    functional_status:
      "Independent with daily activities. Reports fatigue after long " +
      "work shifts and intermittent tingling in both feet.",

    patient_concerns:
      "Concerned about worsening diabetes, medication costs, " +
      "and the possibility of needing insulin in the future.",

    encounter_status: "Scheduled",
    starting_encounter_status: "Scheduled",
  },

  // ==================================================
  // TRAINING CASE 3 — MEDICATION RECONCILIATION
  // ==================================================
  {
    id: "training-3",
    title: "Medication Review and Reconciliation",
    patient_name: "Elena Garcia",
    patient_age: 45,
    patient_sex: "Female",
    date_of_birth: "1981-08-09",

    // Contact and insurance
    phone: "915-555-0103",
    email: "elena.garcia@example.com",
    address: "103 Example Street, El Paso, TX",
    insurance_provider: "Demo Health Insurance",
    insurance_member_id: "TRAIN-003",
    insurance_group_number: "DEMO-100",

    // Chief complaint and history
    chief_complaint:
      "Medication review due to muscle discomfort, fatigue, and confusion about prescriptions.",

    history_of_present_illness:
      "Patient presents for medication reconciliation following recent " +
      "visits with multiple healthcare providers. Reports mild muscle " +
      "discomfort over the past three weeks and uncertainty about which " +
      "medications should be taken daily. Uses over-the-counter ibuprofen " +
      "for chronic knee pain. Reports occasionally taking both omeprazole " +
      "and famotidine for reflux. Denies severe muscle weakness, " +
      "dark urine, or recent falls.",

    history:
      "Hyperlipidemia diagnosed in 2021. Gastroesophageal reflux disease " +
      "diagnosed in 2019. History of anxiety and chronic knee pain.",

    medical_history:
      "Hyperlipidemia, gastroesophageal reflux disease, anxiety, " +
      "and chronic bilateral knee pain.",

    surgical_history:
      "Cesarean section in 2010. Right knee arthroscopy in 2018.",

    family_history:
      "Mother has hyperlipidemia. Father has coronary artery disease.",

    social_history:
      "Works as a retail supervisor. Lives with family. Denies tobacco " +
      "and recreational drug use. Drinks alcohol occasionally. " +
      "Reports increased work-related stress and poor sleep.",

    // Diagnoses
    diagnoses: [
      "Hyperlipidemia, unspecified (E78.5)",
      "Gastroesophageal reflux disease (K21.9)",
      "Anxiety disorder, unspecified (F41.9)",
      "Pain in right knee (M25.561)",
      "Pain in left knee (M25.562)",
    ],

    // Medications
    medications: [
      "Atorvastatin 20 mg orally once daily",
      "Omeprazole 20 mg orally once daily",
      "Famotidine 20 mg orally as needed for reflux",
      "Sertraline 50 mg orally once daily",
      "Ibuprofen 400 mg orally as needed for knee pain",
      "Vitamin D3 1000 IU orally once daily",
      "St. John's wort supplement — dose unknown",
    ],

    medication_adherence:
      "Patient is uncertain about the purpose of several medications. " +
      "Reports starting St. John's wort independently two weeks ago. " +
      "Occasionally takes ibuprofen several times per day.",

    // Allergies
    allergies: [
      "Sulfonamide antibiotics — hives",
      "Latex — contact rash",
    ],

    medication_allergies: [
      "Sulfonamide antibiotics — hives",
    ],

    food_allergies: [],

    environmental_allergies: [
      "Latex — contact rash",
    ],

    // Structured vital signs
    vitals: {
      systolic: 124,
      diastolic: 78,
      blood_pressure: "124/78 mmHg",
      heart_rate: 76,
      temperature: 98.1,
      respiratory_rate: 16,
      spo2: 99,
      weight_lbs: 168,
      blood_glucose_mg_dl: 96,
      recorded_at: "2026-11-30T11:00:00",
    },

    // Laboratory results
    results:
      "LDL 145 mg/dL; HDL 52 mg/dL; triglycerides 156 mg/dL; " +
      "AST 28 U/L; ALT 32 U/L; creatine kinase 145 U/L; " +
      "serum creatinine 0.8 mg/dL; fasting glucose 96 mg/dL.",

    labs: [
      {
        id: "training-3-lab-1",
        test_name: "Lipid Panel",
        result: "LDL 145, HDL 52, triglycerides 156 mg/dL",
        status: "Completed",
        created_at: "2026-11-27T09:00:00",
      },
      {
        id: "training-3-lab-2",
        test_name: "Liver Function Panel",
        result: "AST 28 U/L; ALT 32 U/L",
        status: "Completed",
        created_at: "2026-11-27T09:00:00",
      },
      {
        id: "training-3-lab-3",
        test_name: "Creatine Kinase",
        result: "145 U/L",
        status: "Completed",
        created_at: "2026-11-27T09:00:00",
      },
      {
        id: "training-3-lab-4",
        test_name: "Basic Metabolic Panel",
        result: "Creatinine 0.8 mg/dL; glucose 96 mg/dL",
        status: "Completed",
        created_at: "2026-11-27T09:00:00",
      },
    ],

    functional_status:
      "Independent with daily activities. Reports knee pain after " +
      "prolonged standing and difficulty sleeping during stressful periods.",

    patient_concerns:
      "Concerned about medication interactions, muscle discomfort, " +
      "and taking unnecessary medications.",

    encounter_status: "Scheduled",
    starting_encounter_status: "Scheduled",
  },
];
