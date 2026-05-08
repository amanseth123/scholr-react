import { useEffect, useState } from 'react';
import DataTable from '../components/DataTable';
import GrowthChart from '../components/GrowthChart';
import MetricCard from '../components/MetricCard';
import SectionCard from '../components/SectionCard';
import StatusBadge from '../components/StatusBadge';
import { studentApi } from '../lib/api';
import { formatClassLabel, formatDate, formatDateTime, formatEnum, formatTime, joinList, percentage } from '../lib/format';

const sections = [
  { id: 'overview', label: 'Overview' },
  { id: 'profile', label: 'Profile' },
  { id: 'attendance', label: 'Attendance' },
  { id: 'timetable', label: 'Timetable' },
  { id: 'exams', label: 'Exams' },
  { id: 'marks', label: 'Marks' },
  { id: 'progress', label: 'Progress' },
  { id: 'notifications', label: 'Notifications' },
  { id: 'downloads', label: 'Downloads' },
];

export default function StudentPortal({ session }) {
  const [activeSection, setActiveSection] = useState('overview');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [profile, setProfile] = useState(null);
  const [dashboard, setDashboard] = useState(null);
  const [attendance, setAttendance] = useState([]);
  const [exams, setExams] = useState([]);
  const [marks, setMarks] = useState([]);
  const [progress, setProgress] = useState(null);
  const [notifications, setNotifications] = useState([]);
  const [downloads, setDownloads] = useState([]);
  const [timetableToday, setTimetableToday] = useState([]);
  const [timetableWeek, setTimetableWeek] = useState([]);
  const [upcomingClass, setUpcomingClass] = useState(null);
  const [photoDataUrl, setPhotoDataUrl] = useState('');

  const photoStorageKey = `scholr-student-photo:${session?.userId || session?.username || 'me'}`;

  useEffect(() => {
    try {
      const saved = localStorage.getItem(photoStorageKey);
      if (saved) setPhotoDataUrl(saved);
    } catch {
      /* ignore */
    }
  }, [photoStorageKey]);

  function handlePhotoPick(event) {
    const file = event.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === 'string') {
        setPhotoDataUrl(reader.result);
        try {
          localStorage.setItem(photoStorageKey, reader.result);
        } catch {
          /* storage may be full */
        }
      }
    };
    reader.readAsDataURL(file);
  }

  function handlePhotoClear() {
    setPhotoDataUrl('');
    try {
      localStorage.removeItem(photoStorageKey);
    } catch {
      /* ignore */
    }
  }

  useEffect(() => {
    let active = true;

    async function loadStudentPortal() {
      try {
        setLoading(true);
        setError('');

        const [profileResponse, dashboardResponse, attendanceResponse, examsResponse, marksResponse, progressResponse, notificationsResponse, downloadsResponse, todayTimetableResponse, weekTimetableResponse, upcomingClassResponse] =
          await Promise.all([
            studentApi.getMe(session.token),
            studentApi.getDashboard(session.token),
            studentApi.getAttendance(session.token),
            studentApi.getExams(session.token),
            studentApi.getMarks(session.token),
            studentApi.getProgress(session.token),
            studentApi.getNotifications(session.token),
            studentApi.getDownloads(session.token),
            studentApi.getTodayTimetable(session.token).catch(() => []),
            studentApi.getWeekTimetable(session.token).catch(() => []),
            studentApi.getUpcomingClass(session.token).catch(() => null),
          ]);

        if (!active) {
          return;
        }

        setProfile(profileResponse);
        setDashboard(dashboardResponse);
        setAttendance(attendanceResponse);
        setExams(examsResponse);
        setMarks(marksResponse);
        setProgress(progressResponse);
        setNotifications(Array.isArray(notificationsResponse) ? notificationsResponse : []);
        setDownloads(Array.isArray(downloadsResponse) ? downloadsResponse : []);
        setTimetableToday(Array.isArray(todayTimetableResponse?.classes) ? todayTimetableResponse.classes : []);
        setTimetableWeek(
          Array.isArray(weekTimetableResponse?.days)
            ? weekTimetableResponse.days.flatMap((day) =>
                (day.classes || []).map((slot) => ({
                  ...slot,
                  dayOfWeek: day.dayOfWeek || slot.dayOfWeek,
                })),
              )
            : [],
        );
        setUpcomingClass(upcomingClassResponse?.upcomingClass || null);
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

    loadStudentPortal();

    return () => {
      active = false;
    };
  }, [session.token]);

  if (loading) {
    return <div className="loading-state">Loading student workspace...</div>;
  }

  const presentCount = attendance.filter((entry) => entry.status === 'PRESENT').length;
  const attendanceRate = percentage(presentCount, attendance.length);
  const unreadCount = notifications.filter((notification) => !notification.readFlag).length;
  const yearlyProgress = Array.isArray(progress?.yearlyProgress) ? progress.yearlyProgress : [];
  const latestProgress = [...yearlyProgress].sort((left, right) => Number(right.year || 0) - Number(left.year || 0))[0];

  async function handleMarkRead(notificationId) {
    setError('');
    try {
      await studentApi.markNotificationRead(session.token, notificationId);
      const notificationsResponse = await studentApi.getNotifications(session.token);
      setNotifications(Array.isArray(notificationsResponse) ? notificationsResponse : []);
    } catch (markError) {
      setError(markError.message);
    }
  }

  return (
    <div className="portal-page">
      <header className="page-hero">
        <div>
          <p className="eyebrow">Student Workspace</p>
          <h1>Your school progress, organized in one clear dashboard.</h1>
          <p className="page-hero__copy">
            This screen supports every student endpoint, including profile, dashboard, attendance,
            exams, and marks.
          </p>
        </div>
      </header>

      <div className="page-nav">
        {sections.map((section) => (
          <button
            type="button"
            key={section.id}
            className={activeSection === section.id ? 'page-nav__button is-active' : 'page-nav__button'}
            onClick={() => setActiveSection(section.id)}
          >
            {section.label}
          </button>
        ))}
      </div>

      {error ? <div className="message-strip message-strip--error">{error}</div> : null}

      {activeSection === 'overview' ? (
        <div className="stack-lg">
          <div className="metric-grid">
            <MetricCard
              label="Attendance rate"
              value={`${attendanceRate}%`}
              helper={`${presentCount} present days out of ${attendance.length || 0} records.`}
            />
            <MetricCard
              label="Upcoming exams"
              value={exams.length}
              helper="All exams available for your school."
            />
            <MetricCard
              label="Marks entries"
              value={marks.length}
              helper="Published scores currently visible."
            />
            <MetricCard
              label="Teachers"
              value={profile?.teachers?.length || 0}
              helper="Teachers linked to your student profile."
            />
            <MetricCard label="Unread notifications" value={unreadCount} helper="New alerts and messages to review." />
            <MetricCard label="Downloads" value={downloads.length} helper="Resources shared for students." />
            <MetricCard
              label="Next class"
              value={
                upcomingClass?.subjectName ||
                upcomingClass?.subject ||
                upcomingClass?.periodLabel ||
                'No upcoming class'
              }
              helper={
                upcomingClass
                  ? `${upcomingClass.dayOfWeek || ''}${upcomingClass.startTime ? ' • ' + upcomingClass.startTime : ''}${upcomingClass.classroomNumber ? ' • Room ' + upcomingClass.classroomNumber : ''}`.trim() || 'Scheduled class'
                  : 'Timetable has no further slots today.'
              }
            />
          </div>

          <SectionCard title="Dashboard summary" description="Maps to GET /api/student/me/dashboard.">
            <div className="detail-grid">
              <div>
                <span className="detail-grid__label">Student name</span>
                <strong>{dashboard?.profile?.student?.name}</strong>
              </div>
              <div>
                <span className="detail-grid__label">Class</span>
                <strong>{formatClassLabel(dashboard?.profile?.schoolClass || dashboard?.profile?.student)}</strong>
              </div>
              <div>
                <span className="detail-grid__label">Class teacher</span>
                <strong>{dashboard?.profile?.classTeacher?.name || 'Not assigned yet'}</strong>
              </div>
              <div>
                <span className="detail-grid__label">Attendance records</span>
                <strong>{dashboard?.attendance?.length || 0}</strong>
              </div>
              <div>
                <span className="detail-grid__label">Marks published</span>
                <strong>{dashboard?.marks?.length || 0}</strong>
              </div>
              <div>
                <span className="detail-grid__label">Latest yearly trend</span>
                <strong>{latestProgress?.trend || 'Not available'}</strong>
              </div>
            </div>
          </SectionCard>
        </div>
      ) : null}

      {activeSection === 'profile' ? (
        <SectionCard title="Student profile" description="Maps to GET /api/student/me.">
          <div className="stack-md">
            <div
              style={{
                display: 'flex',
                alignItems: 'center',
                gap: '1.25rem',
                flexWrap: 'wrap',
              }}
            >
              <div
                aria-label="Profile photo preview"
                style={{
                  width: 96,
                  height: 96,
                  borderRadius: '50%',
                  background: '#f1f5f9',
                  overflow: 'hidden',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  fontWeight: 600,
                  fontSize: '1.75rem',
                  color: '#64748b',
                  border: '1px solid #e2e8f0',
                }}
              >
                {photoDataUrl ? (
                  <img
                    src={photoDataUrl}
                    alt="Student profile"
                    style={{ width: '100%', height: '100%', objectFit: 'cover' }}
                  />
                ) : (
                  (profile?.student?.name || '?').slice(0, 1).toUpperCase()
                )}
              </div>
              <div className="stack-md" style={{ flex: 1, minWidth: 220 }}>
                <label className="field">
                  <span className="field__label">Upload profile photo</span>
                  <input
                    type="file"
                    accept="image/*"
                    onChange={handlePhotoPick}
                    className="field__input"
                  />
                  <span className="field__help">
                    Photo is stored locally in your browser (no backend avatar endpoint yet).
                  </span>
                </label>
                {photoDataUrl ? (
                  <button type="button" className="button button--soft" onClick={handlePhotoClear}>
                    Remove photo
                  </button>
                ) : null}
              </div>
            </div>

            <div className="detail-grid">
              <div>
                <span className="detail-grid__label">Name</span>
                <strong>{profile?.student?.name}</strong>
              </div>
              <div>
                <span className="detail-grid__label">Email</span>
                <strong>{profile?.student?.email}</strong>
              </div>
              <div>
                <span className="detail-grid__label">Class</span>
                <strong>{formatClassLabel(profile?.schoolClass || profile?.student)}</strong>
              </div>
              <div>
                <span className="detail-grid__label">Admission date</span>
                <strong>{formatDate(profile?.student?.admissionDate)}</strong>
              </div>
              <div>
                <span className="detail-grid__label">Category</span>
                <strong>{profile?.student?.category || '—'}</strong>
              </div>
              <div>
                <span className="detail-grid__label">Gender</span>
                <strong>{profile?.student?.gender || '—'}</strong>
              </div>
              <div>
                <span className="detail-grid__label">RTE beneficiary</span>
                <strong>{profile?.student?.rteBeneficiary ? 'Yes' : 'No'}</strong>
              </div>
              <div>
                <span className="detail-grid__label">Class teacher</span>
                <strong>{profile?.classTeacher?.name || 'Not assigned yet'}</strong>
              </div>
              <div>
                <span className="detail-grid__label">Teachers</span>
                <strong>
                  {profile?.teachers?.map((teacher) => `${teacher.name} (${joinList(teacher.subjects || [])})`).join(', ') ||
                    'Not assigned yet'}
                </strong>
              </div>
            </div>
          </div>
        </SectionCard>
      ) : null}

      {activeSection === 'attendance' ? (
        <SectionCard title="Attendance history" description="Maps to GET /api/student/me/attendance.">
          <DataTable
            columns={[
              { key: 'attendanceDate', label: 'Date', render: (entry) => formatDate(entry.attendanceDate) },
              { key: 'teacherName', label: 'Marked by' },
              {
                key: 'status',
                label: 'Status',
                render: (entry) => <StatusBadge value={entry.status} tone={entry.status === 'PRESENT' ? 'success' : 'warn'} />,
              },
            ]}
            rows={attendance}
            emptyMessage="No attendance records available."
          />
        </SectionCard>
      ) : null}

      {activeSection === 'timetable' ? (
        <div className="stack-lg">
          <SectionCard
            title="Upcoming class"
            description="Maps to GET /api/student/me/timetable/upcoming."
          >
            {upcomingClass ? (
              <div className="detail-grid">
                <div>
                  <span className="detail-grid__label">Subject</span>
                  <strong>{upcomingClass.subjectName || '—'}</strong>
                </div>
                <div>
                  <span className="detail-grid__label">Day</span>
                  <strong>{formatEnum(upcomingClass.dayOfWeek)}</strong>
                </div>
                <div>
                  <span className="detail-grid__label">Period</span>
                  <strong>{upcomingClass.periodLabel || '—'}</strong>
                </div>
                <div>
                  <span className="detail-grid__label">Starts</span>
                  <strong>{formatTime(upcomingClass.startTime)}</strong>
                </div>
                <div>
                  <span className="detail-grid__label">Ends</span>
                  <strong>{formatTime(upcomingClass.endTime)}</strong>
                </div>
                <div>
                  <span className="detail-grid__label">Classroom</span>
                  <strong>{upcomingClass.classroomNumber || '—'}</strong>
                </div>
                <div>
                  <span className="detail-grid__label">Teacher</span>
                  <strong>{upcomingClass.teacherName || '—'}</strong>
                </div>
              </div>
            ) : (
              <div className="empty-state">No upcoming class is scheduled.</div>
            )}
          </SectionCard>

          <SectionCard
            title="Today's timetable"
            description="Maps to GET /api/student/me/timetable/today."
          >
            <DataTable
              columns={[
                { key: 'periodLabel', label: 'Period' },
                { key: 'subjectName', label: 'Subject', render: (row) => row.subjectName || '—' },
                { key: 'teacherName', label: 'Teacher' },
                { key: 'startTime', label: 'Start', render: (row) => formatTime(row.startTime) },
                { key: 'endTime', label: 'End', render: (row) => formatTime(row.endTime) },
                { key: 'classroomNumber', label: 'Room' },
                { key: 'ongoing', label: 'Live', render: (row) => <StatusBadge value={row.ongoing ? 'ONGOING' : 'UPCOMING'} tone={row.ongoing ? 'success' : 'info'} /> },
              ]}
              rows={timetableToday}
              emptyMessage="No classes scheduled today."
            />
          </SectionCard>

          <SectionCard
            title="Weekly timetable"
            description="Maps to GET /api/student/me/timetable/week."
          >
            <DataTable
              columns={[
                { key: 'dayOfWeek', label: 'Day', render: (row) => formatEnum(row.dayOfWeek) },
                { key: 'periodLabel', label: 'Period' },
                { key: 'subjectName', label: 'Subject', render: (row) => row.subjectName || '—' },
                { key: 'teacherName', label: 'Teacher' },
                { key: 'startTime', label: 'Start', render: (row) => formatTime(row.startTime) },
                { key: 'endTime', label: 'End', render: (row) => formatTime(row.endTime) },
                { key: 'classroomNumber', label: 'Room' },
              ]}
              rows={timetableWeek}
              emptyMessage="No weekly timetable available."
            />
          </SectionCard>
        </div>
      ) : null}

      {activeSection === 'exams' ? (
        <SectionCard title="Exam calendar" description="Maps to GET /api/student/me/exams.">
          <DataTable
            columns={[
              { key: 'title', label: 'Title' },
              { key: 'subject', label: 'Subject' },
              { key: 'examDate', label: 'Exam date', render: (exam) => formatDate(exam.examDate) },
              { key: 'startTime', label: 'Start', render: (exam) => formatTime(exam.startTime) },
              { key: 'endTime', label: 'End', render: (exam) => formatTime(exam.endTime) },
              { key: 'examRoom', label: 'Room', render: (exam) => exam.examRoom || '—' },
              { key: 'fullMarks', label: 'Full marks', render: (exam) => exam.fullMarks ?? '—' },
              { key: 'passingMarks', label: 'Passing marks', render: (exam) => exam.passingMarks ?? '—' },
            ]}
            rows={exams}
            emptyMessage="No exams scheduled right now."
          />
        </SectionCard>
      ) : null}

      {activeSection === 'marks' ? (
        <SectionCard title="Marks and remarks" description="Maps to GET /api/student/me/marks.">
          <DataTable
            columns={[
              { key: 'examTitle', label: 'Exam' },
              { key: 'subject', label: 'Subject' },
              { key: 'teacherName', label: 'Teacher' },
              { key: 'examAttended', label: 'Attendance', render: (mark) => <StatusBadge value={mark.examAttended ? 'ATTENDED' : 'ABSENT'} tone={mark.examAttended ? 'success' : 'warn'} /> },
              {
                key: 'score',
                label: 'Score',
                render: (mark) =>
                  mark.examAttended ? `${mark.score ?? '—'} / ${mark.fullMarks ?? '—'}` : 'Absent',
              },
              { key: 'grade', label: 'Grade', render: (mark) => mark.grade || '—' },
              { key: 'resultStatus', label: 'Result', render: (mark) => mark.resultStatus || '—' },
              { key: 'remarks', label: 'Remarks' },
              { key: 'examDate', label: 'Exam date', render: (mark) => formatDate(mark.examDate) },
            ]}
            rows={marks}
            emptyMessage="No marks have been recorded yet."
          />
        </SectionCard>
      ) : null}

      {activeSection === 'progress' ? (
        <div className="stack-lg">
          <SectionCard title="Progress report" description="Maps to GET /api/student/me/progress.">
            {progress ? (
              <div className="detail-grid">
                <div>
                  <span className="detail-grid__label">Latest academic year</span>
                  <strong>{latestProgress?.year || 'Not available'}</strong>
                </div>
                <div>
                  <span className="detail-grid__label">Average percentage</span>
                  <strong>{latestProgress?.averageScorePercentage ?? 'Not available'}</strong>
                </div>
                <div>
                  <span className="detail-grid__label">Attendance rate</span>
                  <strong>{latestProgress?.attendancePercentage ?? `${attendanceRate}%`}</strong>
                </div>
                <div>
                  <span className="detail-grid__label">Trend</span>
                  <strong>{latestProgress?.trend || 'No trend yet'}</strong>
                </div>
                <div>
                  <span className="detail-grid__label">Average grade</span>
                  <strong>{latestProgress?.averageGrade || 'Not available'}</strong>
                </div>
              </div>
            ) : (
              <div className="empty-state">No progress report data available yet.</div>
            )}
          </SectionCard>

          <SectionCard title="Year-wise progress" description="Maps to the yearlyProgress payload from GET /api/student/me/progress.">
            <DataTable
              columns={[
                { key: 'year', label: 'Year' },
                { key: 'className', label: 'Class', render: (row) => formatClassLabel(row) },
                { key: 'averageScorePercentage', label: 'Average %', render: (row) => row.averageScorePercentage ?? '—' },
                { key: 'averageGrade', label: 'Average grade', render: (row) => row.averageGrade || '—' },
                { key: 'attendancePercentage', label: 'Attendance %', render: (row) => row.attendancePercentage ?? '—' },
                { key: 'trend', label: 'Trend', render: (row) => row.trend || '—' },
              ]}
              rows={yearlyProgress}
              emptyMessage="No yearly progress data available yet."
            />
          </SectionCard>

          <SectionCard
            title="Academic growth"
            description="Choose graph or histogram and a time range to review your exam performance."
          >
            <GrowthChart marks={marks} title="Overall growth" metric="percentage" />
          </SectionCard>
        </div>
      ) : null}

      {activeSection === 'notifications' ? (
        <SectionCard title="Notifications" description="Maps to GET and PATCH /api/student/me/notifications.">
          <DataTable
            columns={[
              { key: 'title', label: 'Title' },
              { key: 'message', label: 'Message' },
              { key: 'createdAt', label: 'Created', render: (item) => formatDateTime(item.createdAt) },
              {
                key: 'readFlag',
                label: 'Status',
                render: (item) => <StatusBadge value={item.readFlag ? 'READ' : 'UNREAD'} tone={item.readFlag ? 'neutral' : 'info'} />,
              },
            ]}
            rows={notifications}
            emptyMessage="No notifications yet."
            renderActions={(item) =>
              item.readFlag ? (
                <span className="empty-inline">Already read</span>
              ) : (
                <button type="button" className="button button--soft" onClick={() => handleMarkRead(item.id)}>
                  Mark read
                </button>
              )
            }
          />
        </SectionCard>
      ) : null}

      {activeSection === 'downloads' ? (
        <SectionCard title="Download center" description="Maps to GET /api/student/me/downloads.">
          <DataTable
            columns={[
              { key: 'title', label: 'Title' },
              { key: 'category', label: 'Category' },
              { key: 'subjectName', label: 'Subject' },
              { key: 'fileName', label: 'File' },
            ]}
            rows={downloads}
            emptyMessage="No downloads available."
            renderActions={(resource) =>
              resource.fileUrl ? (
                <a
                  className="button button--soft"
                  href={resource.fileUrl}
                  download={resource.fileName || true}
                  target="_blank"
                  rel="noreferrer"
                >
                  Download
                </a>
              ) : (
                <span className="empty-inline">No file URL</span>
              )
            }
          />
        </SectionCard>
      ) : null}
    </div>
  );
}
