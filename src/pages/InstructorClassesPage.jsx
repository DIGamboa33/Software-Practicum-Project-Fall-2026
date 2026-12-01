import { useEffect, useMemo, useState } from "react";
import {
  addInstructorGroupMembers,
  createInstructorClassroomGroup,
  fetchInstructorAssignments,
  fetchInstructorAnnouncements,
  fetchInstructorClassroom,
  fetchInstructorClassrooms,
  createInstructorAnnouncement,
  enrollInstructorStudents,
} from "../lib/api";
import AssignCaseModal from "../components/AssignCaseModal";
import Icon from "../components/Icon";
import Pagination from "../components/Pagination";

function letterGrade(percentage) {
  if (percentage >= 90) return "A";
  if (percentage >= 80) return "B";
  if (percentage >= 70) return "C";
  if (percentage >= 60) return "D";
  return "F";
}

function InstructorClassesPage({ user }) {
  const [classrooms, setClassrooms] = useState([]);
  const [classroomId, setClassroomId] = useState("");
  const [classroomDetail, setClassroomDetail] = useState(null);
  // Instructor student enrollment form.
  const [isEnrollOpen, setIsEnrollOpen] = useState(false);
  const [selectedEnrollIds, setSelectedEnrollIds] = useState([]);
  const [enrollmentSearch, setEnrollmentSearch] = useState("");
  const [enrollmentPage, setEnrollmentPage] = useState(1);
  const [enrollmentPerPage, setEnrollmentPerPage] = useState(10);
  const [isGroupOpen, setIsGroupOpen] = useState(false);
  const [groupName, setGroupName] = useState("");
  const [selectedGroupStudentIds, setSelectedGroupStudentIds] = useState([]);
  const [selectedGroupId, setSelectedGroupId] = useState("");
  const [isAddMembersOpen, setIsAddMembersOpen] = useState(false);
  const [selectedNewMemberIds, setSelectedNewMemberIds] = useState([]);
  const [status, setStatus] = useState("loading");
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [isSaving, setIsSaving] = useState(false);
  const [isAssignOpen, setIsAssignOpen] = useState(false);
  const [rosterPage, setRosterPage] = useState(1);
  const [rosterPerPage, setRosterPerPage] = useState(10);
  const [insightsTab, setInsightsTab] = useState("progress");
  const [gradeSearch, setGradeSearch] = useState("");
  const [gradePage, setGradePage] = useState(1);
  const [gradesPerPage, setGradesPerPage] = useState(10);

  const [assignedCases, setAssignedCases] = useState([]);
  const [announcements, setAnnouncements] = useState([]);
  const [isAnnouncementOpen, setIsAnnouncementOpen] = useState(false);
  const [announcementDraft, setAnnouncementDraft] = useState({
    title: "",
    body: "",
    isPinned: false,
  });

async function loadAssignedCases(id) {
  try {
    const result = await fetchInstructorAssignments(id);
    setAssignedCases(result.assignments);
  } catch (assignedError) {
    setError(assignedError instanceof Error ? assignedError.message : "Unable to load assigned cases.");
  }
}
  
  useEffect(() => {
    let isCurrent = true;
    async function load() {
      setStatus("loading");
      try {
        const classroomResult = await fetchInstructorClassrooms();
        if (!isCurrent) return;
        setClassrooms(classroomResult.classrooms);
        setClassroomId(classroomResult.classrooms[0]?.id || "");
        setStatus("ready");
      } catch (loadError) {
        if (!isCurrent) return;
        setError(loadError instanceof Error ? loadError.message : "Unable to load classrooms.");
        setStatus("error");
      }
    }
    load();
    return () => { isCurrent = false; };
  }, []);

  useEffect(() => {
    if (!classroomId) {
      return undefined;
    }
    let isCurrent = true;
    async function loadDetail() {
      try {
        const result = await fetchInstructorClassroom(classroomId);
        if (isCurrent) setClassroomDetail(result);
      } catch (detailError) {
        if (isCurrent) setError(detailError instanceof Error ? detailError.message : "Unable to load classroom details.");
      }
    }
    loadDetail();
    return () => { isCurrent = false; };
  }, [classroomId]);

  useEffect(() => {
    if (!classroomId) return undefined;
    let isCurrent = true;

    fetchInstructorAnnouncements(classroomId)
      .then((result) => {
        if (isCurrent) setAnnouncements(result.announcements || []);
      })
      .catch((announcementError) => {
        if (isCurrent) setError(announcementError instanceof Error ? announcementError.message : "Unable to load classroom announcements.");
      });

    return () => {
      isCurrent = false;
    };
  }, [classroomId]);

  useEffect(() => {
  if (!classroomId) return undefined;
  let isCurrent = true;
  fetchInstructorAssignments(classroomId)
    .then((result) => {
      if (isCurrent) setAssignedCases(result.assignments);
    })
    .catch((assignedError) => {
      if (isCurrent) setError(assignedError instanceof Error ? assignedError.message : "Unable to load assigned cases.");
    });
  return () => {
    isCurrent = false;
  };
  }, [classroomId]);


  // Reset selections when changing classrooms.
  useEffect(() => {
    setIsEnrollOpen(false);
    setSelectedEnrollIds([]);
    setEnrollmentSearch("");
    setEnrollmentPage(1);
    setInsightsTab("progress");
    setGradeSearch("");
    setGradePage(1);
    setIsAnnouncementOpen(false);
    setAnnouncementDraft({ title: "", body: "", isPinned: false });
  }, [classroomId]);

  // Select or deselect an eligible student.
  function toggleEnrollment(studentId) {
    setSelectedEnrollIds((current) =>
      current.includes(studentId)
        ? current.filter((id) => id !== studentId)
        : [...current, studentId]
    );
  }

  // Register the selected students in the classroom.
  async function handleEnrollStudents(event) {
    event.preventDefault();

    if (!classroomId || !selectedEnrollIds.length) return;

    setError("");
    setNotice("");
    setIsSaving(true);

    try {
      const result = await enrollInstructorStudents(
        classroomId,
        selectedEnrollIds
      );

      // Refresh the roster after enrollment.
      const refreshed = await fetchInstructorClassroom(classroomId);

      setClassroomDetail(refreshed);
      setSelectedEnrollIds([]);
      setIsEnrollOpen(false);
      setNotice(result.message);

    } catch (enrollmentError) {
      setError(
        enrollmentError instanceof Error
          ? enrollmentError.message
          : "Unable to enroll students."
      );
    } finally {
      setIsSaving(false);
    }
  }


  function toggleGroupStudent(studentId) {
    setSelectedGroupStudentIds((current) =>
      current.includes(studentId)
        ? current.filter((id) => id !== studentId)
        : [...current, studentId],
    );
  }

  async function handleCreateGroup(event) {
    event.preventDefault();
    if (!classroomId) return;
    setError("");
    setNotice("");
    setIsSaving(true);
    try {
      const result = await createInstructorClassroomGroup(classroomId, {
        name: groupName,
        studentIds: selectedGroupStudentIds,
      });
      const refreshedDetail = await fetchInstructorClassroom(classroomId);
      setClassroomDetail(refreshedDetail);
      setGroupName("");
      setSelectedGroupStudentIds([]);
      setIsGroupOpen(false);
      setNotice(result.message);
    } catch (groupError) {
      setError(groupError instanceof Error ? groupError.message : "Unable to create group.");
    } finally {
      setIsSaving(false);
    }
  }

  function toggleNewMember(studentId) {
    setSelectedNewMemberIds((current) =>
      current.includes(studentId)
        ? current.filter((id) => id !== studentId)
        : [...current, studentId],
    );
  }

  async function handleAddMembers(event) {
    event.preventDefault();
    if (!selectedGroup) return;
    setError("");
    setNotice("");
    setIsSaving(true);
    try {
      const result = await addInstructorGroupMembers(
        classroomId,
        selectedGroup.id,
        selectedNewMemberIds,
      );
      const refreshedDetail = await fetchInstructorClassroom(classroomId);
      setClassroomDetail(refreshedDetail);
      setSelectedNewMemberIds([]);
      setIsAddMembersOpen(false);
      setNotice(result.message);
    } catch (memberError) {
      setError(memberError instanceof Error ? memberError.message : "Unable to add group members.");
    } finally {
      setIsSaving(false);
    }
  }

  async function handleCreateAnnouncement(event) {
    event.preventDefault();
    if (!classroomId) return;

    setError("");
    setNotice("");
    setIsSaving(true);

    try {
      const result = await createInstructorAnnouncement(classroomId, announcementDraft);
      setAnnouncements((current) => [result.announcement, ...current]);
      setAnnouncementDraft({ title: "", body: "", isPinned: false });
      setIsAnnouncementOpen(false);
      setNotice(result.message);
    } catch (announcementError) {
      setError(announcementError instanceof Error ? announcementError.message : "Unable to post the announcement.");
    } finally {
      setIsSaving(false);
    }
  }

  const classroom = classroomDetail?.classroom;
  const assignedGroupByStudent = new Map(
    (classroomDetail?.groups || []).flatMap((group) =>
      group.students.map((student) => [student.id, group.name]),
    ),
  );
  const selectedGroup = classroomDetail?.groups.find((group) => group.id === selectedGroupId);
  const visibleRoster = (classroomDetail?.students || []).slice(
    (rosterPage - 1) * rosterPerPage,
    rosterPage * rosterPerPage,
  );
  const eligibleLearners = (classroomDetail?.availableStudents || []).filter((student) => {
    const search = enrollmentSearch.trim().toLowerCase();
    if (!search) return true;
    return [student.name, student.subrole, student.utepId]
      .filter(Boolean)
      .some((value) => String(value).toLowerCase().includes(search));
  });
  const visibleEligibleLearners = eligibleLearners.slice(
    (enrollmentPage - 1) * enrollmentPerPage,
    enrollmentPage * enrollmentPerPage,
  );

  const assignmentRows = useMemo(
    () => assignedCases.flatMap((caseItem) => {
      const base = {
        caseTitle: caseItem.title,
        dueAt: caseItem.dueAt,
        noteType: caseItem.noteType,
      };

      // Simulations: one row per role/step, including steps that haven't opened yet.
      if (caseItem.simulation) {
        return caseItem.simulation.steps
          .filter((step) => step.studentId)
          .map((step) => {
            const own = caseItem.students.find((s) => s.studentId === step.studentId);
            return {
              ...base,
              studentId: step.studentId,
              name: step.studentName,
              isSimulation: true,
              stepDone: step.status === "done",
              noteStatus: own?.noteStatus || "Not started",
              grade: own?.grade || null,
            };
          });
      }

      return caseItem.students.map((student) => ({ ...student, ...base }));
    }),
    [assignedCases],
  );

  const isSubmitted = (assignment) =>
    assignment.isSimulation
      ? assignment.stepDone
      : ["Pending Review", "Approved", "Returned"].includes(assignment.noteStatus);

  const learnerGradeRows = useMemo(() => (classroomDetail?.students || []).map((learner) => {
    const learnerAssignments = assignmentRows.filter((assignment) => assignment.studentId === learner.id);
    const graded = learnerAssignments.filter((assignment) => assignment.grade);
    const earnedPoints = graded.reduce((total, assignment) => total + assignment.grade.earnedPoints, 0);
    const possiblePoints = graded.reduce((total, assignment) => total + assignment.grade.possiblePoints, 0);
    const percentage = possiblePoints ? Math.round((earnedPoints / possiblePoints) * 100) : null;
    const submitted = learnerAssignments.filter(isSubmitted).length;
    return { ...learner, assignments: learnerAssignments.length, graded: graded.length, submitted, percentage };
  }), [assignmentRows, classroomDetail?.students]);
  const filteredGradeRows = learnerGradeRows.filter((learner) => {
    const search = gradeSearch.trim().toLowerCase();
    if (!search) return true;
    return [learner.name, learner.utepId, learner.subrole].filter(Boolean).some((value) => String(value).toLowerCase().includes(search));
  });
  const visibleGradeRows = filteredGradeRows.slice((gradePage - 1) * gradesPerPage, gradePage * gradesPerPage);
  const submittedAssignments = assignmentRows.filter(isSubmitted).length;
  const gradedAssignments = assignmentRows.filter((assignment) => assignment.grade).length;
  const gradeRowsWithScores = learnerGradeRows.filter((learner) => learner.percentage !== null);
  const classAverage = gradeRowsWithScores.length
    ? Math.round(gradeRowsWithScores.reduce((total, learner) => total + learner.percentage, 0) / gradeRowsWithScores.length)
    : null;

  function openEnrollmentModal() {
    setEnrollmentSearch("");
    setEnrollmentPage(1);
    setIsEnrollOpen(true);
  }

  function closeEnrollmentModal() {
    setIsEnrollOpen(false);
    setEnrollmentSearch("");
    setEnrollmentPage(1);
  }

  function openGroupModal() {
    setGroupName("");
    setSelectedGroupStudentIds([]);
    setIsGroupOpen(true);
  }

  function closeGroupModal() {
    setIsGroupOpen(false);
    setGroupName("");
    setSelectedGroupStudentIds([]);
  }

  return (
    <div className="dashboard-page content-page instructor-workspace">
      <section className="page-heading">
        <div>
          <p className="section-label">Instructor workspace · classes</p>
          <h1><Icon name="calendar" size={25} /> Classes & case assignments</h1>
          <p>Review your assigned {user.subrole || "discipline"} classrooms, manage learning teams, and prepare students for scenarios.</p>
        </div>
        <div style={{
            display: "flex",
            flexDirection: "column",
            alignItems: "flex-end",
            gap: 12,
            marginLeft: "auto",
          }}>
          <span className="preview-label">Classrooms are created by administrators</span>
          {classrooms.length > 0 && (
            <button
              className="primary-button"
              disabled={!classroomDetail?.students?.length}
              onClick={() => setIsAssignOpen(true)}
              type="button"
            >
              Assign case
            </button>
          )}
        </div>
      </section>

      {(error || notice) && (
        <section className={`panel directory-action-message ${error ? "directory-error" : "directory-success"}`} role="status">
          {error || notice}
        </section>
      )}

      {!user.subrole && (
        <section className="panel discipline-notice">
          Your profile needs an assigned subrole before you can access assigned classrooms.
        </section>
      )}

      {status === "loading" && <section className="panel directory-loading">Loading classrooms…</section>}
      {status === "error" && !error && <section className="panel directory-error">Unable to load classrooms.</section>}

      {status === "ready" && !classrooms.length && (
        <section className="panel empty-state">
          <p className="section-label">No classrooms yet</p>
          <h2>No classrooms are assigned yet</h2>
          <p>Ask an administrator to create the classroom and assign you as its instructor.</p>
        </section>
      )}

      {classrooms.length > 0 && classroom && (
        <>
          <section className="panel class-selector">
            <div>
              <p className="section-label">Active classroom · {classroom.discipline}</p>
              <h2>{classroom.full_name}</h2>
              <p>{classroom.short_name} · CRN {classroom.crn} · {classroom.room || "Room not assigned"} · {classroom.term}</p>
            </div>
            <label>
              Switch classroom
              <select onChange={(event) => { setClassroomId(event.target.value); setRosterPage(1); }} value={classroomId}>
                {classrooms.map((item) => <option key={item.id} value={item.id}>{item.short_name}</option>)}
              </select>
            </label>
          </section>

          <section className="classes-layout" style={{ gridTemplateColumns: "1fr" }}>
            <article className="panel classroom-roster-panel">
              <div className="panel__header">
                <div><p className="section-label">Roster · {classroom.discipline}</p><h2>Enrolled learners</h2></div>
                <div className="panel__header-actions">
                  <span className="preview-label">{classroomDetail.students.length} active</span>
                  <button className="secondary-button" disabled={!classroomDetail.availableStudents.length} onClick={openEnrollmentModal} type="button"><Icon name="plus" size={15} /> Enroll learner</button>
                  <button className="secondary-button" disabled={!classroomDetail.students.length} onClick={() => { setInsightsTab("teams"); openGroupModal(); }} type="button"><Icon name="plus" size={15} /> Create group</button>
                </div>
              </div>
              {classroomDetail.students.length ? (
                <>
                  <div className="enrolled-student-list instructor-scroll-list">
                  {visibleRoster.map((student) => {
                    const groupNames = classroomDetail.groups
                      .filter((group) => group.students.some((member) => member.id === student.id))
                      .map((group) => group.name);
                    return (
                      <div key={student.id}>
                        <span>{student.name.split(" ").map((part) => part[0]).join("")}</span>
                        <div><strong>{student.name}</strong><small>{student.utepId ? `UTEP ID ${student.utepId}` : "UTEP ID not provided"}</small></div>
                        <em>{student.subrole}</em>
                        <b>{groupNames.length ? groupNames.join(", ") : "Not grouped"}</b>
                      </div>
                    );
                  })}
                  </div>
                  <Pagination currentPage={rosterPage} itemLabel="enrolled learners" onPageChange={setRosterPage} onPageSizeChange={(size) => { setRosterPerPage(size); setRosterPage(1); }} pageSize={rosterPerPage} totalItems={classroomDetail.students.length} />
                </>
              ) : <p className="directory-loading">No learners have been enrolled yet.</p>}
            </article>
          </section>

          <section className="instructor-class-insights">
            <div className="instructor-overview-metrics instructor-class-insights__metrics">
              <article className="panel instructor-overview-metric instructor-overview-metric--teal"><span>Enrolled learners</span><strong>{classroomDetail.students.length}</strong><small>Active roster</small></article>
              <article className="panel instructor-overview-metric"><span>Case assignments</span><strong>{assignmentRows.length}</strong><small>Across {assignedCases.length} cases</small></article>
              <article className="panel instructor-overview-metric instructor-overview-metric--amber"><span>Submitted work</span><strong>{submittedAssignments}</strong><small>Ready or returned for review</small></article>
              <article className="panel instructor-overview-metric instructor-overview-metric--rose"><span>Class average</span><strong>{classAverage === null ? "—" : `${classAverage}%`}</strong><small>{classAverage === null ? "Grades appear after scoring" : `${letterGrade(classAverage)} average`}</small></article>
            </div>

            <article className="panel assigned-cases instructor-class-insights__panel">
              <div className="panel__header">
                <div>
                  <p className="section-label">Class performance</p>
                  <h2>{classroom.short_name} learning progress</h2>
                  <p className="assignment-builder__copy">Review case activity or compare each learner’s current grade and completion status.</p>
                </div>
                <span className="preview-label">{gradedAssignments} graded</span>
              </div>

              <div className="class-workspace-tabs__bar instructor-insights-tabs" role="tablist">
                <button aria-selected={insightsTab === "progress"} className={insightsTab === "progress" ? "class-workspace-tab class-workspace-tab--active" : "class-workspace-tab"} onClick={() => setInsightsTab("progress")} role="tab" type="button">Case progress <span>{assignedCases.length}</span></button>
                <button aria-selected={insightsTab === "grades"} className={insightsTab === "grades" ? "class-workspace-tab class-workspace-tab--active" : "class-workspace-tab"} onClick={() => setInsightsTab("grades")} role="tab" type="button">Learner grades <span>{classroomDetail.students.length}</span></button>
                <button aria-selected={insightsTab === "announcements"} className={insightsTab === "announcements" ? "class-workspace-tab class-workspace-tab--active" : "class-workspace-tab"} onClick={() => setInsightsTab("announcements")} role="tab" type="button">Announcements <span>{announcements.length}</span></button>
                <button aria-selected={insightsTab === "teams"} className={insightsTab === "teams" ? "class-workspace-tab class-workspace-tab--active" : "class-workspace-tab"} onClick={() => setInsightsTab("teams")} role="tab" type="button">Learning teams <span>{classroomDetail.groups.length}</span></button>
              </div>

              {insightsTab === "progress" && (
                assignedCases.length ? (
                  <div className="table-wrap admin-scroll-table">
                    <table>
                      <thead>
                        <tr><th>Case</th><th>Note type</th><th>Due</th><th>Learners</th><th>Submitted</th><th>Graded</th></tr>
                      </thead>
                      <tbody>
                        {assignedCases.map((item) => {
                          const sim = item.simulation;
                          const submitted = item.students.filter((student) => ["Pending Review", "Approved", "Returned"].includes(student.noteStatus)).length;
                          const graded = item.students.filter((student) => student.grade).length;
                          const simPossible = item.students.find((student) => student.grade)?.grade?.possiblePoints;
                          return (
                            <tr key={item.caseId}>
                              <td><strong>{item.title}</strong><small>Patient: {item.patientName}</small></td>
                              <td>{item.noteType.toUpperCase()}</td>
                              <td>{item.dueAt ? new Date(item.dueAt).toLocaleString() : "No due date"}</td>
                              <td>{sim ? sim.stepsTotal : item.students.length}</td>
                              <td>
                                {sim
                                  ? `${sim.stepsDone} / ${sim.stepsTotal} steps`
                                  : `${submitted} / ${item.students.length}`}
                              </td>
                              <td>
                                {sim
                                  ? sim.review
                                    ? sim.review.status === "approved"
                                      ? "Approved"
                                      : "Reviewed"
                                    : sim.status === "completed"
                                      ? "Ready to review"
                                      : "In progress"
                                  : `${graded} / ${item.students.length}`}
                              </td>
                            </tr>
                          );
                        })}
                      </tbody>
                    </table>
                  </div>
                ) : <p className="directory-loading">No cases have been assigned in this class yet.</p>
              )}

              {insightsTab === "grades" && (
                <>
                  <div className="instructor-grade-toolbar">
                    <label className="table-search">
                      <span className="sr-only">Search learner grades</span>
                      <input onChange={(event) => { setGradeSearch(event.target.value); setGradePage(1); }} placeholder="Search learner, UTEP ID, or discipline" type="search" value={gradeSearch} />
                    </label>
                    <span className="preview-label">{gradeRowsWithScores.length} with grades</span>
                  </div>
                  <div className="table-wrap admin-scroll-table">
                    <table>
                      <thead>
                        <tr><th>Learner</th><th>UTEP ID</th><th>Discipline</th><th>Assigned</th><th>Submitted</th><th>Current grade</th></tr>
                      </thead>
                      <tbody>
                        {visibleGradeRows.length ? visibleGradeRows.map((learner) => (
                          <tr key={learner.id}>
                            <td><strong>{learner.name}</strong></td>
                            <td>{learner.utepId || "Not provided"}</td>
                            <td>{learner.subrole || "Not assigned"}</td>
                            <td>{learner.assignments}</td>
                            <td>{learner.submitted} / {learner.assignments}</td>
                            <td>{learner.percentage === null ? <span className="class-grade-pending">Not graded</span> : <span className={`instructor-grade-mark instructor-grade-mark--${letterGrade(learner.percentage).toLowerCase()}`}>{learner.percentage}% <b>{letterGrade(learner.percentage)}</b></span>}</td>
                          </tr>
                        )) : <tr><td className="empty-table-cell" colSpan="6">No learners match that search.</td></tr>}
                      </tbody>
                    </table>
                  </div>
                  <Pagination currentPage={gradePage} itemLabel="learners" onPageChange={setGradePage} onPageSizeChange={(size) => { setGradesPerPage(size); setGradePage(1); }} pageSize={gradesPerPage} totalItems={filteredGradeRows.length} />
                </>
              )}
            </article>
          </section>

          {insightsTab === "announcements" && (
          <section className="panel class-announcement-manager">
            <div className="panel__header">
              <div>
                <p className="section-label">Class communication</p>
                <h2>Announcements</h2>
                <p className="assignment-builder__copy">Post an update that students will see in their class workspace.</p>
              </div>
              <div className="panel__header-actions">
                <span className="preview-label">{announcements.length} posted</span>
                <button className="secondary-button" onClick={() => setIsAnnouncementOpen((open) => !open)} type="button">
                  <Icon name={isAnnouncementOpen ? "close" : "plus"} size={15} /> {isAnnouncementOpen ? "Close" : "Post announcement"}
                </button>
              </div>
            </div>

            {isAnnouncementOpen && (
              <form className="create-class-form announcement-form" onSubmit={handleCreateAnnouncement}>
                <label>
                  Title
                  <input
                    maxLength="140"
                    onChange={(event) => setAnnouncementDraft((current) => ({ ...current, title: event.target.value }))}
                    placeholder="e.g. Case review reminder"
                    required
                    value={announcementDraft.title}
                  />
                </label>
                <label>
                  Message
                  <textarea
                    maxLength="3000"
                    onChange={(event) => setAnnouncementDraft((current) => ({ ...current, body: event.target.value }))}
                    placeholder="Share the update, deadline, or instructions for your learners."
                    required
                    rows="4"
                    value={announcementDraft.body}
                  />
                </label>
                <label className="announcement-form__pin">
                  <input
                    checked={announcementDraft.isPinned}
                    onChange={(event) => setAnnouncementDraft((current) => ({ ...current, isPinned: event.target.checked }))}
                    type="checkbox"
                  />
                  Pin this announcement at the top of the student feed
                </label>
                <div className="form-actions">
                  <button className="secondary-button" onClick={() => setIsAnnouncementOpen(false)} type="button">Cancel</button>
                  <button className="primary-button" disabled={isSaving} type="submit">{isSaving ? "Posting..." : "Post announcement"}</button>
                </div>
              </form>
            )}

            {announcements.length ? (
              <div className="instructor-announcement-list">
                {announcements.slice(0, 4).map((announcement) => (
                  <article key={announcement.id}>
                    <div><strong>{announcement.title}</strong>{announcement.is_pinned && <span>Pinned</span>}</div>
                    <p>{announcement.body}</p>
                    <small>Posted {new Date(announcement.created_at).toLocaleDateString()}</small>
                  </article>
                ))}
              </div>
            ) : !isAnnouncementOpen && <p className="directory-loading">No announcements have been posted for this class yet.</p>}
          </section>
          )}

          {isEnrollOpen && (
            <div className="account-modal-backdrop" onMouseDown={closeEnrollmentModal}>
              <section
                aria-labelledby="enrollment-modal-title"
                className="panel account-detail-modal enrollment-modal"
                onMouseDown={(event) => event.stopPropagation()}
                role="dialog"
                aria-modal="true"
              >
                <div className="panel__header">
                  <div>
                    <p className="section-label">Student enrollment</p>
                    <h2 id="enrollment-modal-title">Enroll learners in {classroom.short_name}</h2>
                    <p className="enrollment-modal__intro">Search the eligible roster, select one or more learners, then add them to this classroom.</p>
                  </div>
                  <button className="row-action" aria-label="Close enrollment window" onClick={closeEnrollmentModal} type="button">×</button>
                </div>

                <form onSubmit={handleEnrollStudents}>
                  <div className="enrollment-modal__toolbar">
                    <label className="table-search">
                      <span className="sr-only">Search eligible learners</span>
                      <input
                        onChange={(event) => { setEnrollmentSearch(event.target.value); setEnrollmentPage(1); }}
                        placeholder="Search by learner, UTEP ID, or discipline"
                        type="search"
                        value={enrollmentSearch}
                      />
                    </label>
                    <span className="preview-label">{selectedEnrollIds.length} selected</span>
                  </div>

                  <div className="table-wrap enrollment-modal__table">
                    <table>
                      <thead>
                        <tr>
                          <th aria-label="Select learner" />
                          <th>Learner</th>
                          <th>UTEP ID</th>
                          <th>Discipline</th>
                        </tr>
                      </thead>
                      <tbody>
                        {visibleEligibleLearners.length ? visibleEligibleLearners.map((student) => (
                          <tr key={student.id}>
                            <td>
                              <input
                                aria-label={`Select ${student.name}`}
                                checked={selectedEnrollIds.includes(student.id)}
                                onChange={() => toggleEnrollment(student.id)}
                                type="checkbox"
                              />
                            </td>
                            <td><strong>{student.name}</strong></td>
                            <td>{student.utepId || "Not provided"}</td>
                            <td>{student.subrole || "Not assigned"}</td>
                          </tr>
                        )) : (
                          <tr><td className="empty-table-cell" colSpan="4">No eligible learners match that search.</td></tr>
                        )}
                      </tbody>
                    </table>
                  </div>

                  <Pagination
                    currentPage={enrollmentPage}
                    itemLabel="eligible learners"
                    onPageChange={setEnrollmentPage}
                    onPageSizeChange={(size) => { setEnrollmentPerPage(size); setEnrollmentPage(1); }}
                    pageSize={enrollmentPerPage}
                    totalItems={eligibleLearners.length}
                  />

                  <div className="admin-form__actions enrollment-modal__actions">
                    <button className="secondary-button" onClick={closeEnrollmentModal} type="button">Cancel</button>
                    <button className="primary-button" disabled={isSaving || !selectedEnrollIds.length} type="submit">
                      {isSaving ? "Enrolling..." : `Enroll selected (${selectedEnrollIds.length})`}
                    </button>
                  </div>
                </form>
              </section>
            </div>
          )}


          {insightsTab === "teams" && (
          <>
          <section className="panel group-overview-panel">
            <div className="panel__header">
              <div><p className="section-label">Classroom groups</p><h2>Learning teams</h2></div>
              <span className="preview-label">{classroomDetail.groups.length} groups</span>
            </div>
            {classroomDetail.groups.length ? (
              <div className="group-overview-list">
                {classroomDetail.groups.map((group) => (
                  <button
                    className={selectedGroupId === group.id ? "group-card group-card--selected" : "group-card"}
                    key={group.id}
                    onClick={() => {
                      setSelectedGroupId(group.id);
                      setIsAddMembersOpen(false);
                    }}
                    type="button"
                  >
                    <div><span>{group.name.slice(0, 1).toUpperCase()}</span><h3>{group.name}</h3><small>{group.students.length} members</small></div>
                    <p>{group.students.map((student) => student.name).join(" · ")}</p>
                  </button>
                ))}
              </div>
            ) : <p className="directory-loading">Create a group to organize your enrolled learners for shared scenarios.</p>}
          </section>

          {selectedGroup && (
            <section className="group-detail-workspace">
              <article className="panel group-detail-panel">
                <div className="panel__header">
                  <div><p className="section-label">Selected learning team</p><h2>{selectedGroup.name}</h2></div>
                  <span className="preview-label">{selectedGroup.students.length} members</span>
                </div>
                <p className="group-detail-panel__intro">Review the team roster, add ungrouped learners, and prepare this team for a shared clinical scenario.</p>
                <div className="group-member-grid">
                  {selectedGroup.students.map((student) => (
                    <div key={student.id}>
                      <span>{student.name.split(" ").map((part) => part[0]).join("")}</span>
                      <div><strong>{student.name}</strong><small>{student.utepId ? `UTEP ID ${student.utepId}` : student.subrole}</small></div>
                    </div>
                  ))}
                </div>
                <button
                  className="secondary-button"
                  disabled={!classroomDetail.students.some((student) => !assignedGroupByStudent.has(student.id))}
                  onClick={() => setIsAddMembersOpen(true)}
                  type="button"
                >
                  Add registered members
                </button>
              </article>
              <article className="panel group-assignment-panel">
                <p className="section-label">Scenario workspace</p>
                <h2>Plan a group assignment</h2>
                <p>The group is ready for a shared scenario. We will connect this workspace to the clinical-case source after we add durable assignment and per-student encounter tables.</p>
                <div className="assignment-readiness">
                  <span>1</span><div><strong>Group roster ready</strong><small>{selectedGroup.students.length} registered learners</small></div>
                  <span>2</span><div><strong>Select a case</strong><small>Next database integration</small></div>
                  <span>3</span><div><strong>Release to learners</strong><small>Creates individual encounter records</small></div>
                </div>
              </article>
            </section>
          )}

          {selectedGroup && isAddMembersOpen && (
            <section className="panel create-class-panel group-creation-panel">
              <div className="panel__header">
                <div><p className="section-label">Update {selectedGroup.name}</p><h2>Add registered members</h2></div>
                <button aria-label="Close member form" className="row-action" onClick={() => setIsAddMembersOpen(false)} type="button">×</button>
              </div>
              <form className="create-class-form" onSubmit={handleAddMembers}>
                <div>
                  <p className="create-class-form__hint">Only currently ungrouped students are available.</p>
                  <div className="eligible-learner-list">
                    {classroomDetail.students.filter((student) => !assignedGroupByStudent.has(student.id)).map((student) => (
                      <label key={student.id}>
                        <input checked={selectedNewMemberIds.includes(student.id)} onChange={() => toggleNewMember(student.id)} type="checkbox" />
                        <span>{student.name}</span>
                        <small>{student.subrole}</small>
                      </label>
                    ))}
                  </div>
                </div>
                <div className="admin-form__actions">
                  <button className="secondary-button" onClick={() => setIsAddMembersOpen(false)} type="button">Cancel</button>
                  <button className="primary-button" disabled={isSaving} type="submit">{isSaving ? "Adding…" : "Add members"}</button>
                </div>
              </form>
            </section>
          )}

          {isGroupOpen && (
            <div className="account-modal-backdrop" onMouseDown={closeGroupModal}>
              <section aria-labelledby="group-modal-title" className="panel account-detail-modal enrollment-modal group-creation-modal" onMouseDown={(event) => event.stopPropagation()} role="dialog" aria-modal="true">
                <div className="panel__header">
                  <div>
                    <p className="section-label">New learning team</p>
                    <h2 id="group-modal-title">Create a student group</h2>
                    <p className="enrollment-modal__intro">Name the team and select eligible classmates. Learners already assigned to another group cannot be selected.</p>
                  </div>
                  <button aria-label="Close group window" className="row-action" onClick={closeGroupModal} type="button">×</button>
                </div>
                <form className="create-class-form" onSubmit={handleCreateGroup}>
                  <label>
                    Group name
                    <input autoFocus onChange={(event) => setGroupName(event.target.value)} placeholder="e.g. Team Blue" required value={groupName} />
                  </label>
                  <div>
                    <p className="section-label">Registered students</p>
                    <p className="create-class-form__hint">Only students enrolled in <strong>{classroom.short_name}</strong> can join this group.</p>
                    <div className="eligible-learner-list group-creation-modal__learners">
                      {classroomDetail.students.map((student) => (
                        <label className={assignedGroupByStudent.has(student.id) ? "eligible-learner-list__assigned" : ""} key={student.id}>
                          <input checked={selectedGroupStudentIds.includes(student.id)} disabled={assignedGroupByStudent.has(student.id)} onChange={() => toggleGroupStudent(student.id)} type="checkbox" />
                          <span>{student.name}</span>
                          <small>{assignedGroupByStudent.has(student.id) ? `Already in ${assignedGroupByStudent.get(student.id)}` : student.subrole}</small>
                        </label>
                      ))}
                    </div>
                  </div>
                  <div className="admin-form__actions enrollment-modal__actions">
                    <button className="secondary-button" onClick={closeGroupModal} type="button">Cancel</button>
                    <button className="primary-button" disabled={isSaving || !selectedGroupStudentIds.length} type="submit">{isSaving ? "Creating…" : `Create group (${selectedGroupStudentIds.length})`}</button>
                  </div>
                </form>
              </section>
            </div>
          )}
          </>
          )}

          {isAssignOpen && (
            <AssignCaseModal
              classrooms={classrooms}
              initialDetail={classroomDetail}
              onAssigned={(result, assignedClassroomId) => {
                setNotice(result.message);
                if (assignedClassroomId !== classroomId) setClassroomId(assignedClassroomId);
                else loadAssignedCases(assignedClassroomId);
              }}
              onClose={() => setIsAssignOpen(false)}
            />
          )}
        </>  
        
      )}
    </div>
  );
}

export default InstructorClassesPage;
