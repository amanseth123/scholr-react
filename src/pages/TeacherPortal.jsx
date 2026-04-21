import { useEffect, useState } from 'react';
import DataTable from '../components/DataTable';
import { FormField, SelectField, TextAreaField } from '../components/FormField';
import MetricCard from '../components/MetricCard';
import SectionCard from '../components/SectionCard';
import StatusBadge from '../components/StatusBadge';
import { teacherApi } from '../lib/api';
import { formatDate } from '../lib/format';

const attendanceOptions = [
  { value: 'PRESENT', label: 'Present' },
  { value: 'ABSENT', label: 'Absent' },
];

const navItems = [
  { id: 'overview', label: 'Overview' },
  { id: 'attendance', label: 'Attendance' },
  { id: 'marks', label: 'Marks' },
  { id: 'students', label: 'Students' },
];

function today() {
  return new Date().toISOString().slice(0, 10);
}

export default function TeacherPortal({ session }) {
  const [activeSection, setActiveSection] = useState('overview');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [message, setMessage] = useState('');
  const [me, setMe] = useState(null);
  const [students, setStudents] = useState([]);
  const [lastStudentAttendance, setLastStudentAttendance] = useState(null);
  const [lastMarks, setLastMarks] = useState(null);

  const [studentAttendanceForm, setStudentAttendanceForm] = useState({
    studentId: '',
    attendanceDate: today(),
    status: 'PRESENT',
  });
  const [selfAttendanceForm, setSelfAttendanceForm] = useState({
    attendanceDate: today(),
    status: 'PRESENT',
  });
  const [marksForm, setMarksForm] = useState({
    studentId: '',
    examId: '',
    score: '',
    remarks: '',
  });

  useEffect(() => {
    let active = true;

    async function loadTeacherPortal() {
      try {
        setLoading(true);
        setError('');

        const [meResponse, studentsResponse] = await Promise.all([
          teacherApi.getMe(session.token),
          teacherApi.getStudents(session.token),
        ]);

        if (!active) {
          return;
        }

        setMe(meResponse);
        setStudents(studentsResponse);
        const firstStudentId = String(studentsResponse[0]?.id || '');
        setStudentAttendanceForm((current) => ({
          ...current,
          studentId: current.studentId || firstStudentId,
        }));
        setMarksForm((current) => ({
          ...current,
          studentId: current.studentId || firstStudentId,
        }));
      } catch (loadError) {
        if (active) {
          setError(loadError.message);
        }
      } finally {
        if (active) {
          setLoading(false);
        }
      }
    }

    loadTeacherPortal();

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

  async function refreshPortal() {
    try {
      const [meResponse, studentsResponse] = await Promise.all([
        teacherApi.getMe(session.token),
        teacherApi.getStudents(session.token),
      ]);
      setMe(meResponse);
      setStudents(studentsResponse);
    } catch (refreshError) {
      setError(refreshError.message);
    }
  }

  async function handleStudentAttendance(event) {
    event.preventDefault();
    setError('');
    setMessage('');

    try {
      const response = await teacherApi.markStudentAttendance(session.token, {
        ...studentAttendanceForm,
        studentId: Number(studentAttendanceForm.studentId),
      });
      setLastStudentAttendance(response);
      setMessage('Student attendance recorded successfully.');
      await refreshPortal();
    } catch (attendanceError) {
      setError(attendanceError.message);
    }
  }

  async function handleSelfAttendance(event) {
    event.preventDefault();
    setError('');
    setMessage('');

    try {
      await teacherApi.markSelfAttendance(session.token, selfAttendanceForm);
      setMessage('Self attendance recorded successfully.');
      await refreshPortal();
    } catch (attendanceError) {
      setError(attendanceError.message);
    }
  }

  async function handleMarks(event) {
    event.preventDefault();
    setError('');
    setMessage('');

    try {
      const response = await teacherApi.recordMarks(session.token, {
        ...marksForm,
        studentId: Number(marksForm.studentId),
        examId: Number(marksForm.examId),
        score: Number(marksForm.score),
      });
      setLastMarks(response);
      setMessage('Student marks recorded successfully.');
    } catch (marksError) {
      setError(marksError.message);
    }
  }

  if (loading) {
    return <div className="loading-state">Loading teacher workspace...</div>;
  }

  return (
    <div className="portal-page">
      <header className="page-hero">
        <div>
          <p className="eyebrow">Teacher Workspace</p>
          <h1>Keep the classroom workflow clear and fast.</h1>
          <p className="page-hero__copy">
            This area covers your teacher APIs for profile data, assigned students, attendance
            workflows, and marks submission.
          </p>
        </div>
        <button type="button" className="button button--ghost" onClick={refreshPortal}>
          Refresh data
        </button>
      </header>

      <div className="page-nav">
        {navItems.map((item) => (
          <button
            type="button"
            key={item.id}
            className={activeSection === item.id ? 'page-nav__button is-active' : 'page-nav__button'}
            onClick={() => setActiveSection(item.id)}
          >
            {item.label}
          </button>
        ))}
      </div>

      {error ? <div className="message-strip message-strip--error">{error}</div> : null}
      {message ? <div className="message-strip message-strip--success">{message}</div> : null}

      {activeSection === 'overview' ? (
        <div className="stack-lg">
          <div className="metric-grid">
            <MetricCard label="Subject" value={me?.teacher?.subject || 'Not set'} helper="Primary teaching subject." />
            <MetricCard label="Assigned students" value={students.length} helper="Students currently linked to you." />
            <MetricCard
              label="Attendance records"
              value={me?.attendanceRecords?.length || 0}
              helper="Your own attendance history from the backend."
            />
            <MetricCard
              label="Last self status"
              value={me?.attendanceRecords?.[0]?.status || 'No record'}
              helper={me?.attendanceRecords?.[0] ? formatDate(me.attendanceRecords[0].attendanceDate) : 'Mark your first day.'}
            />
          </div>

          <SectionCard title="Teacher profile" description="Maps to GET /api/teacher/me.">
            <div className="detail-grid">
              <div>
                <span className="detail-grid__label">Name</span>
                <strong>{me?.teacher?.name}</strong>
              </div>
              <div>
                <span className="detail-grid__label">Email</span>
                <strong>{me?.teacher?.email}</strong>
              </div>
              <div>
                <span className="detail-grid__label">Subject</span>
                <strong>{me?.teacher?.subject}</strong>
              </div>
              <div>
                <span className="detail-grid__label">Assigned students</span>
                <strong>{me?.assignedStudents?.length || 0}</strong>
              </div>
            </div>
          </SectionCard>

          <SectionCard title="Recent self attendance" description="Tracks POST /api/teacher/attendance/self results.">
            <DataTable
              columns={[
                { key: 'attendanceDate', label: 'Date', render: (entry) => formatDate(entry.attendanceDate) },
                { key: 'status', label: 'Status', render: (entry) => <StatusBadge value={entry.status} tone={entry.status === 'PRESENT' ? 'success' : 'warn'} /> },
              ]}
              rows={me?.attendanceRecords || []}
              emptyMessage="No self attendance records yet."
            />
          </SectionCard>
        </div>
      ) : null}

      {activeSection === 'attendance' ? (
        <div className="split-grid split-grid--equal">
          <SectionCard
            title="Mark student attendance"
            description="Maps to POST /api/teacher/attendance/students."
          >
            <form className="form-stack" onSubmit={handleStudentAttendance}>
              <SelectField
                label="Student"
                name="studentId"
                value={studentAttendanceForm.studentId}
                onChange={updateForm(setStudentAttendanceForm)}
                options={[
                  { value: '', label: 'Select student' },
                  ...students.map((student) => ({ value: String(student.id), label: `${student.name} • ${student.gradeLevel}` })),
                ]}
                required
              />
              <FormField
                label="Date"
                name="attendanceDate"
                type="date"
                value={studentAttendanceForm.attendanceDate}
                onChange={updateForm(setStudentAttendanceForm)}
                required
              />
              <SelectField
                label="Status"
                name="status"
                value={studentAttendanceForm.status}
                onChange={updateForm(setStudentAttendanceForm)}
                options={attendanceOptions}
                required
              />
              <button type="submit" className="button button--primary">
                Save student attendance
              </button>
            </form>

            {lastStudentAttendance ? (
              <div className="receipt-card">
                <h3>Latest student attendance</h3>
                <p>
                  {lastStudentAttendance.studentName} was marked{' '}
                  <strong>{lastStudentAttendance.status}</strong> on{' '}
                  {formatDate(lastStudentAttendance.attendanceDate)}.
                </p>
              </div>
            ) : null}
          </SectionCard>

          <SectionCard
            title="Mark your own attendance"
            description="Maps to POST /api/teacher/attendance/self."
          >
            <form className="form-stack" onSubmit={handleSelfAttendance}>
              <FormField
                label="Date"
                name="attendanceDate"
                type="date"
                value={selfAttendanceForm.attendanceDate}
                onChange={updateForm(setSelfAttendanceForm)}
                required
              />
              <SelectField
                label="Status"
                name="status"
                value={selfAttendanceForm.status}
                onChange={updateForm(setSelfAttendanceForm)}
                options={attendanceOptions}
                required
              />
              <button type="submit" className="button button--primary">
                Save self attendance
              </button>
            </form>
          </SectionCard>
        </div>
      ) : null}

      {activeSection === 'marks' ? (
        <SectionCard title="Record marks" description="Maps to POST /api/teacher/marks.">
          <form className="form-stack" onSubmit={handleMarks}>
            <div className="form-grid">
              <SelectField
                label="Student"
                name="studentId"
                value={marksForm.studentId}
                onChange={updateForm(setMarksForm)}
                options={[
                  { value: '', label: 'Select student' },
                  ...students.map((student) => ({ value: String(student.id), label: `${student.name} • ${student.gradeLevel}` })),
                ]}
                required
              />
              <FormField
                label="Exam ID"
                name="examId"
                type="number"
                value={marksForm.examId}
                onChange={updateForm(setMarksForm)}
                placeholder="Ask admin for the exam ID"
                required
                help="The backend does not expose a teacher exam-list API, so this uses direct exam IDs."
              />
              <FormField
                label="Score"
                name="score"
                type="number"
                value={marksForm.score}
                onChange={updateForm(setMarksForm)}
                required
              />
            </div>
            <TextAreaField
              label="Remarks"
              name="remarks"
              value={marksForm.remarks}
              onChange={updateForm(setMarksForm)}
              placeholder="Add context for the student and parent."
            />
            <button type="submit" className="button button--primary">
              Save marks
            </button>
          </form>

          {lastMarks ? (
            <div className="receipt-card">
              <h3>Latest marks entry</h3>
              <p>
                {lastMarks.studentName} scored {lastMarks.score} in {lastMarks.examTitle}. Remarks:{' '}
                {lastMarks.remarks || 'No remarks added.'}
              </p>
            </div>
          ) : null}
        </SectionCard>
      ) : null}

      {activeSection === 'students' ? (
        <SectionCard title="Assigned students" description="Maps to GET /api/teacher/students.">
          <DataTable
            columns={[
              { key: 'name', label: 'Name' },
              { key: 'email', label: 'Email' },
              { key: 'gradeLevel', label: 'Grade level' },
            ]}
            rows={students}
            emptyMessage="No students are assigned to you yet."
          />
        </SectionCard>
      ) : null}
    </div>
  );
}
