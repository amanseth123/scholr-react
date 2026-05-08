import { useEffect, useMemo, useState } from 'react';
import DataTable from '../components/DataTable';
import { FormField, SelectField, TextAreaField } from '../components/FormField';
import MetricCard from '../components/MetricCard';
import SectionCard from '../components/SectionCard';
import StatusBadge from '../components/StatusBadge';
import { teacherApi } from '../lib/api';
import { formatClassLabel, formatDate, formatDateTime, formatEnum, formatTime, joinList } from '../lib/format';

const attendanceOptions = [
  { value: 'PRESENT', label: 'Present' },
  { value: 'ABSENT', label: 'Absent' },
];

const navItems = [
  { id: 'overview', label: 'Overview' },
  { id: 'attendance', label: 'Attendance' },
  { id: 'marks', label: 'Marks' },
  { id: 'students', label: 'Students' },
  { id: 'schedule', label: 'Schedule' },
  { id: 'leaves', label: 'Leaves' },
  { id: 'notifications', label: 'Notifications' },
  { id: 'resources', label: 'Resources' },
];

const weekDays = [
  { value: 'MONDAY', label: 'Monday' },
  { value: 'TUESDAY', label: 'Tuesday' },
  { value: 'WEDNESDAY', label: 'Wednesday' },
  { value: 'THURSDAY', label: 'Thursday' },
  { value: 'FRIDAY', label: 'Friday' },
  { value: 'SATURDAY', label: 'Saturday' },
  { value: 'SUNDAY', label: 'Sunday' },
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
  const [schedule, setSchedule] = useState([]);
  const [leaves, setLeaves] = useState([]);
  const [notifications, setNotifications] = useState([]);
  const [downloads, setDownloads] = useState([]);
  const [lastStudentAttendance, setLastStudentAttendance] = useState(null);
  const [lastMarks, setLastMarks] = useState(null);
  const [studentSearchForm, setStudentSearchForm] = useState({
    name: '',
    className: '',
    section: '',
  });
  const [studentDetailsId, setStudentDetailsId] = useState('');
  const [studentDetails, setStudentDetails] = useState(null);

  const [studentAttendanceForm, setStudentAttendanceForm] = useState({
    studentId: '',
    attendanceDate: today(),
    status: 'PRESENT',
  });
  const [selfAttendanceForm, setSelfAttendanceForm] = useState({
    attendanceDate: today(),
    status: 'PRESENT',
  });
  const [classAttendanceForm, setClassAttendanceForm] = useState({
    classKey: '',
    attendanceDate: today(),
  });
  const [classAttendanceStatuses, setClassAttendanceStatuses] = useState({});
  const [marksForm, setMarksForm] = useState({
    studentId: '',
    examId: '',
    examAttended: 'true',
    score: '',
    remarks: '',
  });
  const [scheduleDay, setScheduleDay] = useState('MONDAY');
  const [leaveForm, setLeaveForm] = useState({
    leaveDate: today(),
    reason: '',
  });
  const [homeworkForm, setHomeworkForm] = useState({
    title: '',
    description: '',
    classId: '',
    subjectName: '',
    fileName: '',
    fileUrl: '',
    forParents: true,
  });
  const [busyAction, setBusyAction] = useState('');
  const [classAttendanceError, setClassAttendanceError] = useState('');
  const [homeworkErrors, setHomeworkErrors] = useState({
    classId: '',
    fileUrl: '',
  });


  const homeworkPreset = {
    title: 'Algebra Worksheet',
    description: 'Practice set for chapter 3',
    classId: '1',
    subjectName: 'Mathematics',
    fileName: 'algebra-worksheet.pdf',
    fileUrl: 'https://cdn.school.local/homework/algebra-worksheet.pdf',
    forParents: true,
  };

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

        const [scheduleResponse, leavesResponse, notificationsResponse, downloadsResponse] = await Promise.all([
          teacherApi.getSchedule(session.token, scheduleDay),
          teacherApi.getLeaves(session.token),
          teacherApi.getNotifications(session.token),
          teacherApi.getDownloads(session.token),
        ]);

        if (!active) {
          return;
        }

        setMe(meResponse);
        setStudents(studentsResponse);
        setSchedule(Array.isArray(scheduleResponse) ? scheduleResponse : []);
        setLeaves(Array.isArray(leavesResponse) ? leavesResponse : []);
        setNotifications(Array.isArray(notificationsResponse) ? notificationsResponse : []);
        setDownloads(Array.isArray(downloadsResponse) ? downloadsResponse : []);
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
  }, [scheduleDay, session.token]);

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
      const [meResponse, studentsResponse, scheduleResponse, leavesResponse, notificationsResponse, downloadsResponse] = await Promise.all([
        teacherApi.getMe(session.token),
        teacherApi.getStudents(session.token),
        teacherApi.getSchedule(session.token, scheduleDay),
        teacherApi.getLeaves(session.token),
        teacherApi.getNotifications(session.token),
        teacherApi.getDownloads(session.token),
      ]);
      setMe(meResponse);
      setStudents(studentsResponse);
      setSchedule(Array.isArray(scheduleResponse) ? scheduleResponse : []);
      setLeaves(Array.isArray(leavesResponse) ? leavesResponse : []);
      setNotifications(Array.isArray(notificationsResponse) ? notificationsResponse : []);
      setDownloads(Array.isArray(downloadsResponse) ? downloadsResponse : []);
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

  async function handleClassAttendance(event) {
    event.preventDefault();
    setError('');
    setMessage('');

    try {
      setBusyAction('classAttendance');
      setClassAttendanceError('');
      const rosterStudents = classRoster;

      if (!rosterStudents.length) {
        setClassAttendanceError('Select a class with at least one student to mark attendance.');
        return;
      }

      const attendanceItems = rosterStudents.map((student) => ({
        studentId: Number(student.id),
        status: classAttendanceStatuses[student.id] || 'PRESENT',
      }));

      const resolvedClassId = Number(rosterStudents[0].classId || 0);

      await teacherApi.markClassAttendance(session.token, {
        classId: resolvedClassId,
        attendanceDate: classAttendanceForm.attendanceDate,
        attendanceItems,
      });
      setMessage(`Class attendance saved for ${attendanceItems.length} student(s).`);
      await refreshPortal();
    } catch (classAttendanceError) {
      setError(classAttendanceError.message || 'Unable to submit class attendance.');
    } finally {
      setBusyAction('');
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
        examAttended: marksForm.examAttended === 'true',
        score:
          marksForm.examAttended === 'true' && marksForm.score !== ''
            ? Number(marksForm.score)
            : null,
      });
      setLastMarks(response);
      setMessage('Student marks recorded successfully.');
    } catch (marksError) {
      setError(marksError.message);
    }
  }

  async function handleStudentSearch(event) {
    event.preventDefault();
    setError('');
    try {
      const studentsResponse = await teacherApi.getStudents(session.token, studentSearchForm);
      setStudents(Array.isArray(studentsResponse) ? studentsResponse : []);
      setMessage('Student search applied.');
    } catch (searchError) {
      setError(searchError.message);
    }
  }

  async function handleStudentDetails(event) {
    event.preventDefault();
    setError('');
    try {
      const detailsResponse = await teacherApi.getStudentDetails(session.token, Number(studentDetailsId));
      setStudentDetails(detailsResponse);
    } catch (detailsError) {
      setError(detailsError.message);
    }
  }

  async function handleLeaveRequest(event) {
    event.preventDefault();
    setError('');
    setMessage('');
    try {
      setBusyAction('leave');
      await teacherApi.requestLeave(session.token, leaveForm);
      setMessage('Leave request sent successfully.');
      setLeaveForm({ leaveDate: today(), reason: '' });
      await refreshPortal();
    } catch (leaveError) {
      setError(leaveError.message);
    } finally {
      setBusyAction('');
    }
  }

  async function handleMarkNotificationRead(notificationId) {
    setError('');
    setMessage('');
    try {
      await teacherApi.markNotificationRead(session.token, notificationId);
      setMessage('Notification marked as read.');
      await refreshPortal();
    } catch (notificationError) {
      setError(notificationError.message);
    }
  }

  async function handleHomeworkCreate(event) {
    event.preventDefault();
    setError('');
    setMessage('');
    try {
      setBusyAction('homework');
      const nextErrors = { classId: '', fileUrl: '' };

      if (!homeworkForm.classId) {
        nextErrors.classId = 'Class ID is required.';
      }

      if (!homeworkForm.fileUrl || !/^(https?:|data:)/.test(homeworkForm.fileUrl)) {
        nextErrors.fileUrl = 'Use an http(s) URL or upload a file to generate one.';
      }

      setHomeworkErrors(nextErrors);

      if (nextErrors.classId || nextErrors.fileUrl) {
        return;
      }

      await teacherApi.createHomeworkDocument(session.token, {
        ...homeworkForm,
        classId: Number(homeworkForm.classId),
      });
      setMessage('Homework document published.');
      setHomeworkForm({
        title: '',
        description: '',
        classId: '',
        subjectName: '',
        fileName: '',
        fileUrl: '',
        forParents: true,
      });
      setHomeworkErrors({ classId: '', fileUrl: '' });
      await refreshPortal();
    } catch (homeworkError) {
      setError(homeworkError.message);
    } finally {
      setBusyAction('');
    }
  }

  async function handleHomeworkDelete(resourceId) {
    setError('');
    setMessage('');
    try {
      await teacherApi.deleteHomeworkDocument(session.token, resourceId);
      setMessage('Homework document deleted.');
      await refreshPortal();
    } catch (deleteError) {
      setError(deleteError.message);
    }
  }

  const unreadNotifications = useMemo(
    () => notifications.filter((notification) => !notification.readFlag).length,
    [notifications],
  );

  const classGroups = useMemo(() => {
    const map = new Map();
    students.forEach((student) => {
      const className = student.className || 'Unassigned class';
      const section = student.section || '';
      const classId = student.classId || `${className}|${section}`;
      const key = String(classId);
      if (!map.has(key)) {
        map.set(key, {
          key,
          classId: student.classId || null,
          className,
          section,
          label: `${className}${section ? ' • ' + section : ''}`,
          students: [],
        });
      }
      map.get(key).students.push(student);
    });
    return Array.from(map.values()).sort((a, b) => a.label.localeCompare(b.label));
  }, [students]);

  const classRoster = useMemo(() => {
    if (!classAttendanceForm.classKey) return [];
    return classGroups.find((group) => group.key === classAttendanceForm.classKey)?.students || [];
  }, [classGroups, classAttendanceForm.classKey]);

  // Seed default class selection once groups are available.
  useEffect(() => {
    if (!classAttendanceForm.classKey && classGroups.length) {
      const first = classGroups[0];
      setClassAttendanceForm((current) => ({ ...current, classKey: first.key }));
      setClassAttendanceStatuses(
        Object.fromEntries(first.students.map((student) => [student.id, 'PRESENT'])),
      );
    }
  }, [classGroups, classAttendanceForm.classKey]);

  function handleClassSelectionChange(event) {
    const classKey = event.target.value;
    const group = classGroups.find((item) => item.key === classKey);
    setClassAttendanceForm((current) => ({ ...current, classKey }));
    setClassAttendanceStatuses(
      group ? Object.fromEntries(group.students.map((student) => [student.id, 'PRESENT'])) : {},
    );
  }

  function setStudentStatus(studentId, status) {
    setClassAttendanceStatuses((current) => ({ ...current, [studentId]: status }));
  }

  function markAllStatus(status) {
    setClassAttendanceStatuses(
      Object.fromEntries(classRoster.map((student) => [student.id, status])),
    );
  }

  function handleHomeworkFilePick(event) {
    const file = event.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      setHomeworkForm((current) => ({
        ...current,
        fileName: file.name,
        fileUrl: typeof reader.result === 'string' ? reader.result : current.fileUrl,
      }));
      setHomeworkErrors((current) => ({ ...current, fileUrl: '' }));
    };
    reader.readAsDataURL(file);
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
            <MetricCard label="Subjects" value={joinList(me?.teacher?.subjects || [])} helper="Subjects mapped to this teacher profile." />
            <MetricCard label="Assigned students" value={students.length} helper="Students currently linked to you." />
            <MetricCard label="Assigned classes" value={me?.assignedClasses?.length || 0} helper="Classes the admin has mapped to you." />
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
            <MetricCard label="Phone number" value={me?.teacher?.phoneNumber || 'Not set'} helper="Contact number stored in the teacher account." />
            <MetricCard label="Unread alerts" value={unreadNotifications} helper="Teacher notifications pending read state." />
            <MetricCard label="Downloads" value={downloads.length} helper="Resources visible in teacher download center." />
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
                <span className="detail-grid__label">Phone number</span>
                <strong>{me?.teacher?.phoneNumber || 'Not set'}</strong>
              </div>
              <div>
                <span className="detail-grid__label">Subjects</span>
                <strong>{joinList(me?.teacher?.subjects || [])}</strong>
              </div>
              <div>
                <span className="detail-grid__label">Max class level</span>
                <strong>{me?.teacher?.maxClassLevel || 'Not set'}</strong>
              </div>
              <div>
                <span className="detail-grid__label">Assigned classes</span>
                <strong>{(me?.assignedClasses || []).map((schoolClass) => formatClassLabel(schoolClass)).join(', ') || 'No classes assigned yet'}</strong>
              </div>
              <div>
                <span className="detail-grid__label">Today's live schedule</span>
                <strong>{me?.todaysSchedule?.length || 0} slot(s)</strong>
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
                  ...students.map((student) => ({
                    value: String(student.id),
                    label: `${student.name} • ${formatClassLabel(student)}`,
                  })),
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
            title="Bulk class attendance"
            description="Maps to POST /api/teacher/attendance/classes."
          >
            <form className="form-stack" onSubmit={handleClassAttendance}>
              <div className="form-grid">
                <SelectField
                  label="Class"
                  name="classKey"
                  value={classAttendanceForm.classKey}
                  onChange={handleClassSelectionChange}
                  options={[
                    { value: '', label: 'Select a class' },
                    ...classGroups.map((group) => ({
                      value: group.key,
                      label: `${group.label} (${group.students.length} students)`,
                    })),
                  ]}
                  required
                />
                <FormField
                  label="Date"
                  name="attendanceDate"
                  type="date"
                  value={classAttendanceForm.attendanceDate}
                  onChange={updateForm(setClassAttendanceForm)}
                  required
                />
              </div>

              {classRoster.length ? (
                <>
                  <div className="inline-actions">
                    <button
                      type="button"
                      className="button button--ghost"
                      onClick={() => markAllStatus('PRESENT')}
                    >
                      Mark all present
                    </button>
                    <button
                      type="button"
                      className="button button--ghost"
                      onClick={() => markAllStatus('ABSENT')}
                    >
                      Mark all absent
                    </button>
                  </div>
                  <DataTable
                    columns={[
                      { key: 'name', label: 'Student' },
                      {
                        key: 'className',
                        label: 'Class',
                        render: (student) => formatClassLabel(student),
                      },
                      {
                        key: 'status',
                        label: 'Status',
                        render: (student) => (
                          <SelectField
                            label=""
                            name={`status-${student.id}`}
                            value={classAttendanceStatuses[student.id] || 'PRESENT'}
                            onChange={(event) => setStudentStatus(student.id, event.target.value)}
                            options={attendanceOptions}
                          />
                        ),
                      },
                    ]}
                    rows={classRoster}
                    emptyMessage="No students enrolled in this class."
                  />
                </>
              ) : (
                <div className="empty-state">Select a class to load its student roster.</div>
              )}

              {classAttendanceError ? (
                <div className="message-strip message-strip--error">{classAttendanceError}</div>
              ) : null}

              <button
                type="submit"
                className="button button--primary"
                disabled={busyAction === 'classAttendance' || !classRoster.length}
              >
                {busyAction === 'classAttendance' ? 'Saving class attendance...' : 'Save class attendance'}
              </button>
            </form>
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
                  ...students.map((student) => ({
                    value: String(student.id),
                    label: `${student.name} • ${formatClassLabel(student)}`,
                  })),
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
              <SelectField
                label="Exam attended"
                name="examAttended"
                value={marksForm.examAttended}
                onChange={(event) =>
                  setMarksForm((current) => ({
                    ...current,
                    examAttended: event.target.value,
                    score: event.target.value === 'true' ? current.score : '',
                  }))
                }
                options={[
                  { value: 'true', label: 'Yes, student was present' },
                  { value: 'false', label: 'No, mark as absent' },
                ]}
              />
              <FormField
                label="Score"
                name="score"
                type="number"
                value={marksForm.score}
                onChange={updateForm(setMarksForm)}
                required={marksForm.examAttended === 'true'}
                help={marksForm.examAttended === 'true' ? undefined : 'Leave score blank when the student was absent.'}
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
                  {lastMarks.studentName}{' '}
                  {lastMarks.examAttended
                    ? `scored ${lastMarks.score ?? 'N/A'} out of ${lastMarks.fullMarks ?? 'N/A'}`
                    : 'was marked absent'}{' '}
                  in {lastMarks.examTitle}. Remarks: {lastMarks.remarks || 'No remarks added.'}
                </p>
              </div>
            ) : null}
        </SectionCard>
      ) : null}

      {activeSection === 'students' ? (
        <div className="stack-lg">
          <SectionCard title="Search assigned students" description="Maps to GET /api/teacher/students with query filters.">
            <form className="form-stack" onSubmit={handleStudentSearch}>
              <div className="form-grid">
                <FormField label="Name" name="name" value={studentSearchForm.name} onChange={updateForm(setStudentSearchForm)} />
                <FormField label="Class name" name="className" value={studentSearchForm.className} onChange={updateForm(setStudentSearchForm)} />
                <FormField label="Section" name="section" value={studentSearchForm.section} onChange={updateForm(setStudentSearchForm)} />
              </div>
              <button type="submit" className="button button--primary">Search students</button>
            </form>
          </SectionCard>

          <SectionCard title="Assigned students" description="Maps to GET /api/teacher/students.">
            <DataTable
              columns={[
                { key: 'name', label: 'Name' },
                { key: 'email', label: 'Email' },
                { key: 'className', label: 'Class', render: (student) => formatClassLabel(student) },
                { key: 'category', label: 'Category', render: (student) => student.category || '—' },
                { key: 'gender', label: 'Gender', render: (student) => student.gender || '—' },
              ]}
              rows={students}
              emptyMessage="No students are assigned to you yet."
            />
          </SectionCard>

          <SectionCard title="Student detail by ID" description="Maps to GET /api/teacher/students/{studentId}.">
            <form className="form-stack" onSubmit={handleStudentDetails}>
              <FormField
                label="Student ID"
                name="studentDetailsId"
                type="number"
                value={studentDetailsId}
                onChange={(event) => setStudentDetailsId(event.target.value)}
                required
              />
              <button type="submit" className="button button--primary">Fetch details</button>
            </form>
            {studentDetails ? (
              <div className="stack-md" style={{ marginTop: '1rem' }}>
                <div className="detail-grid">
                  <div><span className="detail-grid__label">Name</span><strong>{studentDetails.student?.name}</strong></div>
                  <div><span className="detail-grid__label">Email</span><strong>{studentDetails.student?.email}</strong></div>
                  <div><span className="detail-grid__label">Class</span><strong>{formatClassLabel(studentDetails.student)}</strong></div>
                  <div><span className="detail-grid__label">Admission date</span><strong>{formatDate(studentDetails.student?.admissionDate)}</strong></div>
                  <div><span className="detail-grid__label">Category</span><strong>{studentDetails.student?.category || '—'}</strong></div>
                  <div><span className="detail-grid__label">Gender</span><strong>{studentDetails.student?.gender || '—'}</strong></div>
                  <div><span className="detail-grid__label">RTE beneficiary</span><strong>{studentDetails.student?.rteBeneficiary ? 'Yes' : 'No'}</strong></div>
                  <div><span className="detail-grid__label">Subjects taught by you</span><strong>{joinList(studentDetails.subjectsTaughtByTeacher || [])}</strong></div>
                </div>
                <DataTable
                  columns={[
                    { key: 'attendanceDate', label: 'Attendance date', render: (entry) => formatDate(entry.attendanceDate) },
                    { key: 'status', label: 'Status', render: (entry) => <StatusBadge value={entry.status} tone={entry.status === 'PRESENT' ? 'success' : 'warn'} /> },
                    { key: 'teacherName', label: 'Marked by', render: (entry) => entry.teacherName || '—' },
                  ]}
                  rows={studentDetails.attendance || []}
                  emptyMessage="No attendance records returned for this student."
                />
                <DataTable
                  columns={[
                    { key: 'examTitle', label: 'Exam' },
                    { key: 'subject', label: 'Subject' },
                    { key: 'examAttended', label: 'Attendance', render: (mark) => <StatusBadge value={mark.examAttended ? 'ATTENDED' : 'ABSENT'} tone={mark.examAttended ? 'success' : 'warn'} /> },
                    { key: 'score', label: 'Score', render: (mark) => (mark.examAttended ? `${mark.score ?? '—'} / ${mark.fullMarks ?? '—'}` : 'Absent') },
                    { key: 'grade', label: 'Grade', render: (mark) => mark.grade || '—' },
                    { key: 'resultStatus', label: 'Result', render: (mark) => mark.resultStatus || '—' },
                  ]}
                  rows={studentDetails.marks || []}
                  emptyMessage="No marks records returned for this student."
                />
              </div>
            ) : null}
          </SectionCard>
        </div>
      ) : null}

      {activeSection === 'schedule' ? (
        <SectionCard title="Daily schedule" description="Maps to GET /api/teacher/schedule?dayOfWeek=...">
          <div className="form-stack">
            <SelectField
              label="Day"
              name="day"
              value={scheduleDay}
              onChange={(event) => setScheduleDay(event.target.value)}
              options={weekDays}
            />
            <DataTable
              columns={[
                { key: 'periodLabel', label: 'Period' },
                { key: 'className', label: 'Class', render: (slot) => formatClassLabel(slot) },
                { key: 'subjectName', label: 'Subject' },
                { key: 'startTime', label: 'Start', render: (slot) => formatTime(slot.startTime) },
                { key: 'endTime', label: 'End', render: (slot) => formatTime(slot.endTime) },
                { key: 'classroomNumber', label: 'Room' },
                { key: 'dayOfWeek', label: 'Day', render: (slot) => formatEnum(slot.dayOfWeek) },
              ]}
              rows={schedule}
              emptyMessage="No schedule slots found for selected day."
            />
          </div>
        </SectionCard>
      ) : null}

      {activeSection === 'leaves' ? (
        <div className="split-grid split-grid--equal">
          <SectionCard title="Request leave" description="Maps to POST /api/teacher/leaves.">
            <form className="form-stack" onSubmit={handleLeaveRequest}>
              <FormField
                label="Leave date"
                name="leaveDate"
                type="date"
                value={leaveForm.leaveDate}
                onChange={updateForm(setLeaveForm)}
                required
              />
              <TextAreaField
                label="Reason"
                name="reason"
                value={leaveForm.reason}
                onChange={updateForm(setLeaveForm)}
                rows={4}
              />
              <button type="submit" className="button button--primary" disabled={busyAction === 'leave'}>
                {busyAction === 'leave' ? 'Submitting leave...' : 'Submit leave request'}
              </button>
              <p className="empty-inline" style={{ margin: 0 }}>
                Approved self-absence now triggers automatic substitution generation where the backend can find a match.
              </p>
            </form>
          </SectionCard>

          <SectionCard title="My leave requests" description="Maps to GET /api/teacher/leaves.">
            <DataTable
              columns={[
                { key: 'leaveDate', label: 'Date', render: (entry) => formatDate(entry.leaveDate) },
                { key: 'status', label: 'Status', render: (entry) => <StatusBadge value={entry.status} tone={entry.status === 'APPROVED' ? 'success' : 'neutral'} /> },
                { key: 'reason', label: 'Reason' },
              ]}
              rows={leaves}
              emptyMessage="No leave requests yet."
            />
          </SectionCard>
        </div>
      ) : null}

      {activeSection === 'notifications' ? (
        <SectionCard title="Teacher notifications" description="Maps to GET and PATCH /api/teacher/me/notifications.">
          <DataTable
            columns={[
              { key: 'title', label: 'Title' },
              { key: 'message', label: 'Message' },
              { key: 'createdAt', label: 'Created', render: (item) => formatDateTime(item.createdAt) },
              { key: 'readFlag', label: 'Status', render: (item) => <StatusBadge value={item.readFlag ? 'READ' : 'UNREAD'} tone={item.readFlag ? 'neutral' : 'info'} /> },
            ]}
            rows={notifications}
            emptyMessage="No notifications available."
            renderActions={(item) =>
              item.readFlag ? (
                <span className="empty-inline">Already read</span>
              ) : (
                <button type="button" className="button button--soft" onClick={() => handleMarkNotificationRead(item.id)}>
                  Mark read
                </button>
              )
            }
          />
        </SectionCard>
      ) : null}

      {activeSection === 'resources' ? (
        <div className="stack-lg">
          <SectionCard title="Upload homework document" description="Maps to POST /api/teacher/homework-documents.">
            <form className="form-stack" onSubmit={handleHomeworkCreate}>
              <div className="form-grid">
                <FormField label="Title" name="title" value={homeworkForm.title} onChange={updateForm(setHomeworkForm)} required />
                <FormField label="Subject" name="subjectName" value={homeworkForm.subjectName} onChange={updateForm(setHomeworkForm)} required />
                <FormField
                  label="Class ID"
                  name="classId"
                  type="number"
                  value={homeworkForm.classId}
                  onChange={updateForm(setHomeworkForm)}
                  required
                  error={homeworkErrors.classId}
                />
                <FormField label="File name" name="fileName" value={homeworkForm.fileName} onChange={updateForm(setHomeworkForm)} required />
                <FormField
                  label="File URL"
                  name="fileUrl"
                  value={homeworkForm.fileUrl}
                  onChange={updateForm(setHomeworkForm)}
                  required
                  error={homeworkErrors.fileUrl}
                  help="Paste a public URL or use the file picker below."
                />
                <label className="field">
                  <span className="field__label">Upload from your computer</span>
                  <input
                    id="homework-file-upload"
                    type="file"
                    onChange={handleHomeworkFilePick}
                    className="field__input"
                  />
                  <span className="field__help">
                    Picking a file fills both the file name and URL fields (embedded as a data URL).
                  </span>
                </label>
                <SelectField
                  label="Visible to parents"
                  name="forParents"
                  value={String(homeworkForm.forParents)}
                  onChange={(event) =>
                    setHomeworkForm((current) => ({
                      ...current,
                      forParents: event.target.value === 'true',
                    }))
                  }
                  options={[
                    { value: 'true', label: 'Yes' },
                    { value: 'false', label: 'No' },
                  ]}
                />
              </div>
              <TextAreaField
                label="Description"
                name="description"
                value={homeworkForm.description}
                onChange={updateForm(setHomeworkForm)}
                rows={4}
              />
              <div className="inline-actions">
                <button
                  type="button"
                  className="button button--ghost"
                  onClick={() => setHomeworkForm(homeworkPreset)}
                >
                  Use sample payload
                </button>
              </div>
              <button type="submit" className="button button--primary" disabled={busyAction === 'homework'}>
                {busyAction === 'homework' ? 'Publishing...' : 'Publish document'}
              </button>
            </form>
          </SectionCard>

          <SectionCard title="My downloads" description="Maps to GET /api/teacher/me/downloads.">
            <DataTable
              columns={[
                { key: 'title', label: 'Title' },
                { key: 'category', label: 'Category' },
                { key: 'subjectName', label: 'Subject' },
                { key: 'fileName', label: 'File' },
              ]}
              rows={downloads}
              emptyMessage="No resources found."
              renderActions={(resource) => (
                <button type="button" className="button button--soft" onClick={() => handleHomeworkDelete(resource.id)}>
                  Delete
                </button>
              )}
            />
          </SectionCard>
        </div>
      ) : null}
    </div>
  );
}
