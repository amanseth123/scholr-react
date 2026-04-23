import { useEffect, useMemo, useState } from 'react';
import AdminOperationsPanel from '../components/AdminOperationsPanel';
import DataTable from '../components/DataTable';
import { FormField, SelectField } from '../components/FormField';
import MetricCard from '../components/MetricCard';
import SectionCard from '../components/SectionCard';
import StatusBadge from '../components/StatusBadge';
import { adminApi } from '../lib/api';
import { formatDate } from '../lib/format';

const emptyTeacherForm = {
  name: '',
  email: '',
  subject: '',
  username: '',
  password: '',
};

const emptyStudentForm = {
  name: '',
  email: '',
  gradeLevel: '',
  username: '',
  password: '',
};

const emptyParentForm = {
  name: '',
  email: '',
  phoneNumber: '',
  username: '',
  password: '',
};

const emptyExamForm = {
  title: '',
  subject: '',
  examDate: '',
  maxScore: '',
};

const emptyAssignmentForm = {
  studentId: '',
  parentId: '',
  teacherId: '',
};

const sections = [
  { id: 'overview', label: 'Overview' },
  { id: 'school', label: 'School' },
  { id: 'teachers', label: 'Teachers' },
  { id: 'students', label: 'Students' },
  { id: 'parents', label: 'Parents' },
  { id: 'exams', label: 'Exams' },
  { id: 'assignments', label: 'Assignments' },
  { id: 'substitutions', label: 'Substitutions' },
  { id: 'leaves', label: 'Leaves' },
  { id: 'operations', label: 'Operations' },
];

export default function AdminPortal({ session }) {
  const [activeSection, setActiveSection] = useState('overview');
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState('');
  const [message, setMessage] = useState('');

  const [school, setSchool] = useState(null);
  const [teachers, setTeachers] = useState([]);
  const [students, setStudents] = useState([]);
  const [parents, setParents] = useState([]);
  const [exams, setExams] = useState([]);
  const [teacherLeaves, setTeacherLeaves] = useState([]);
  const [substitutions, setSubstitutions] = useState([]);
  const [classes, setClasses] = useState([]);
  const [studentsTab, setStudentsTab] = useState('search'); // 'search' | 'form'
  const [parentsTab, setParentsTab] = useState('search'); // 'search' | 'form'
  const [examsTab, setExamsTab] = useState('planner'); // 'planner' | 'search' | 'studentSearch' | 'form'
  const [parentSearchForm, setParentSearchForm] = useState({
    studentName: '',
    className: '',
    section: '',
  });
  const [parentSearchResults, setParentSearchResults] = useState(null);
  const [teacherClassForm, setTeacherClassForm] = useState({
    teacherId: '',
    classId: '',
    subjectName: '',
  });
  const [substitutionFilters, setSubstitutionFilters] = useState({
    classId: '',
    timeOfDay: '', // '', 'MORNING', 'MIDDAY', 'AFTERNOON'
  });
  const [studentSearchForm, setStudentSearchForm] = useState({
    name: '',
    className: '',
    section: '',
    parentName: '',
    classTeacherName: '',
  });
  const [studentSearchResults, setStudentSearchResults] = useState(null);
  const [examSearchForm, setExamSearchForm] = useState({
    classId: '',
    academicYear: '',
    scope: 'UPCOMING', // 'ALL' | 'UPCOMING' | 'CURRENT_YEAR'
  });
  const [examSearchResults, setExamSearchResults] = useState(null);
  const [studentExamSearchForm, setStudentExamSearchForm] = useState({
    studentName: '',
    className: '',
    section: '',
    upcomingOnly: 'true',
  });
  const [studentExamSearchResults, setStudentExamSearchResults] = useState(null);
  const [substitutionOverrides, setSubstitutionOverrides] = useState({});
  const [autoReconcileDryRun, setAutoReconcileDryRun] = useState(true);
  const [autoReconcileResult, setAutoReconcileResult] = useState(null);

  const [schoolForm, setSchoolForm] = useState({ name: '', code: '' });
  const [teacherForm, setTeacherForm] = useState(emptyTeacherForm);
  const [studentForm, setStudentForm] = useState(emptyStudentForm);
  const [parentForm, setParentForm] = useState(emptyParentForm);
  const [examForm, setExamForm] = useState(emptyExamForm);
  const [assignmentForm, setAssignmentForm] = useState(emptyAssignmentForm);

  const [editingTeacherId, setEditingTeacherId] = useState(null);
  const [editingStudentId, setEditingStudentId] = useState(null);
  const [editingParentId, setEditingParentId] = useState(null);
  const [editingExamId, setEditingExamId] = useState(null);

  useEffect(() => {
    let active = true;

    async function loadPortal() {
      try {
        setLoading(true);
        setError('');

        const [schoolResponse, teachersResponse, studentsResponse, parentsResponse, examsResponse, leavesResponse, substitutionsResponse, classesResponse] =
          await Promise.all([
            adminApi.getSchool(session.token),
            adminApi.getTeachers(session.token),
            adminApi.getStudents(session.token),
            adminApi.getParents(session.token),
            adminApi.getExams(session.token),
            adminApi.getTeacherLeaves(session.token).catch(() => []),
            adminApi.getTeacherSubstitutions(session.token).catch(() => []),
            adminApi.getClasses(session.token).catch(() => []),
          ]);

        if (!active) {
          return;
        }

        setSchool(schoolResponse);
        setTeachers(teachersResponse);
        setStudents(studentsResponse);
        setParents(parentsResponse);
        setExams(examsResponse);
        setTeacherLeaves(Array.isArray(leavesResponse) ? leavesResponse : []);
        setSubstitutions(Array.isArray(substitutionsResponse) ? substitutionsResponse : []);
        setClasses(Array.isArray(classesResponse) ? classesResponse : []);
        setSchoolForm({
          name: schoolResponse.name || '',
          code: schoolResponse.code || '',
        });
        setAssignmentForm((current) => ({
          studentId: current.studentId || String(studentsResponse[0]?.id || ''),
          parentId: current.parentId || String(parentsResponse[0]?.id || ''),
          teacherId: current.teacherId || String(teachersResponse[0]?.id || ''),
        }));
      } catch (loadError) {
        if (active) {
          setError(loadError.message);
        }
      } finally {
        if (active) {
          setLoading(false);
          setRefreshing(false);
        }
      }
    }

    loadPortal();

    return () => {
      active = false;
    };
  }, [session.token]);

  function updateForm(setter) {
    return (event) => {
      const { name, value } = event.target;
      setter((current) => ({
        ...current,
        [name]: value,
      }));
    };
  }

  async function refreshAll() {
    try {
      setRefreshing(true);
      setError('');

      const [schoolResponse, teachersResponse, studentsResponse, parentsResponse, examsResponse, leavesResponse, substitutionsResponse, classesResponse] =
        await Promise.all([
          adminApi.getSchool(session.token),
          adminApi.getTeachers(session.token),
          adminApi.getStudents(session.token),
          adminApi.getParents(session.token),
          adminApi.getExams(session.token),
          adminApi.getTeacherLeaves(session.token).catch(() => []),
          adminApi.getTeacherSubstitutions(session.token).catch(() => []),
          adminApi.getClasses(session.token).catch(() => []),
        ]);

      setSchool(schoolResponse);
      setTeachers(teachersResponse);
      setStudents(studentsResponse);
      setParents(parentsResponse);
      setExams(examsResponse);
      setTeacherLeaves(Array.isArray(leavesResponse) ? leavesResponse : []);
      setSubstitutions(Array.isArray(substitutionsResponse) ? substitutionsResponse : []);
      setClasses(Array.isArray(classesResponse) ? classesResponse : []);
      setSchoolForm({
        name: schoolResponse.name || '',
        code: schoolResponse.code || '',
      });
    } catch (refreshError) {
      setError(refreshError.message);
    } finally {
      setRefreshing(false);
    }
  }

  function clearEntityFeedback() {
    setError('');
    setMessage('');
  }

  async function handleSchoolSave(event) {
    event.preventDefault();
    clearEntityFeedback();

    try {
      const updated = await adminApi.updateSchool(session.token, schoolForm);
      setSchool(updated);
      setMessage('School profile updated successfully.');
    } catch (saveError) {
      setError(saveError.message);
    }
  }

  async function handleTeacherSubmit(event) {
    event.preventDefault();
    clearEntityFeedback();

    try {
      if (editingTeacherId) {
        await adminApi.updateTeacher(session.token, editingTeacherId, teacherForm);
        setMessage('Teacher updated successfully.');
      } else {
        await adminApi.createTeacher(session.token, teacherForm);
        setMessage('Teacher created successfully.');
      }

      setTeacherForm(emptyTeacherForm);
      setEditingTeacherId(null);
      await refreshAll();
    } catch (submitError) {
      setError(submitError.message);
    }
  }

  async function handleStudentSubmit(event) {
    event.preventDefault();
    clearEntityFeedback();

    try {
      if (editingStudentId) {
        await adminApi.updateStudent(session.token, editingStudentId, studentForm);
        setMessage('Student updated successfully.');
      } else {
        await adminApi.createStudent(session.token, studentForm);
        setMessage('Student created successfully.');
      }

      setStudentForm(emptyStudentForm);
      setEditingStudentId(null);
      await refreshAll();
    } catch (submitError) {
      setError(submitError.message);
    }
  }

  async function handleParentSubmit(event) {
    event.preventDefault();
    clearEntityFeedback();

    try {
      if (editingParentId) {
        await adminApi.updateParent(session.token, editingParentId, parentForm);
        setMessage('Parent updated successfully.');
      } else {
        await adminApi.createParent(session.token, parentForm);
        setMessage('Parent created successfully.');
      }

      setParentForm(emptyParentForm);
      setEditingParentId(null);
      await refreshAll();
    } catch (submitError) {
      setError(submitError.message);
    }
  }

  async function handleExamSubmit(event) {
    event.preventDefault();
    clearEntityFeedback();

    try {
      const payload = {
        ...examForm,
        maxScore: Number(examForm.maxScore),
      };

      if (editingExamId) {
        await adminApi.updateExam(session.token, editingExamId, payload);
        setMessage('Exam updated successfully.');
      } else {
        await adminApi.createExam(session.token, payload);
        setMessage('Exam created successfully.');
      }

      setExamForm(emptyExamForm);
      setEditingExamId(null);
      await refreshAll();
    } catch (submitError) {
      setError(submitError.message);
    }
  }

  async function handleAssignParent(event) {
    event.preventDefault();
    clearEntityFeedback();

    try {
      await adminApi.assignParentToStudent(
        session.token,
        Number(assignmentForm.studentId),
        Number(assignmentForm.parentId),
      );
      setMessage('Parent linked to student successfully.');
      await refreshAll();
    } catch (assignError) {
      setError(assignError.message);
    }
  }

  function startTeacherEdit(teacher) {
    setActiveSection('teachers');
    setEditingTeacherId(teacher.id);
    setTeacherForm({
      name: teacher.name,
      email: teacher.email,
      subject: teacher.subject,
      username: '',
      password: '',
    });
  }

  function startStudentEdit(student) {
    setActiveSection('students');
    setEditingStudentId(student.id);
    setStudentForm({
      name: student.name,
      email: student.email,
      gradeLevel: student.gradeLevel,
      username: '',
      password: '',
    });
  }

  function startParentEdit(parent) {
    setActiveSection('parents');
    setEditingParentId(parent.id);
    setParentForm({
      name: parent.name,
      email: parent.email,
      phoneNumber: parent.phoneNumber,
      username: '',
      password: '',
    });
  }

  function startExamEdit(exam) {
    setActiveSection('exams');
    setEditingExamId(exam.id);
    setExamForm({
      title: exam.title,
      subject: exam.subject,
      examDate: exam.examDate,
      maxScore: String(exam.maxScore),
    });
  }

  // Hooks MUST be called in the same order on every render. Keep all
  // `useMemo` calls above any conditional early return below.
  const classOptions = useMemo(
    () => [
      { value: '', label: 'All classes' },
      ...classes.map((cls) => ({
        value: String(cls.id),
        label: `${cls.className || cls.name || 'Class ' + cls.id}${cls.section ? ' • ' + cls.section : ''}`,
      })),
    ],
    [classes],
  );

  const classOptionsForForm = useMemo(
    () => [
      { value: '', label: 'Select class' },
      ...classes.map((cls) => ({
        value: String(cls.id),
        label: `${cls.className || cls.name || 'Class ' + cls.id}${cls.section ? ' • ' + cls.section : ''}`,
      })),
    ],
    [classes],
  );

  const filteredSubstitutions = useMemo(() => {
    const timeBucketFor = (row) => {
      const t = row?.startTime || '';
      const hour = Number(String(t).slice(0, 2));
      if (!Number.isFinite(hour)) return 'UNKNOWN';
      if (hour < 12) return 'MORNING';
      if (hour < 15) return 'MIDDAY';
      return 'AFTERNOON';
    };
    return substitutions.filter((row) => {
      if (substitutionFilters.classId) {
        const rowClassId = String(row.classId ?? row.class?.id ?? '');
        if (rowClassId !== substitutionFilters.classId) return false;
      }
      if (substitutionFilters.timeOfDay) {
        if (timeBucketFor(row) !== substitutionFilters.timeOfDay) return false;
      }
      return true;
    });
  }, [substitutions, substitutionFilters]);

  if (loading) {
    return <div className="loading-state">Loading admin workspace...</div>;
  }

  const upcomingExam = exams[0];
  const pendingLeaves = teacherLeaves.filter(
    (leave) => (leave.status || 'PENDING').toUpperCase() === 'PENDING',
  );

  async function handleLeaveAction(leaveRequestId, action) {
    clearEntityFeedback();
    try {
      await adminApi.updateTeacherLeaveStatus(session.token, leaveRequestId, { action });
      setMessage(`Leave request ${action === 'APPROVE' ? 'approved' : 'rejected'}.`);
      await refreshAll();
    } catch (actionError) {
      setError(actionError.message);
    }
  }

  async function handleStudentSearch(event) {
    event.preventDefault();
    clearEntityFeedback();
    try {
      const results = await adminApi.searchStudents(session.token, studentSearchForm);
      setStudentSearchResults(Array.isArray(results) ? results : []);
      setMessage(`Student search returned ${Array.isArray(results) ? results.length : 0} result(s).`);
    } catch (searchError) {
      setError(searchError.message);
    }
  }

  async function handleExamSearch(event) {
    event.preventDefault();
    clearEntityFeedback();
    try {
      // Translate a single user-facing "scope" choice into the backend's
      // two-flag filter (upcomingOnly + currentYearOnly) so admins don't
      // have to reason about the two separate booleans.
      const scope = examSearchForm.scope;
      const query = {
        classId: examSearchForm.classId || undefined,
        academicYear: examSearchForm.academicYear || undefined,
        upcomingOnly: scope === 'UPCOMING' ? 'true' : 'false',
        currentYearOnly: scope === 'CURRENT_YEAR' ? 'true' : 'false',
      };
      const results = await adminApi.searchExams(session.token, query);
      setExamSearchResults(Array.isArray(results) ? results : []);
      setMessage(`Exam search returned ${Array.isArray(results) ? results.length : 0} result(s).`);
    } catch (searchError) {
      setError(searchError.message);
    }
  }

  async function handleParentSearch(event) {
    event.preventDefault();
    clearEntityFeedback();
    try {
      // Re-use the richer student search endpoint to locate students whose
      // parents we want to contact. Then project each unique parent so the
      // admin sees name, phone, email, and which child matched.
      const students = await adminApi.searchStudents(session.token, {
        name: parentSearchForm.studentName || undefined,
        className: parentSearchForm.className || undefined,
        section: parentSearchForm.section || undefined,
      });
      const matches = Array.isArray(students) ? students : [];
      const parentById = new Map();
      matches.forEach((student) => {
        const linked = parents.find(
          (parent) =>
            (parent.id && student.parentId && parent.id === student.parentId) ||
            (parent.name && student.parentName && parent.name === student.parentName),
        );
        if (linked) {
          const existing = parentById.get(linked.id) || { ...linked, matchedChildren: [] };
          existing.matchedChildren.push(
            `${student.name}${student.className ? ' • ' + student.className : ''}${student.section ? ' / ' + student.section : ''}`,
          );
          parentById.set(linked.id, existing);
        } else if (student.parentName) {
          // No full parent record available — still show what we know.
          const key = `__shadow__${student.parentName}`;
          const existing = parentById.get(key) || {
            id: key,
            name: student.parentName,
            email: student.parentEmail || '',
            phoneNumber: student.parentPhone || '',
            matchedChildren: [],
          };
          existing.matchedChildren.push(
            `${student.name}${student.className ? ' • ' + student.className : ''}${student.section ? ' / ' + student.section : ''}`,
          );
          parentById.set(key, existing);
        }
      });
      const results = Array.from(parentById.values());
      setParentSearchResults(results);
      setMessage(
        `Parent search returned ${results.length} parent(s) across ${matches.length} matching student(s).`,
      );
    } catch (searchError) {
      setError(searchError.message);
    }
  }

  async function handleCreateTeacherClassAssignment(event) {
    event.preventDefault();
    clearEntityFeedback();
    try {
      await adminApi.createTeacherAssignment(session.token, {
        teacherId: Number(teacherClassForm.teacherId),
        classId: Number(teacherClassForm.classId),
        subjectName: teacherClassForm.subjectName,
      });
      setMessage('Teacher linked to class successfully. Students in this class now have this teacher.');
      setTeacherClassForm({ teacherId: '', classId: '', subjectName: '' });
      await refreshAll();
    } catch (assignError) {
      setError(assignError.message);
    }
  }

  async function handleStudentExamSearch(event) {
    event.preventDefault();
    clearEntityFeedback();
    try {
      const results = await adminApi.searchStudentExamSchedule(session.token, studentExamSearchForm);
      setStudentExamSearchResults(Array.isArray(results) ? results : []);
      setMessage(`Student exam schedule returned ${Array.isArray(results) ? results.length : 0} result(s).`);
    } catch (searchError) {
      setError(searchError.message);
    }
  }

  async function handleOverrideSubstitution(substitutionId) {
    clearEntityFeedback();
    const teacherId = substitutionOverrides[substitutionId];
    if (!teacherId) {
      setError('Select a substitute teacher first.');
      return;
    }
    try {
      await adminApi.overrideTeacherSubstitution(session.token, substitutionId, {
        substituteTeacherId: Number(teacherId),
      });
      setMessage('Substitute teacher updated.');
      await refreshAll();
    } catch (overrideError) {
      setError(overrideError.message);
    }
  }

  async function handleAutoReconcile() {
    clearEntityFeedback();
    try {
      const result = await adminApi.autoReconcileTeacherAssignments(session.token, {
        dryRun: autoReconcileDryRun,
      });
      setAutoReconcileResult(result);
      setMessage(
        autoReconcileDryRun
          ? 'Auto-reconcile dry run completed — review the preview before applying.'
          : 'Teacher assignments reconciled.',
      );
      if (!autoReconcileDryRun) {
        await refreshAll();
      }
    } catch (reconcileError) {
      setError(reconcileError.message);
    }
  }

  return (
    <div className="portal-page">
      <header className="page-hero">
        <div>
          <p className="eyebrow">Admin Workspace</p>
          <h1>Manage your entire school operation from one place.</h1>
          <p className="page-hero__copy">
            This workspace supports every admin backend API, including school updates, user creation,
            exam management, and relationship assignments.
          </p>
        </div>
        <button type="button" className="button button--ghost" onClick={refreshAll} disabled={refreshing}>
          {refreshing ? 'Refreshing...' : 'Refresh data'}
        </button>
      </header>

      <div className="page-nav">
        {sections.map((section) => (
          <button
            key={section.id}
            type="button"
            className={activeSection === section.id ? 'page-nav__button is-active' : 'page-nav__button'}
            onClick={() => setActiveSection(section.id)}
          >
            {section.label}
          </button>
        ))}
      </div>

      {error ? <div className="message-strip message-strip--error">{error}</div> : null}
      {message ? <div className="message-strip message-strip--success">{message}</div> : null}

      {activeSection === 'overview' ? (
        <div className="stack-lg">
          <div className="metric-grid">
            <MetricCard label="Teachers" value={teachers.length} helper="Total educators in your system." />
            <MetricCard label="Students" value={students.length} helper="Active student records available." />
            <MetricCard label="Parents" value={parents.length} helper="Parent accounts and linked children." />
            <MetricCard
              label="Upcoming exam"
              value={upcomingExam ? upcomingExam.title : 'No exam yet'}
              helper={upcomingExam ? `${formatDate(upcomingExam.examDate)} • ${upcomingExam.subject}` : 'Create the first exam schedule.'}
            />
            <MetricCard
              label="Pending leaves"
              value={pendingLeaves.length}
              helper={pendingLeaves.length ? 'Teacher leave requests awaiting action.' : 'No leave approvals needed right now.'}
            />
            <MetricCard
              label="Active substitutions"
              value={substitutions.length}
              helper={substitutions.length ? 'Teacher substitution slots tracked by the system.' : 'No substitutions currently scheduled.'}
            />
          </div>

          <SectionCard title="School snapshot" description="A quick operational view of the seeded or live school.">
            <div className="detail-grid">
              <div>
                <span className="detail-grid__label">School name</span>
                <strong>{school?.name}</strong>
              </div>
              <div>
                <span className="detail-grid__label">School code</span>
                <strong>{school?.code}</strong>
              </div>
              <div>
                <span className="detail-grid__label">Admin owner</span>
                <strong>{school?.adminName}</strong>
              </div>
              <div>
                <span className="detail-grid__label">Admin email</span>
                <strong>{school?.adminEmail}</strong>
              </div>
            </div>
          </SectionCard>

          <SectionCard title="Recently managed lists" description="Use edit actions to jump into an entity workflow.">
            <div className="split-grid">
              <DataTable
                columns={[
                  { key: 'name', label: 'Teacher' },
                  { key: 'email', label: 'Email' },
                  { key: 'subject', label: 'Subject' },
                ]}
                rows={teachers.slice(0, 5)}
                emptyMessage="No teachers yet."
                renderActions={(teacher) => (
                  <button type="button" className="button button--soft" onClick={() => startTeacherEdit(teacher)}>
                    Edit
                  </button>
                )}
              />

              <DataTable
                columns={[
                  { key: 'name', label: 'Student' },
                  { key: 'email', label: 'Email' },
                  { key: 'gradeLevel', label: 'Grade' },
                ]}
                rows={students.slice(0, 5)}
                emptyMessage="No students yet."
                renderActions={(student) => (
                  <button type="button" className="button button--soft" onClick={() => startStudentEdit(student)}>
                    Edit
                  </button>
                )}
              />
            </div>
          </SectionCard>
        </div>
      ) : null}

      {activeSection === 'school' ? (
        <SectionCard
          title="School profile"
          description="Maps to GET and PUT /api/admin/school."
        >
          <form className="form-stack" onSubmit={handleSchoolSave}>
            <div className="form-grid">
              <FormField
                label="School name"
                name="name"
                value={schoolForm.name}
                onChange={updateForm(setSchoolForm)}
                required
              />
              <FormField
                label="School code"
                name="code"
                value={schoolForm.code}
                onChange={updateForm(setSchoolForm)}
                required
              />
            </div>
            <button type="submit" className="button button--primary">
              Save school details
            </button>
          </form>
        </SectionCard>
      ) : null}

      {activeSection === 'teachers' ? (
        <div className="stack-lg">
          <SectionCard title="Teacher directory" description="Maps to GET /api/admin/teachers.">
            <DataTable
              columns={[
                { key: 'name', label: 'Name' },
                { key: 'email', label: 'Email' },
                { key: 'subject', label: 'Subject' },
              ]}
              rows={teachers}
              emptyMessage="No teachers found."
              renderActions={(teacher) => (
                <button type="button" className="button button--soft" onClick={() => startTeacherEdit(teacher)}>
                  Edit
                </button>
              )}
            />
          </SectionCard>

          <SectionCard
            title={editingTeacherId ? 'Update teacher' : 'Create teacher'}
            description="Maps to POST and PUT /api/admin/teachers."
          >
            <form className="form-stack" onSubmit={handleTeacherSubmit}>
              <div className="form-grid">
                <FormField label="Name" name="name" value={teacherForm.name} onChange={updateForm(setTeacherForm)} required />
                <FormField
                  label="Email"
                  name="email"
                  type="email"
                  value={teacherForm.email}
                  onChange={updateForm(setTeacherForm)}
                  required
                />
                <FormField
                  label="Subject"
                  name="subject"
                  value={teacherForm.subject}
                  onChange={updateForm(setTeacherForm)}
                  required
                />
                <FormField
                  label="Username"
                  name="username"
                  value={teacherForm.username}
                  onChange={updateForm(setTeacherForm)}
                  required={!editingTeacherId}
                  help={editingTeacherId ? 'Leave blank to keep the current username.' : undefined}
                />
                <FormField
                  label="Password"
                  name="password"
                  type="password"
                  value={teacherForm.password}
                  onChange={updateForm(setTeacherForm)}
                  required={!editingTeacherId}
                  help={editingTeacherId ? 'Leave blank to keep the current password.' : undefined}
                />
              </div>
              <div className="inline-actions">
                <button type="submit" className="button button--primary">
                  {editingTeacherId ? 'Update teacher' : 'Create teacher'}
                </button>
                {editingTeacherId ? (
                  <button
                    type="button"
                    className="button button--ghost"
                    onClick={() => {
                      setEditingTeacherId(null);
                      setTeacherForm(emptyTeacherForm);
                    }}
                  >
                    Cancel edit
                  </button>
                ) : null}
              </div>
            </form>
          </SectionCard>
        </div>
      ) : null}

      {activeSection === 'students' ? (
        <div className="stack-lg">
          <div className="page-nav">
            {[
              { id: 'search', label: 'Search directory' },
              { id: 'form', label: editingStudentId ? 'Edit student' : 'Create student' },
            ].map((tab) => (
              <button
                key={tab.id}
                type="button"
                className={studentsTab === tab.id ? 'page-nav__button is-active' : 'page-nav__button'}
                onClick={() => setStudentsTab(tab.id)}
              >
                {tab.label}
              </button>
            ))}
          </div>

          {studentsTab === 'search' ? (
            <SectionCard
              title="Search students"
              description="Search by student name first — expand filters for class, section, parent, or class teacher. Maps to GET /api/admin/students/search."
            >
              <form className="form-stack" onSubmit={handleStudentSearch}>
                <FormField
                  label="Student name"
                  name="name"
                  value={studentSearchForm.name}
                  onChange={updateForm(setStudentSearchForm)}
                  placeholder="e.g. Priya Sharma"
                />
                <details style={{ margin: 0 }}>
                  <summary style={{ cursor: 'pointer', color: '#4f46e5' }}>More filters</summary>
                  <div className="form-grid" style={{ marginTop: '0.75rem' }}>
                    <SelectField
                      label="Class"
                      name="className"
                      value={studentSearchForm.className}
                      onChange={updateForm(setStudentSearchForm)}
                      options={[
                        { value: '', label: 'Any class' },
                        ...classes.map((cls) => ({
                          value: cls.className || cls.name || '',
                          label: cls.className || cls.name || `Class ${cls.id}`,
                        })),
                      ]}
                    />
                    <FormField label="Section" name="section" value={studentSearchForm.section} onChange={updateForm(setStudentSearchForm)} />
                    <FormField label="Parent name" name="parentName" value={studentSearchForm.parentName} onChange={updateForm(setStudentSearchForm)} />
                    <FormField label="Class teacher name" name="classTeacherName" value={studentSearchForm.classTeacherName} onChange={updateForm(setStudentSearchForm)} />
                  </div>
                </details>
                <div className="inline-actions">
                  <button type="submit" className="button button--primary">Search</button>
                  <button
                    type="button"
                    className="button button--ghost"
                    onClick={() => {
                      setStudentSearchForm({ name: '', className: '', section: '', parentName: '', classTeacherName: '' });
                      setStudentSearchResults(null);
                    }}
                  >
                    Clear
                  </button>
                </div>
              </form>

              <div style={{ marginTop: '1rem' }}>
                <DataTable
                  columns={[
                    { key: 'name', label: 'Name' },
                    { key: 'email', label: 'Email' },
                    { key: 'gradeLevel', label: 'Grade' },
                    { key: 'className', label: 'Class' },
                    { key: 'section', label: 'Section' },
                    { key: 'parentName', label: 'Parent' },
                    { key: 'classTeacherName', label: 'Class teacher' },
                  ]}
                  rows={studentSearchResults ?? []}
                  emptyMessage={
                    studentSearchResults === null
                      ? 'Use the form above to find students. The directory is filter-driven to stay readable.'
                      : 'No students matched the filters.'
                  }
                  renderActions={(student) => (
                    <button
                      type="button"
                      className="button button--soft"
                      onClick={() => {
                        startStudentEdit(student);
                        setStudentsTab('form');
                      }}
                    >
                      Edit
                    </button>
                  )}
                />
              </div>
            </SectionCard>
          ) : null}

          {studentsTab === 'form' ? (
            <SectionCard
              title={editingStudentId ? 'Update student' : 'Create student'}
              description="Maps to POST and PUT /api/admin/students."
            >
              <form className="form-stack" onSubmit={handleStudentSubmit}>
                <div className="form-grid">
                  <FormField label="Name" name="name" value={studentForm.name} onChange={updateForm(setStudentForm)} required />
                  <FormField
                    label="Email"
                    name="email"
                    type="email"
                    value={studentForm.email}
                    onChange={updateForm(setStudentForm)}
                    required
                  />
                  <FormField
                    label="Grade level"
                    name="gradeLevel"
                    value={studentForm.gradeLevel}
                    onChange={updateForm(setStudentForm)}
                    required
                  />
                  <FormField
                    label="Username"
                    name="username"
                    value={studentForm.username}
                    onChange={updateForm(setStudentForm)}
                    required={!editingStudentId}
                    help={editingStudentId ? 'Leave blank to keep the current username.' : undefined}
                  />
                  <FormField
                    label="Password"
                    name="password"
                    type="password"
                    value={studentForm.password}
                    onChange={updateForm(setStudentForm)}
                    required={!editingStudentId}
                    help={editingStudentId ? 'Leave blank to keep the current password.' : undefined}
                  />
                </div>
                <div className="inline-actions">
                  <button type="submit" className="button button--primary">
                    {editingStudentId ? 'Update student' : 'Create student'}
                  </button>
                  {editingStudentId ? (
                    <button
                      type="button"
                      className="button button--ghost"
                      onClick={() => {
                        setEditingStudentId(null);
                        setStudentForm(emptyStudentForm);
                      }}
                    >
                      Cancel edit
                    </button>
                  ) : null}
                </div>
              </form>
            </SectionCard>
          ) : null}
        </div>
      ) : null}

      {activeSection === 'parents' ? (
        <div className="stack-lg">
          <div className="page-nav">
            {[
              { id: 'search', label: 'Find parent by student' },
              { id: 'form', label: editingParentId ? 'Edit parent' : 'Create parent' },
            ].map((tab) => (
              <button
                key={tab.id}
                type="button"
                className={parentsTab === tab.id ? 'page-nav__button is-active' : 'page-nav__button'}
                onClick={() => setParentsTab(tab.id)}
              >
                {tab.label}
              </button>
            ))}
          </div>

          {parentsTab === 'search' ? (
            <SectionCard
              title="Find a parent by their child"
              description="Enter the student's name, class, or section to look up the parent's contact details. Uses GET /api/admin/students/search to locate the child, then cross-references the parent directory."
            >
              <form className="form-stack" onSubmit={handleParentSearch}>
                <div className="form-grid">
                  <FormField label="Student name" name="studentName" value={parentSearchForm.studentName} onChange={updateForm(setParentSearchForm)} placeholder="e.g. Priya Sharma" />
                  <SelectField
                    label="Class"
                    name="className"
                    value={parentSearchForm.className}
                    onChange={updateForm(setParentSearchForm)}
                    options={[
                      { value: '', label: 'Any class' },
                      ...classes.map((cls) => ({
                        value: cls.className || cls.name || '',
                        label: cls.className || cls.name || `Class ${cls.id}`,
                      })),
                    ]}
                  />
                  <FormField label="Section" name="section" value={parentSearchForm.section} onChange={updateForm(setParentSearchForm)} />
                </div>
                <div className="inline-actions">
                  <button type="submit" className="button button--primary">Find parent</button>
                  <button
                    type="button"
                    className="button button--ghost"
                    onClick={() => {
                      setParentSearchForm({ studentName: '', className: '', section: '' });
                      setParentSearchResults(null);
                    }}
                  >
                    Clear
                  </button>
                </div>
              </form>

              <div style={{ marginTop: '1rem' }}>
                <DataTable
                  columns={[
                    { key: 'name', label: 'Parent' },
                    { key: 'phoneNumber', label: 'Phone', render: (p) => p.phoneNumber || '—' },
                    { key: 'email', label: 'Email', render: (p) => p.email || '—' },
                    {
                      key: 'matchedChildren',
                      label: 'Matched child(ren)',
                      render: (p) => (p.matchedChildren && p.matchedChildren.length ? p.matchedChildren.join('; ') : '—'),
                    },
                  ]}
                  rows={parentSearchResults ?? []}
                  emptyMessage={
                    parentSearchResults === null
                      ? 'Search above to surface parents linked to matching students.'
                      : 'No matching parents found for the given student filters.'
                  }
                  renderActions={(p) =>
                    typeof p.id === 'number' ? (
                      <button
                        type="button"
                        className="button button--soft"
                        onClick={() => {
                          startParentEdit(p);
                          setParentsTab('form');
                        }}
                      >
                        Edit
                      </button>
                    ) : (
                      <span className="empty-inline">Not in directory</span>
                    )
                  }
                />
              </div>
            </SectionCard>
          ) : null}

          {parentsTab === 'form' ? (
            <SectionCard
              title={editingParentId ? 'Update parent' : 'Create parent'}
              description="Maps to POST and PUT /api/admin/parents."
            >
              <form className="form-stack" onSubmit={handleParentSubmit}>
              <div className="form-grid">
                <FormField label="Name" name="name" value={parentForm.name} onChange={updateForm(setParentForm)} required />
                <FormField
                  label="Email"
                  name="email"
                  type="email"
                  value={parentForm.email}
                  onChange={updateForm(setParentForm)}
                  required
                />
                <FormField
                  label="Phone number"
                  name="phoneNumber"
                  value={parentForm.phoneNumber}
                  onChange={updateForm(setParentForm)}
                  required
                />
                <FormField
                  label="Username"
                  name="username"
                  value={parentForm.username}
                  onChange={updateForm(setParentForm)}
                  required={!editingParentId}
                  help={editingParentId ? 'Leave blank to keep the current username.' : undefined}
                />
                <FormField
                  label="Password"
                  name="password"
                  type="password"
                  value={parentForm.password}
                  onChange={updateForm(setParentForm)}
                  required={!editingParentId}
                  help={editingParentId ? 'Leave blank to keep the current password.' : undefined}
                />
              </div>
              <div className="inline-actions">
                <button type="submit" className="button button--primary">
                  {editingParentId ? 'Update parent' : 'Create parent'}
                </button>
                {editingParentId ? (
                  <button
                    type="button"
                    className="button button--ghost"
                    onClick={() => {
                      setEditingParentId(null);
                      setParentForm(emptyParentForm);
                    }}
                  >
                    Cancel edit
                  </button>
                ) : null}
              </div>
            </form>
          </SectionCard>
          ) : null}
        </div>
      ) : null}

      {activeSection === 'exams' ? (
        <div className="stack-lg">
          <div className="page-nav">
            {[
              { id: 'planner', label: 'Planner' },
              { id: 'search', label: 'Search exams' },
              { id: 'studentSearch', label: 'Student exam schedule' },
              { id: 'form', label: editingExamId ? 'Edit exam' : 'Create exam' },
            ].map((tab) => (
              <button
                key={tab.id}
                type="button"
                className={examsTab === tab.id ? 'page-nav__button is-active' : 'page-nav__button'}
                onClick={() => setExamsTab(tab.id)}
              >
                {tab.label}
              </button>
            ))}
          </div>

          {examsTab === 'planner' ? (
            <SectionCard title="Exam planner" description="Maps to GET /api/admin/exams.">
              <DataTable
                columns={[
                  { key: 'title', label: 'Title' },
                  { key: 'subject', label: 'Subject' },
                  { key: 'examDate', label: 'Exam date', render: (exam) => formatDate(exam.examDate) },
                  { key: 'maxScore', label: 'Max score' },
                ]}
                rows={exams}
                emptyMessage="No exams found."
                renderActions={(exam) => (
                  <button
                    type="button"
                    className="button button--soft"
                    onClick={() => {
                      startExamEdit(exam);
                      setExamsTab('form');
                    }}
                  >
                    Edit
                  </button>
                )}
              />
            </SectionCard>
          ) : null}

          {examsTab === 'search' ? (
            <SectionCard
              title="Search exams"
              description="Maps to GET /api/admin/exams/search. Use 'Time scope' to pick between all/upcoming/current-academic-year."
            >
              <form className="form-stack" onSubmit={handleExamSearch}>
                <div className="form-grid">
                  <SelectField
                    label="Class"
                    name="classId"
                    value={examSearchForm.classId}
                    onChange={updateForm(setExamSearchForm)}
                    options={classOptions}
                  />
                  <FormField
                    label="Academic year"
                    name="academicYear"
                    value={examSearchForm.academicYear}
                    onChange={updateForm(setExamSearchForm)}
                    placeholder="e.g. 2025-2026"
                  />
                  <SelectField
                    label="Time scope"
                    name="scope"
                    value={examSearchForm.scope}
                    onChange={updateForm(setExamSearchForm)}
                    options={[
                      { value: 'ALL', label: 'All exams (past & future)' },
                      { value: 'UPCOMING', label: 'Upcoming only (from today)' },
                      { value: 'CURRENT_YEAR', label: "Current academic year" },
                    ]}
                    help="Upcoming = dates >= today (regardless of year). Current academic year = exams tagged to the current session, past or future."
                  />
                </div>
                <div className="inline-actions">
                  <button type="submit" className="button button--primary">Search exams</button>
                  <button
                    type="button"
                    className="button button--ghost"
                    onClick={() => {
                      setExamSearchForm({ classId: '', academicYear: '', scope: 'UPCOMING' });
                      setExamSearchResults(null);
                    }}
                  >
                    Clear
                  </button>
                </div>
              </form>
              {examSearchResults ? (
                <div style={{ marginTop: '1rem' }}>
                  <DataTable
                    columns={[
                      { key: 'title', label: 'Title' },
                      { key: 'subject', label: 'Subject' },
                      { key: 'className', label: 'Class' },
                      { key: 'examDate', label: 'Exam date', render: (exam) => formatDate(exam.examDate) },
                      { key: 'academicYear', label: 'Academic year' },
                      { key: 'maxScore', label: 'Max score' },
                    ]}
                    rows={examSearchResults}
                    emptyMessage="No exams matched the filters."
                  />
                </div>
              ) : null}
            </SectionCard>
          ) : null}

          {examsTab === 'studentSearch' ? (
            <SectionCard
              title="Student exam schedule"
              description="Find the upcoming exams for a specific student. Maps to GET /api/admin/exams/student-search."
            >
              <form className="form-stack" onSubmit={handleStudentExamSearch}>
                <div className="form-grid">
                  <FormField label="Student name" name="studentName" value={studentExamSearchForm.studentName} onChange={updateForm(setStudentExamSearchForm)} />
                  <SelectField
                    label="Class"
                    name="className"
                    value={studentExamSearchForm.className}
                    onChange={updateForm(setStudentExamSearchForm)}
                    options={[
                      { value: '', label: 'Any class' },
                      ...classes.map((cls) => ({
                        value: cls.className || cls.name || '',
                        label: cls.className || cls.name || `Class ${cls.id}`,
                      })),
                    ]}
                  />
                  <FormField label="Section" name="section" value={studentExamSearchForm.section} onChange={updateForm(setStudentExamSearchForm)} />
                  <SelectField
                    label="Upcoming only"
                    name="upcomingOnly"
                    value={studentExamSearchForm.upcomingOnly}
                    onChange={updateForm(setStudentExamSearchForm)}
                    options={[{ value: 'true', label: 'Yes' }, { value: 'false', label: 'No' }]}
                  />
                </div>
                <div className="inline-actions">
                  <button type="submit" className="button button--primary">Search student exams</button>
                  <button
                    type="button"
                    className="button button--ghost"
                    onClick={() => {
                      setStudentExamSearchForm({ studentName: '', className: '', section: '', upcomingOnly: 'true' });
                      setStudentExamSearchResults(null);
                    }}
                  >
                    Clear
                  </button>
                </div>
              </form>
              {studentExamSearchResults ? (
                <div style={{ marginTop: '1rem' }}>
                  <DataTable
                    columns={[
                      { key: 'studentName', label: 'Student' },
                      { key: 'className', label: 'Class' },
                      { key: 'section', label: 'Section' },
                      { key: 'examTitle', label: 'Exam', render: (row) => row.examTitle || row.title },
                      { key: 'subject', label: 'Subject' },
                      { key: 'examDate', label: 'Exam date', render: (row) => formatDate(row.examDate) },
                    ]}
                    rows={studentExamSearchResults}
                    emptyMessage="No schedule matched the filters."
                  />
                </div>
              ) : null}
            </SectionCard>
          ) : null}

          {examsTab === 'form' ? (
            <SectionCard
              title={editingExamId ? 'Update exam' : 'Create exam'}
              description="Maps to POST and PUT /api/admin/exams."
            >
              <form className="form-stack" onSubmit={handleExamSubmit}>
                <div className="form-grid">
                  <FormField label="Title" name="title" value={examForm.title} onChange={updateForm(setExamForm)} required />
                  <FormField
                    label="Subject"
                    name="subject"
                    value={examForm.subject}
                    onChange={updateForm(setExamForm)}
                    required
                  />
                  <FormField
                    label="Exam date"
                    name="examDate"
                    type="date"
                    value={examForm.examDate}
                    onChange={updateForm(setExamForm)}
                    required
                  />
                  <FormField
                    label="Max score"
                    name="maxScore"
                    type="number"
                    value={examForm.maxScore}
                    onChange={updateForm(setExamForm)}
                    required
                  />
                </div>
                <div className="inline-actions">
                  <button type="submit" className="button button--primary">
                    {editingExamId ? 'Update exam' : 'Create exam'}
                  </button>
                  {editingExamId ? (
                    <button
                      type="button"
                      className="button button--ghost"
                      onClick={() => {
                        setEditingExamId(null);
                        setExamForm(emptyExamForm);
                      }}
                    >
                      Cancel edit
                    </button>
                  ) : null}
                </div>
              </form>
            </SectionCard>
          ) : null}
        </div>
      ) : null}

      {activeSection === 'assignments' ? (
        <div className="stack-lg">
          <div className="split-grid split-grid--equal">
          <SectionCard
            title="Assign parent to student"
            description="Maps to POST /api/admin/students/{studentId}/parents/{parentId}."
          >
            <form className="form-stack" onSubmit={handleAssignParent}>
              <SelectField
                label="Student"
                name="studentId"
                value={assignmentForm.studentId}
                onChange={updateForm(setAssignmentForm)}
                options={[
                  { value: '', label: 'Select student' },
                  ...students.map((student) => ({ value: String(student.id), label: `${student.name} • ${student.gradeLevel}` })),
                ]}
                required
              />
              <SelectField
                label="Parent"
                name="parentId"
                value={assignmentForm.parentId}
                onChange={updateForm(setAssignmentForm)}
                options={[
                  { value: '', label: 'Select parent' },
                  ...parents.map((parent) => ({ value: String(parent.id), label: parent.name })),
                ]}
                required
              />
              <button type="submit" className="button button--primary">
                Assign parent
              </button>
            </form>
          </SectionCard>

          <SectionCard
            title="Link teacher to a class"
            description="Maps to POST /api/admin/teacher-assignments. Adds a teacher ⇆ class ⇆ subject row so every student in that class sees this teacher for that subject. This is how teachers are indirectly linked to students — the backend does not expose a direct student↔teacher endpoint."
          >
            <form className="form-stack" onSubmit={handleCreateTeacherClassAssignment}>
              <SelectField
                label="Teacher"
                name="teacherId"
                value={teacherClassForm.teacherId}
                onChange={updateForm(setTeacherClassForm)}
                options={[
                  { value: '', label: 'Select teacher' },
                  ...teachers.map((teacher) => ({
                    value: String(teacher.id),
                    label: `${teacher.name} • ${teacher.subject || 'N/A'}`,
                  })),
                ]}
                required
              />
              <SelectField
                label="Class"
                name="classId"
                value={teacherClassForm.classId}
                onChange={updateForm(setTeacherClassForm)}
                options={classOptionsForForm}
                required
              />
              <FormField
                label="Subject name"
                name="subjectName"
                value={teacherClassForm.subjectName}
                onChange={updateForm(setTeacherClassForm)}
                placeholder="e.g. Mathematics"
                required
              />
              <button type="submit" className="button button--primary">
                Link teacher to class
              </button>
            </form>
          </SectionCard>
        </div>

          <SectionCard
            title="Auto-reconcile teacher assignments"
            description="Maps to POST /api/admin/teacher-assignments/auto-reconcile."
          >
            <div className="form-stack">
              <p className="empty-inline" style={{ margin: 0 }}>
                <strong>What this does:</strong> Scans every teacher-class-subject assignment and
                fixes the common drift problems — removing rows where the teacher or class was
                deleted, merging duplicates, and filling in missing subject links so
                timetables and student views stay consistent. Run the <em>dry run</em> first to
                see the change preview, then <em>apply</em> when you're happy.
              </p>
              <SelectField
                label="Mode"
                name="autoReconcileDryRun"
                value={String(autoReconcileDryRun)}
                onChange={(event) => setAutoReconcileDryRun(event.target.value === 'true')}
                options={[
                  { value: 'true', label: 'Dry run (preview only)' },
                  { value: 'false', label: 'Apply changes' },
                ]}
              />
              <button type="button" className="button button--primary" onClick={handleAutoReconcile}>
                {autoReconcileDryRun ? 'Run dry-run reconcile' : 'Apply reconcile now'}
              </button>
              {autoReconcileResult ? (
                <pre
                  className="empty-state"
                  style={{ whiteSpace: 'pre-wrap', maxHeight: 280, overflow: 'auto' }}
                >
                  {JSON.stringify(autoReconcileResult, null, 2)}
                </pre>
              ) : null}
            </div>
          </SectionCard>
        </div>
      ) : null}

      {activeSection === 'substitutions' ? (
        <SectionCard
          title="Teacher substitutions"
          description="Maps to GET /api/admin/teacher-substitutions and PUT /api/admin/teacher-substitutions/{id}. Filter by class and time of day to keep the list short."
        >
          <div className="form-grid" style={{ marginBottom: '1rem' }}>
            <SelectField
              label="Class"
              name="classId"
              value={substitutionFilters.classId}
              onChange={(event) =>
                setSubstitutionFilters((current) => ({ ...current, classId: event.target.value }))
              }
              options={classOptions}
            />
            <SelectField
              label="Time of day"
              name="timeOfDay"
              value={substitutionFilters.timeOfDay}
              onChange={(event) =>
                setSubstitutionFilters((current) => ({ ...current, timeOfDay: event.target.value }))
              }
              options={[
                { value: '', label: 'Any time' },
                { value: 'MORNING', label: 'Morning (before 12:00)' },
                { value: 'MIDDAY', label: 'Midday (12:00 – 15:00)' },
                { value: 'AFTERNOON', label: 'Afternoon (15:00 onwards)' },
              ]}
            />
          </div>
          <p className="empty-inline" style={{ margin: '0 0 0.75rem' }}>
            Showing {filteredSubstitutions.length} of {substitutions.length} substitution(s).
          </p>
          <DataTable
            columns={[
              {
                key: 'date',
                label: 'Date',
                render: (row) => formatDate(row.date || row.substitutionDate || row.effectiveDate),
              },
              {
                key: 'originalTeacherName',
                label: 'Original teacher',
                render: (row) => row.originalTeacherName || row.absentTeacherName || `#${row.originalTeacherId ?? '-'}`,
              },
              {
                key: 'substituteTeacherName',
                label: 'Substitute',
                render: (row) => row.substituteTeacherName || `#${row.substituteTeacherId ?? '-'}`,
              },
              {
                key: 'periodLabel',
                label: 'Period',
                render: (row) => row.periodLabel || `${row.startTime || ''}${row.endTime ? ' - ' + row.endTime : ''}`.trim() || '—',
              },
              { key: 'className', label: 'Class', render: (row) => row.className || '—' },
              { key: 'classroomNumber', label: 'Room', render: (row) => row.classroomNumber || '—' },
              {
                key: 'status',
                label: 'Status',
                render: (row) => <StatusBadge value={row.status || 'SCHEDULED'} tone={row.status === 'OVERRIDDEN' ? 'info' : 'neutral'} />,
              },
            ]}
            rows={filteredSubstitutions}
            emptyMessage="No teacher substitutions on record."
            renderActions={(row) => (
              <div className="inline-actions" style={{ flexWrap: 'wrap' }}>
                <select
                  className="field__input"
                  value={substitutionOverrides[row.id] ?? String(row.substituteTeacherId || '')}
                  onChange={(event) =>
                    setSubstitutionOverrides((current) => ({
                      ...current,
                      [row.id]: event.target.value,
                    }))
                  }
                  style={{ minWidth: 160 }}
                >
                  <option value="">Select substitute</option>
                  {teachers.map((teacher) => (
                    <option key={teacher.id} value={String(teacher.id)}>
                      {teacher.name} • {teacher.subject || 'N/A'}
                    </option>
                  ))}
                </select>
                <button
                  type="button"
                  className="button button--soft"
                  onClick={() => handleOverrideSubstitution(row.id)}
                >
                  Override
                </button>
              </div>
            )}
          />
        </SectionCard>
      ) : null}

      {activeSection === 'leaves' ? (
        <SectionCard
          title="Teacher leave requests"
          description="Maps to GET and PUT /api/admin/teacher-leaves."
        >
          <DataTable
            columns={[
              { key: 'teacherName', label: 'Teacher', render: (leave) => leave.teacherName || leave.teacher?.name || `#${leave.teacherId ?? '-'}` },
              { key: 'leaveDate', label: 'Date', render: (leave) => formatDate(leave.leaveDate) },
              { key: 'reason', label: 'Reason' },
              {
                key: 'status',
                label: 'Status',
                render: (leave) => (
                  <StatusBadge
                    value={leave.status || 'PENDING'}
                    tone={
                      (leave.status || 'PENDING').toUpperCase() === 'APPROVED'
                        ? 'success'
                        : (leave.status || 'PENDING').toUpperCase() === 'REJECTED'
                        ? 'warn'
                        : 'info'
                    }
                  />
                ),
              },
            ]}
            rows={teacherLeaves}
            emptyMessage="No teacher leave requests on file."
            renderActions={(leave) => {
              const status = (leave.status || 'PENDING').toUpperCase();
              if (status !== 'PENDING') {
                return <span className="empty-inline">Resolved</span>;
              }
              return (
                <div className="inline-actions">
                  <button
                    type="button"
                    className="button button--soft"
                    onClick={() => handleLeaveAction(leave.id, 'APPROVE')}
                  >
                    Approve
                  </button>
                  <button
                    type="button"
                    className="button button--ghost"
                    onClick={() => handleLeaveAction(leave.id, 'REJECT')}
                  >
                    Reject
                  </button>
                </div>
              );
            }}
          />
        </SectionCard>
      ) : null}

      {activeSection === 'operations' ? (
        <AdminOperationsPanel
          session={session}
          teachers={teachers}
          students={students}
          onDataChanged={refreshAll}
        />
      ) : null}
    </div>
  );
}
