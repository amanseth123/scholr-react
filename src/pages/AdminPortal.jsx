import { useEffect, useState } from 'react';
import DataTable from '../components/DataTable';
import { FormField, SelectField } from '../components/FormField';
import MetricCard from '../components/MetricCard';
import SectionCard from '../components/SectionCard';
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

        const [schoolResponse, teachersResponse, studentsResponse, parentsResponse, examsResponse] =
          await Promise.all([
            adminApi.getSchool(session.token),
            adminApi.getTeachers(session.token),
            adminApi.getStudents(session.token),
            adminApi.getParents(session.token),
            adminApi.getExams(session.token),
          ]);

        if (!active) {
          return;
        }

        setSchool(schoolResponse);
        setTeachers(teachersResponse);
        setStudents(studentsResponse);
        setParents(parentsResponse);
        setExams(examsResponse);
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

      const [schoolResponse, teachersResponse, studentsResponse, parentsResponse, examsResponse] =
        await Promise.all([
          adminApi.getSchool(session.token),
          adminApi.getTeachers(session.token),
          adminApi.getStudents(session.token),
          adminApi.getParents(session.token),
          adminApi.getExams(session.token),
        ]);

      setSchool(schoolResponse);
      setTeachers(teachersResponse);
      setStudents(studentsResponse);
      setParents(parentsResponse);
      setExams(examsResponse);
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

  async function handleAssignTeacher(event) {
    event.preventDefault();
    clearEntityFeedback();

    try {
      await adminApi.assignTeacherToStudent(
        session.token,
        Number(assignmentForm.studentId),
        Number(assignmentForm.teacherId),
      );
      setMessage('Teacher linked to student successfully.');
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

  if (loading) {
    return <div className="loading-state">Loading admin workspace...</div>;
  }

  const upcomingExam = exams[0];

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
          <SectionCard title="Student directory" description="Maps to GET /api/admin/students.">
            <DataTable
              columns={[
                { key: 'name', label: 'Name' },
                { key: 'email', label: 'Email' },
                { key: 'gradeLevel', label: 'Grade level' },
              ]}
              rows={students}
              emptyMessage="No students found."
              renderActions={(student) => (
                <button type="button" className="button button--soft" onClick={() => startStudentEdit(student)}>
                  Edit
                </button>
              )}
            />
          </SectionCard>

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
        </div>
      ) : null}

      {activeSection === 'parents' ? (
        <div className="stack-lg">
          <SectionCard title="Parent directory" description="Maps to GET /api/admin/parents.">
            <DataTable
              columns={[
                { key: 'name', label: 'Name' },
                { key: 'email', label: 'Email' },
                { key: 'phoneNumber', label: 'Phone' },
                {
                  key: 'children',
                  label: 'Children',
                  render: (parent) => (parent.children?.length ? parent.children.map((child) => child.name).join(', ') : 'Not linked'),
                },
              ]}
              rows={parents}
              emptyMessage="No parents found."
              renderActions={(parent) => (
                <button type="button" className="button button--soft" onClick={() => startParentEdit(parent)}>
                  Edit
                </button>
              )}
            />
          </SectionCard>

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
        </div>
      ) : null}

      {activeSection === 'exams' ? (
        <div className="stack-lg">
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
                <button type="button" className="button button--soft" onClick={() => startExamEdit(exam)}>
                  Edit
                </button>
              )}
            />
          </SectionCard>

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
        </div>
      ) : null}

      {activeSection === 'assignments' ? (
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
            title="Assign teacher to student"
            description="Maps to POST /api/admin/students/{studentId}/teachers/{teacherId}."
          >
            <form className="form-stack" onSubmit={handleAssignTeacher}>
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
                label="Teacher"
                name="teacherId"
                value={assignmentForm.teacherId}
                onChange={updateForm(setAssignmentForm)}
                options={[
                  { value: '', label: 'Select teacher' },
                  ...teachers.map((teacher) => ({ value: String(teacher.id), label: `${teacher.name} • ${teacher.subject}` })),
                ]}
                required
              />
              <button type="submit" className="button button--primary">
                Assign teacher
              </button>
            </form>
          </SectionCard>
        </div>
      ) : null}
    </div>
  );
}
