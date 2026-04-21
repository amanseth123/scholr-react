import { useEffect, useState } from 'react';
import DataTable from '../components/DataTable';
import MetricCard from '../components/MetricCard';
import SectionCard from '../components/SectionCard';
import StatusBadge from '../components/StatusBadge';
import { studentApi } from '../lib/api';
import { formatDate, percentage } from '../lib/format';

const sections = [
  { id: 'overview', label: 'Overview' },
  { id: 'profile', label: 'Profile' },
  { id: 'attendance', label: 'Attendance' },
  { id: 'exams', label: 'Exams' },
  { id: 'marks', label: 'Marks' },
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

  useEffect(() => {
    let active = true;

    async function loadStudentPortal() {
      try {
        setLoading(true);
        setError('');

        const [profileResponse, dashboardResponse, attendanceResponse, examsResponse, marksResponse] =
          await Promise.all([
            studentApi.getMe(session.token),
            studentApi.getDashboard(session.token),
            studentApi.getAttendance(session.token),
            studentApi.getExams(session.token),
            studentApi.getMarks(session.token),
          ]);

        if (!active) {
          return;
        }

        setProfile(profileResponse);
        setDashboard(dashboardResponse);
        setAttendance(attendanceResponse);
        setExams(examsResponse);
        setMarks(marksResponse);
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
          </div>

          <SectionCard title="Dashboard summary" description="Maps to GET /api/student/me/dashboard.">
            <div className="detail-grid">
              <div>
                <span className="detail-grid__label">Student name</span>
                <strong>{dashboard?.profile?.student?.name}</strong>
              </div>
              <div>
                <span className="detail-grid__label">Grade level</span>
                <strong>{dashboard?.profile?.student?.gradeLevel}</strong>
              </div>
              <div>
                <span className="detail-grid__label">Attendance records</span>
                <strong>{dashboard?.attendance?.length || 0}</strong>
              </div>
              <div>
                <span className="detail-grid__label">Marks published</span>
                <strong>{dashboard?.marks?.length || 0}</strong>
              </div>
            </div>
          </SectionCard>
        </div>
      ) : null}

      {activeSection === 'profile' ? (
        <SectionCard title="Student profile" description="Maps to GET /api/student/me.">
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
              <span className="detail-grid__label">Grade level</span>
              <strong>{profile?.student?.gradeLevel}</strong>
            </div>
            <div>
              <span className="detail-grid__label">Teachers</span>
              <strong>{profile?.teachers?.map((teacher) => `${teacher.name} (${teacher.subject})`).join(', ') || 'Not assigned yet'}</strong>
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

      {activeSection === 'exams' ? (
        <SectionCard title="Exam calendar" description="Maps to GET /api/student/me/exams.">
          <DataTable
            columns={[
              { key: 'title', label: 'Title' },
              { key: 'subject', label: 'Subject' },
              { key: 'examDate', label: 'Exam date', render: (exam) => formatDate(exam.examDate) },
              { key: 'maxScore', label: 'Max score' },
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
              { key: 'teacherName', label: 'Teacher' },
              { key: 'score', label: 'Score' },
              { key: 'remarks', label: 'Remarks' },
              { key: 'examDate', label: 'Exam date', render: (mark) => formatDate(mark.examDate) },
            ]}
            rows={marks}
            emptyMessage="No marks have been recorded yet."
          />
        </SectionCard>
      ) : null}
    </div>
  );
}
