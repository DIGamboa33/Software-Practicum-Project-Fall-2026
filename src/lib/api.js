export async function fetchRoles() {
  const response = await fetch("/api/roles");
  const payload = await response.json();

  if (!response.ok) {
    throw new Error(payload.message || "Unable to load roles from the API.");
  }

  return payload;
}

export async function registerUser(registrationData) {
  const response = await fetch("/api/auth/register", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(registrationData),
  });
  const isJson = response.headers.get("content-type")?.includes("application/json");
  const payload = isJson ? await response.json() : null;

  if (!response.ok) {
    throw new Error(payload?.message || "Unable to create your account. Check that the API server is running.");
  }

  return payload;
}

export async function completePasswordSetup(passwordSetup) {
  const response = await fetch("/api/auth/complete-password-setup", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(passwordSetup),
  });
  const payload = await response.json();
  if (!response.ok) throw new Error(payload.message || "Unable to set your password.");
  return payload;
}

export async function loginUser(credentials) {
  const response = await fetch("/api/auth/login", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(credentials),
  });
  const payload = await response.json();

  if (!response.ok) {
    throw new Error(payload.message || "Unable to sign in.");
  }

  return payload;
}

export async function fetchCurrentUser(accessToken) {
  const response = await fetch("/api/auth/me", {
    headers: { Authorization: `Bearer ${accessToken}` },
  });
  const payload = await response.json();

  if (!response.ok) {
    throw new Error(payload.message || "Unable to restore your session.");
  }

  return payload;
}

export async function fetchAdminUsers(query = "") {
  const accessToken = sessionStorage.getItem("careflow-access-token");
  const search = new URLSearchParams();
  if (query) search.set("query", query);

  const response = await fetch(`/api/admin/users?${search.toString()}`, {
    headers: { Authorization: `Bearer ${accessToken || ""}` },
  });
  const payload = await response.json();

  if (!response.ok) {
    throw new Error(payload.message || "Unable to load the user directory.");
  }

  return payload;
}

function getAdminHeaders() {
  const accessToken = sessionStorage.getItem("careflow-access-token");
  return {
    Authorization: `Bearer ${accessToken || ""}`,
    "Content-Type": "application/json",
  };
}

async function adminRequest(path, options = {}) {
  const response = await fetch(`/api/admin${path}`, {
    ...options,
    headers: { ...getAdminHeaders(), ...options.headers },
  });
  const payload = await response.json();
  if (!response.ok) throw new Error(payload.message || "Unable to complete this admin action.");
  return payload;
}

export function fetchAdminAccessOptions() {
  return adminRequest("/access-options");
}

export function inviteAdminUser(account) {
  return adminRequest("/users/invite", {
    method: "POST",
    body: JSON.stringify(account),
  });
}

export function updateAdminUserAccess(userId, access) {
  return adminRequest(`/users/${userId}/access`, {
    method: "PATCH",
    body: JSON.stringify(access),
  });
}

export function requestAdminPasswordReset(userId) {
  return adminRequest(`/users/${userId}/password-reset`, { method: "POST" });
}

export function updateAdminUserStatus(userId, isActive) {
  return adminRequest(`/users/${userId}/status`, {
    method: "PATCH",
    body: JSON.stringify({ isActive }),
  });
}

export function fetchAdminAuditLog() {
  return adminRequest("/audit-log");
}


// Global Audit Log with search and filters
export function fetchGlobalAuditLog(page = 1, filters = {}) {
  const params = new URLSearchParams();

  params.set("page", String(page));

  if (filters.pageSize) {
    params.set("pageSize", String(filters.pageSize));
  }

  if (filters.search) {
    params.set("search", filters.search);
  }

  if (filters.role && filters.role !== "all") {
    params.set("role", filters.role);
  }

  if (filters.action && filters.action !== "all") {
    params.set("action", filters.action);
  }

  return adminRequest(`/global-audit-log?${params.toString()}`);
}


//
// Record when an administrator exports audit records.
//
export function recordAuditLogExport(exportInfo) {
  return adminRequest("/global-audit-log/export-event", {
    method: "POST",
    body: JSON.stringify(exportInfo)
  });
}



export function fetchAdminAcademics() {
  return adminRequest("/academics");
}

export function createAdminClassroom(classroom) {
  return adminRequest("/academics/classrooms", {
    method: "POST",
    body: JSON.stringify(classroom),
  });
}

// Update accepted disciplines for an existing classroom.
export function updateAdminClassroomDisciplines(
  classroomId,
  additionalSubroleIds
) {
  return adminRequest(
    `/academics/classrooms/${classroomId}/allowed-disciplines`,
    {
      method: "PATCH",
      body: JSON.stringify({ additionalSubroleIds })
    }
  );
}

export function assignAdminClassroomInstructor(classroomId, instructorId) {
  return adminRequest(`/academics/classrooms/${classroomId}/instructors`, {
    method: "POST",
    body: JSON.stringify({ instructorId }),
  });
}


 // Remove an instructor from a classroom.
export function removeAdminClassroomInstructor(classroomId, instructorId) {
  return adminRequest(
    `/academics/classrooms/${classroomId}/instructors/${instructorId}`,
    {
      method: "DELETE",
    }
  );
}


export function bulkInviteStudents(students) {
  return adminRequest("/students/bulk-invite", {
    method: "POST",
    body: JSON.stringify({ students }),
  });
}

export function bulkCreatePatients(patients) {
  return adminRequest("/patients/bulk-create", {
    method: "POST",
    body: JSON.stringify({ patients }),
  });
}

async function instructorRequest(path, options = {}) {
  const response = await fetch(`/api/instructor${path}`, {
    ...options,
    headers: { ...getAdminHeaders(), ...options.headers },
  });
  const payload = await response.json();
  if (!response.ok) throw new Error(payload.message || "Unable to load instructor data.");
  return payload;
}

export function fetchInstructorDashboard() {
  return instructorRequest("/dashboard");
}

export function fetchInstructorClassrooms() {
  return instructorRequest("/classrooms");
}

export function fetchInstructorClassroom(classroomId) {
  return instructorRequest(`/classrooms/${classroomId}`);
}

export function fetchEligibleInstructorStudents() {
  return instructorRequest("/eligible-students");
}

// Register eligible students in an existing classroom.
export function enrollInstructorStudents(classroomId, studentIds) {
  return instructorRequest(
    `/classrooms/${classroomId}/enrollments`,
    {
      method: "POST",
      body: JSON.stringify({ studentIds })
    }
  );
}

export function createInstructorClassroomGroup(classroomId, group) {
  return instructorRequest(`/classrooms/${classroomId}/groups`, {
    method: "POST",
    body: JSON.stringify(group),
  });
}

export function addInstructorGroupMembers(classroomId, groupId, studentIds) {
  return instructorRequest(`/classrooms/${classroomId}/groups/${groupId}/members`, {
    method: "POST",
    body: JSON.stringify({ studentIds }),
  });
}

export function assignInstructorCase(classroomId, assignment) {
  return instructorRequest(`/classrooms/${classroomId}/assignments`, {
    method: "POST",
    body: JSON.stringify(assignment),
  });
}

export function updateInstructorDueDate(classroomId, caseId, body) {
  return instructorRequest(`/classrooms/${classroomId}/cases/${caseId}/due-date`, {
    method: "PATCH",
    body: JSON.stringify(body),
  });
}

export function fetchInstructorDrafts() {
  return instructorRequest("/drafts");
}

export function saveInstructorDraft(draft) {
  return instructorRequest("/drafts", { method: "POST", body: JSON.stringify(draft) });
}

export function deleteInstructorDraft(id) {
  return instructorRequest(`/drafts/${id}`, { method: "DELETE" });
}

export function fetchInstructorAssignments(classroomId) {
  return instructorRequest(`/classrooms/${classroomId}/assignments`);
}

export function fetchInstructorAnnouncements(classroomId) {
  return instructorRequest(`/classrooms/${classroomId}/announcements`);
}

export function createInstructorAnnouncement(classroomId, announcement) {
  return instructorRequest(`/classrooms/${classroomId}/announcements`, {
    method: "POST",
    body: JSON.stringify(announcement),
  });
}

export async function fetchAdminPatients() {
  //Get the login token from session storage
  const accessToken = sessionStorage.getItem("careflow-access-token");
  //Ask the Express API for the list of patients, 
  // passing the token in the Authorization header
  const response = await fetch("/api/admin/patients", {
    headers: { Authorization: `Bearer ${accessToken || ""}` },
  });
  const patients = await response.json();

  if (!response.ok) {
    throw new Error(patients.message || "Unable to load the patient directory.");
  }

  return patients;
}

export async function fetchAdminPatient(patientId) {
  const accessToken = sessionStorage.getItem("careflow-access-token");
  const response = await fetch(`/api/admin/patients/${encodeURIComponent(patientId)}`, {
    headers: { Authorization: `Bearer ${accessToken || ""}` },
  });
  const patient = await response.json();

  if (!response.ok) {
    throw new Error(patient.message || "Unable to load the patient record.");
  }

  return patient;
}
export async function fetchStudentCases() {
  const accessToken = sessionStorage.getItem(
    "careflow-access-token",
  );

  if (!accessToken) {
    throw new Error(
      "No active session. Please sign in again.",
    );
  }

  const response = await fetch(
    "/api/student/cases",
    {
      headers: {
        Authorization: `Bearer ${accessToken}`,
      },
    },
  );

  const payload = await response.json();

  if (!response.ok) {
    throw new Error(
      payload.message || "Unable to load cases.",
    );
  }

  return payload;
}

export async function saveStudentNote(note) {
  const accessToken = sessionStorage.getItem(
    "careflow-access-token",
  );

  if (!accessToken) {
    throw new Error(
      "No active session. Please sign in again.",
    );
  }

  const response = await fetch("/api/student/notes", {
    method: "POST",
    headers: {
      Authorization: `Bearer ${accessToken}`,
      "Content-Type": "application/json",
    },
    body: JSON.stringify(note),
  });

  const payload = await response.json();

  if (!response.ok) {
    throw new Error(
      payload.message || "Unable to save note.",
    );
  }

  return payload;
}

export async function updateStudentNote(noteId, updates) {
  const accessToken = sessionStorage.getItem(
    "careflow-access-token"
  );

  if (!accessToken) {
    throw new Error(
      "No active session. Please sign in again."
    );
  }

  if (!noteId) {
    throw new Error("Note ID is required.");
  }

  const response = await fetch(
    `/api/student/notes/${encodeURIComponent(noteId)}`,
    {
      method: "PATCH",
      headers: {
        Authorization: `Bearer ${accessToken}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify(updates),
    }
  );

  const payload = await response.json();

  if (!response.ok) {
    throw new Error(
      payload.message || "Unable to update note."
    );
  }

  return payload;
}

export async function fetchStudentClassroomInstructors(assignmentId) {
  const accessToken = sessionStorage.getItem("careflow-access-token");

  if (!accessToken) {
    throw new Error("No active session. Please sign in again.");
  }

  if (!assignmentId) {
    throw new Error("Assignment ID is required.");
  }

  const response = await fetch(
    `/api/student/assignments/${encodeURIComponent(assignmentId)}/instructors`,
    {
      method: "GET",
      headers: {
        Authorization: `Bearer ${accessToken}`,
      },
    }
  );

  const payload = await response.json();

  if (!response.ok) {
    throw new Error(
      payload.message || "Unable to load classroom instructors."
    );
  }

  return payload.instructors ?? [];
}

export async function submitStudentPharmacyNote(noteId) {
  const accessToken = sessionStorage.getItem("careflow-access-token");

  if (!accessToken) {
    throw new Error("No active session. Please sign in again.");
  }

  if (!noteId) {
    throw new Error("Note ID is required.");
  }

  const response = await fetch(
    `/api/student/notes/${encodeURIComponent(noteId)}/submit`,
    {
      method: "POST",
      headers: {
        Authorization: `Bearer ${accessToken}`,
      },
    }
  );

  const payload = await response.json();

  if (!response.ok) {
    throw new Error(
      payload.message || "Unable to submit Pharmacy note."
    );
  }

  return payload;
}

export async function deleteStudentPharmacyNote(noteId) {
  const accessToken = sessionStorage.getItem("careflow-access-token");

  if (!accessToken) {
    throw new Error("Please sign in again.");
  }

  if (!noteId) {
    throw new Error("Note ID is required.");
  }

  const response = await fetch(
    `/api/student/notes/${encodeURIComponent(noteId)}`,
    {
      method: "DELETE",
      headers: {
        Authorization: `Bearer ${accessToken}`,
      },
    }
  );

  const result = await response.json().catch(() => ({}));

  if (!response.ok) {
    throw new Error(result.message || "Unable to delete draft.");
  }

  return result;
}

export async function fetchStudentNote(assignmentId) {
  const accessToken = sessionStorage.getItem(
    "careflow-access-token",
  );

  if (!accessToken) {
    throw new Error(
      "No active session. Please sign in again.",
    );
  }

  const response = await fetch(
    `/api/student/notes/${assignmentId}`,
    {
      headers: {
        Authorization: `Bearer ${accessToken}`,
      },
    },
  );

  const payload = await response.json();

  if (!response.ok) {
    throw new Error(
      payload.message || "Unable to load note.",
    );
  }

  return payload;
}

// Fetch all Pharmacy notes for a student's assigned case.
export async function fetchStudentPharmacyNotes(assignmentId) {
  const accessToken = sessionStorage.getItem(
    "careflow-access-token"
  );

  if (!accessToken) {
    throw new Error("No active session. Please sign in again.");
  }

  if (!assignmentId) {
    throw new Error("Assignment ID is required.");
  }

  const response = await fetch(
    `/api/student/notes/${encodeURIComponent(assignmentId)}?scope=pharmacy`,
    {
      headers: {
        Authorization: `Bearer ${accessToken}`,
      },
    }
  );

  const payload = await response.json();

  if (!response.ok) {
    throw new Error(
      payload.message || "Unable to load Pharmacy notes."
    );
  }

  if (!Array.isArray(payload)) {
    throw new Error("Unexpected Pharmacy notes response.");
  }

  return payload;
}

// Fetch all Nursing notes for a student's assigned case.
export async function fetchStudentNursingNotes(assignmentId) {
  const accessToken = sessionStorage.getItem(
    "careflow-access-token"
  );

  if (!accessToken) {
    throw new Error("No active session. Please sign in again.");
  }

  if (!assignmentId) {
    throw new Error("Assignment ID is required.");
  }

  const response = await fetch(
    `/api/student/notes/${encodeURIComponent(assignmentId)}?scope=nursing`,
    {
      headers: {
        Authorization: `Bearer ${accessToken}`,
      },
    }
  );

  const payload = await response.json();

  if (!response.ok) {
    throw new Error(
      payload.message || "Unable to load Nursing notes."
    );
  }

  if (!Array.isArray(payload)) {
    throw new Error("Unexpected Nursing notes response.");
  }

  return payload;
}

export async function fetchStudentPsychologyNotes(assignmentId) {
  const accessToken = sessionStorage.getItem(
    "careflow-access-token"
  );

  if (!accessToken) {
    throw new Error("No active session. Please sign in again.");
  }

  if (!assignmentId) {
    throw new Error("Assignment ID is required.");
  }

  const response = await fetch(
    `/api/student/notes/${encodeURIComponent(assignmentId)}?scope=psychology`,
    {
      headers: {
        Authorization: `Bearer ${accessToken}`,
      },
    }
  );

  const payload = await response.json();

  if (!response.ok) {
    throw new Error(
      payload.message || "Unable to load Psychology notes."
    );
  }

  if (!Array.isArray(payload)) {
    throw new Error("Unexpected Psychology notes response.");
  }

  return payload;
}

export async function updateStudentCaseStatus(
  assignmentId,
  encounterStatus,
) {
  const accessToken = sessionStorage.getItem(
    "careflow-access-token",
  );

  if (!accessToken) {
    throw new Error(
      "No active session. Please sign in again.",
    );
  }

  const response = await fetch(
    `/api/student/cases/${assignmentId}/status`,
    {
      method: "PATCH",
      headers: {
        Authorization: `Bearer ${accessToken}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        encounterStatus,
      }),
    },
  );

  const payload = await response.json();

  if (!response.ok) {
    throw new Error(
      payload.message ||
      "Unable to update encounter status.",
    );
  }

  return payload;
}

export async function saveStudentOrders(
  assignmentId,
  orders,
) {
  const accessToken = sessionStorage.getItem(
    "careflow-access-token",
  );

  if (!accessToken) {
    throw new Error(
      "No active session. Please sign in again.",
    );
  }

  const response = await fetch("/api/student/orders", {
    method: "POST",
    headers: {
      Authorization: `Bearer ${accessToken}`,
      "Content-Type": "application/json",
    },
    body: JSON.stringify({
      assignmentId,
      orders,
    }),
  });

  const payload = await response.json();

  if (!response.ok) {
    throw new Error(
      payload.message || "Unable to save orders.",
    );
  }

  return payload;
}

export async function fetchStudentOrders(assignmentId) {
  const accessToken = sessionStorage.getItem(
    "careflow-access-token",
  );

  if (!accessToken) {
    throw new Error(
      "No active session. Please sign in again.",
    );
  }

  const response = await fetch(
    `/api/student/orders/${assignmentId}`,
    {
      headers: {
        Authorization: `Bearer ${accessToken}`,
      },
    },
  );

  const payload = await response.json();

  if (!response.ok) {
    throw new Error(
      payload.message || "Unable to load orders.",
    );
  }

  return payload;

}

export async function fetchStudentClasses() {
  const accessToken = sessionStorage.getItem("careflow-access-token");

  if (!accessToken) {
    throw new Error("No active session. Please sign in again.");
  }

  const response = await fetch("/api/student/classes", {
    headers: { Authorization: `Bearer ${accessToken}` },
  });
  const payload = await response.json();

  if (!response.ok) {
    throw new Error(payload.message || "Unable to load your classes.");
  }

  return payload;
}

export async function fetchStudentClass(classroomId) {
  const accessToken = sessionStorage.getItem("careflow-access-token");

  if (!accessToken) {
    throw new Error("No active session. Please sign in again.");
  }

  const response = await fetch(
    `/api/student/classes/${encodeURIComponent(classroomId)}`,
    { headers: { Authorization: `Bearer ${accessToken}` } },
  );
  const payload = await response.json();

  if (!response.ok) {
    throw new Error(payload.message || "Unable to load this class.");
  }

  return payload;
}

export function fetchAdminActivity() {
  return adminRequest("/activity");
}


export async function fetchPatientDashboard() {
  const accessToken = sessionStorage.getItem("careflow-access-token");

  if (!accessToken) {
    throw new Error("No active session. Please sign in again.");
  }

  const response = await fetch("/api/patient/dashboard", {
    headers: { Authorization: `Bearer ${accessToken}` },
  });

  const payload = await response.json();



  if (!response.ok) {
    throw new Error(payload.message || "Unable to load your patient health dashboard");

  }
  return payload;

}

export async function fetchPatientCareTeam() {
  const accessToken = sessionStorage.getItem("careflow-access-token");
  if (!accessToken) throw new Error("No active session. Please sign in again.");

  const response = await fetch("/api/patient/care-team", {
    headers: { Authorization: `Bearer ${accessToken}` },
  });
  const payload = await response.json();

  if (!response.ok) {
    throw new Error(payload.message || "Unable to load your care team.");
  }

  return payload;
}

export async function fetchPatientAppointments() {
  const accessToken = sessionStorage.getItem("careflow-access-token");
  const response = await fetch("/api/patient/appointments", {
    headers: { Authorization: `Bearer ${accessToken}` },
  });
  const payload = await response.json();
  if (!response.ok) throw new Error(payload.message || "Unable to load appointments.");
  return payload;
}

export async function schedulePatientAppointment(appointmentData) {
  const accessToken = sessionStorage.getItem("careflow-access-token");
  const response = await fetch("/api/patient/appointments", {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      Authorization: `Bearer ${accessToken}`,
    },
    body: JSON.stringify(appointmentData),
  });
  const payload = await response.json();
  if (!response.ok) throw new Error(payload.message || "Unable to schedule appointment.");
  return payload;
}

export async function updateReferralAppointment(referralId, appointmentId) {
  const accessToken = sessionStorage.getItem("careflow-access-token");
  const response = await fetch(`/api/patient/referrals/${referralId}/schedule`, {
    method: "PATCH",
    headers: {
      "Content-Type": "application/json",
      Authorization: `Bearer ${accessToken}`,
    },
    body: JSON.stringify({ appointmentId }),
  });
  const payload = await response.json();
  if (!response.ok) throw new Error(payload.message || "Unable to update referral status.");
  return payload;
}

export async function fetchPatientVitals() {
  const accessToken = sessionStorage.getItem("careflow-access-token");
  const response = await fetch("/api/patient/vitals", {
    headers: { Authorization: `Bearer ${accessToken}` },
  });
  const payload = await response.json();
  if (!response.ok) throw new Error(payload.message || "Unable to load vitals.");
  return payload;
}

export function fetchInstructorPatients() {
  return instructorRequest("/patients");
}

export function fetchInstructorPatientDetails(patientId) {
  return instructorRequest(
    `/patients/${encodeURIComponent(patientId)}`
  );
}

async function authenticatedRequest(path, options = {}) {
  const accessToken = sessionStorage.getItem("careflow-access-token");

  if (!accessToken) {
    throw new Error("No active session. Please sign in again.");
  }

  const response = await fetch(path, {
    ...options,
    headers: {
      Authorization: `Bearer ${accessToken}`,
      ...options.headers,
    },
  });
  const payload = await response.json();

  if (!response.ok) {
    throw new Error(payload.message || "Unable to complete this request.");
  }

  return payload;
}

export function fetchFrontDeskDashboard() {
  return authenticatedRequest("/api/front-desk/dashboard");
}

export function updateFrontDeskAppointmentStatus(appointmentId, status) {
  return authenticatedRequest(`/api/front-desk/appointments/${encodeURIComponent(appointmentId)}/status`, {
    method: "PATCH",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ status }),
  });
}

export function createFrontDeskAppointment(appointment) {
  return authenticatedRequest("/api/front-desk/appointments", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(appointment),
  });
}

export function confirmFrontDeskIntake(intake) {
  return authenticatedRequest("/api/front-desk/intakes/confirm", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(intake),
  });
}

export function fetchFrontDeskPatientReferrals(patientId) {
  return authenticatedRequest(
    `/api/front-desk/patients/${encodeURIComponent(patientId)}/referrals`,
  );
}

export function updateFrontDeskReferralAppointment(referralId, appointmentId) {
  return authenticatedRequest(`/api/front-desk/referrals/${encodeURIComponent(referralId)}/schedule`, {
    method: "PATCH",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ appointment_id: appointmentId }),
  });
}

export function fetchBillingDashboard() {
  return authenticatedRequest("/api/billing/dashboard");
}

export function updateClaimStatus(claimId, status) {
  return authenticatedRequest(`/api/billing/claims/${encodeURIComponent(claimId)}/status`, {
    method: "PATCH",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ status }),
  });
}

export function updateClaimCodes(claimId, cptCode, icd10Code) {
  return authenticatedRequest(`/api/billing/claims/${encodeURIComponent(claimId)}/codes`, {
    method: "PATCH",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ cpt_code: cptCode, icd10_code: icd10Code }),
  });
}

export async function fetchPatientRecord() {
  const accessToken = sessionStorage.getItem("careflow-access-token");
  if (!accessToken) throw new Error("No active session. Please sign in again.");

  const response = await fetch("/api/patient/record", {
    headers: { Authorization: `Bearer ${accessToken}` },
  });
  const payload = await response.json();

  if (!response.ok) {
    throw new Error(payload.message || "Unable to load patient records.");
  }

  return payload;
}

export async function searchRxNormMedications(name) {
  const token = sessionStorage.getItem("careflow-access-token");

  if (!token) throw new Error("Please sign in again.");

  const response = await fetch(
    `/api/student/rxnorm/search?name=${encodeURIComponent(name)}`,
    { headers: { Authorization: `Bearer ${token}` } }
  );

  const data = await response.json();

  if (!response.ok) {
    throw new Error(data.message || "Medication search failed.");
  }

  return data;
}


export async function fetchStudentVitals(assignmentId) {
  const accessToken = sessionStorage.getItem("careflow-access-token");
  if (!accessToken) {
    throw new Error("No active session. Please sign in again.");
  }

  const response = await fetch(`/api/student/assignments/${assignmentId}/vitals`, {
    headers: {
      Authorization: `Bearer ${accessToken}`,
    },
  });
  const payload = await response.json();
  if (!response.ok) throw new Error(payload.message || "Failed to fetch vitals");
  return payload;
}

export async function createStudentVital(assignmentId, vitalPayload) {
  const accessToken = sessionStorage.getItem("careflow-access-token");
  if (!accessToken) {
    throw new Error("No active session. Please sign in again.");
  }

  const response = await fetch(`/api/student/assignments/${assignmentId}/vitals`, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      Authorization: `Bearer ${accessToken}`,
    },
    body: JSON.stringify(vitalPayload),
  });
  const payload = await response.json();
  if (!response.ok) throw new Error(payload.message || "Failed to record vitals");
  return payload;
}

export async function deleteStudentVital(vitalId) {
  const accessToken = sessionStorage.getItem("careflow-access-token");
  if (!accessToken) {
    throw new Error("No active session. Please sign in again.");
  }

  const response = await fetch(`/api/student/vitals/${encodeURIComponent(vitalId)}`, {
    method: "DELETE",
    headers: {
      Authorization: `Bearer ${accessToken}`,
    },
  });
  const payload = await response.json().catch(() => ({}));
  if (!response.ok) {
    throw new Error(payload.message || "Unable to delete vitals record.");
  }
  return payload;
}

export async function fetchStudentLabOrders(assignmentId) {
  const accessToken = sessionStorage.getItem("careflow-access-token");
  if (!accessToken) {
    throw new Error("No active session. Please sign in again.");
  }

  const response = await fetch(`/api/student/assignments/${assignmentId}/lab-orders`, {
    headers: {
      Authorization: `Bearer ${accessToken}`,
    },
  });
  const payload = await response.json();
  if (!response.ok) throw new Error(payload.message || "Failed to fetch lab orders");
  return payload;
}

export async function createStudentLabOrder(assignmentId, orderPayload) {
  const accessToken = sessionStorage.getItem("careflow-access-token");
  if (!accessToken) {
    throw new Error("No active session. Please sign in again.");
  }

  const response = await fetch(`/api/student/assignments/${assignmentId}/lab-orders`, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      Authorization: `Bearer ${accessToken}`,
    },
    body: JSON.stringify(orderPayload),
  });
  const payload = await response.json();
  if (!response.ok) throw new Error(payload.message || "Failed to create lab order");
  return payload;
}

export async function deleteStudentLabOrder(orderId) {
  const accessToken = sessionStorage.getItem("careflow-access-token");
  if (!accessToken) {
    throw new Error("No active session. Please sign in again.");
  }

  const response = await fetch(`/api/student/lab-orders/${encodeURIComponent(orderId)}`, {
    method: "DELETE",
    headers: {
      Authorization: `Bearer ${accessToken}`,
    },
  });
  const payload = await response.json().catch(() => ({}));
  if (!response.ok) {
    throw new Error(payload.message || "Unable to delete lab order.");
  }
  return payload;
}

export async function updateStudentLabOrder(orderId, payload) {
  const accessToken = sessionStorage.getItem("careflow-access-token");
  if (!accessToken) throw new Error("No active session.");

  const response = await fetch(`/api/student/lab-orders/${encodeURIComponent(orderId)}`, {
    method: "PUT",
    headers: {
      "Content-Type": "application/json",
      Authorization: `Bearer ${accessToken}`,
    },
    body: JSON.stringify(payload),
  });
  const data = await response.json();
  if (!response.ok) throw new Error(data.message || "Failed to update lab order");
  return data;
}

export async function updateStudentLabOrderStatus(orderId, status) {
  const accessToken = sessionStorage.getItem("careflow-access-token");
  if (!accessToken) throw new Error("No active session.");

  const response = await fetch(`/api/student/lab-orders/${encodeURIComponent(orderId)}/status`, {
    method: "PATCH",
    headers: {
      "Content-Type": "application/json",
      Authorization: `Bearer ${accessToken}`,
    },
    body: JSON.stringify({ status }),
  });
  const data = await response.json();
  if (!response.ok) throw new Error(data.message || "Failed to update order status");
  return data;
}

// The student's rubric, points and instructor feedback for an assignment.
export async function fetchStudentGrading(assignmentId) {
  const accessToken = sessionStorage.getItem("careflow-access-token");
  if (!accessToken) {
    throw new Error("No active session. Please sign in again.");
  }

  const response = await fetch(
    `/api/student/assignments/${encodeURIComponent(assignmentId)}/grading`,
    { headers: { Authorization: `Bearer ${accessToken}` } },
  );

  const payload = await response.json().catch(() => ({}));
  if (!response.ok) {
    throw new Error(payload.message || "Unable to load grading.");
  }
  return payload;
}

// ---- The Simulation (shared encounter) ----

// returns null when this assignment is not part of a simulation
export async function fetchStudentEncounter(assignmentId) {
  const accessToken = sessionStorage.getItem("careflow-access-token");
  if (!accessToken) {
    throw new Error("No active session. Please sign in again.");
  }

  const response = await fetch(
    `/api/student/assignments/${encodeURIComponent(assignmentId)}/encounter`,
    { headers: { Authorization: `Bearer ${accessToken}` } },
  );

  if (response.status === 404) return null;

  const payload = await response.json().catch(() => ({}));
  if (!response.ok) {
    throw new Error(payload.message || "Unable to load this simulation.");
  }
  return payload;
}

// saves fields into this student's own section of the shared record
export function saveStudentEncounterData(assignmentId, data) {
  return authenticatedRequest(
    `/api/student/assignments/${encodeURIComponent(assignmentId)}/encounter-data`,
    {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ data }),
    },
  );
}

// finishes this step and opens the next student's assignment/step
export function completeStudentStep(assignmentId) {
  return authenticatedRequest(
    `/api/student/assignments/${encodeURIComponent(assignmentId)}/complete-step`,
    { method: "POST" },
  );
}

// Instructor: assign a simulation. Body: { title, ..., steps: [{ stepKey, studentId }] }
export function assignInstructorSimulation(classroomId, simulation) {
  return instructorRequest(`/classrooms/${classroomId}/simulations`, {
    method: "POST",
    body: JSON.stringify(simulation),
  });
}

export async function fetchStudentNoteAttachments(noteId) {
  const accessToken = sessionStorage.getItem("careflow-access-token");
  if (!accessToken) {
    throw new Error("No active session. Please sign in again.");
  }

  const response = await fetch(
    `/api/student/notes/${encodeURIComponent(noteId)}/attachments`,
    {
      headers: {
        Authorization: `Bearer ${accessToken}`,
      },
    },
  );

  const payload = await response.json().catch(() => ({}));
  if (!response.ok) {
    throw new Error(payload.message || "Unable to load note attachments.");
  }
  return payload;
}

export async function saveStudentNoteAttachments(noteId, { vitalId, labOrderIds }) {
  const accessToken = sessionStorage.getItem("careflow-access-token");
  if (!accessToken) {
    throw new Error("No active session. Please sign in again.");
  }

  const response = await fetch(
    `/api/student/notes/${encodeURIComponent(noteId)}/attachments`,
    {
      method: "PUT",
      headers: {
        Authorization: `Bearer ${accessToken}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({ vitalId, labOrderIds }),
    },
  );

  const payload = await response.json().catch(() => ({}));
  if (!response.ok) {
    throw new Error(payload.message || "Unable to save note attachments.");
  }
  return payload;
}

export async function fetchInstructorSubmissionAttachments(assignmentId) {
  return instructorRequest(
    `/submissions/${encodeURIComponent(assignmentId)}/attachments`,
  );
}