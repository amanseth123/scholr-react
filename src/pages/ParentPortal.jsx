import { useEffect, useState } from 'react';
import DataTable from '../components/DataTable';
import MetricCard from '../components/MetricCard';
import SectionCard from '../components/SectionCard';
import StatusBadge from '../components/StatusBadge';
import { parentApi } from '../lib/api';
import { formatDate, formatDateTime } from '../lib/format';

const sections = [
  { id: 'overview', label: 'Overview' },
  { id: 'children', label: 'Children' },
  { id: 'notifications', label: 'Notifications' },
];

export default function ParentPortal({ session }) {
  const [activeSection, setActiveSection] = useState('overview');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [message, setMessage] = useState('');
  const [profile, setProfile] = useState(null);
  const [children, setChildren] = useState([]);
  const [notifications, setNotifications] = useState([]);

  useEffect(() => {
    let active = true;

    async function loadParentPortal() {
      try {
        setLoading(true);
        setError('');

        const [profileResponse, childrenResponse, notificationsResponse] = await Promise.all([
          parentApi.getMe(session.token),
          parentApi.getChildren(session.token),
          parentApi.getNotifications(session.token),
        ]);

        if (!active) {
          return;
        }

        setProfile(profileResponse);
        setChildren(childrenResponse);
        setNotifications(notificationsResponse);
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

    loadParentPortal();

    return () => {
      active = false;
    };
  }, [session.token]);

  async function refreshNotifications() {
    try {
      const notificationsResponse = await parentApi.getNotifications(session.token);
      setNotifications(notificationsResponse);
    } catch (refreshError) {
      setError(refreshError.message);
    }
  }

  async function handleMarkRead(notificationId) {
    setError('');
    setMessage('');

    try {
      await parentApi.markNotificationRead(session.token, notificationId);
      setMessage('Notification marked as read.');
      await refreshNotifications();
    } catch (markError) {
      setError(markError.message);
    }
  }

  if (loading) {
    return <div className="loading-state">Loading parent workspace...</div>;
  }

  const unreadCount = notifications.filter((item) => !item.readFlag).length;

  return (
    <div className="portal-page">
      <header className="page-hero">
        <div>
          <p className="eyebrow">Parent Workspace</p>
          <h1>Stay informed about your child without digging through multiple screens.</h1>
          <p className="page-hero__copy">
            This portal supports the parent APIs for profile details, child insights, notifications,
            and read-state updates.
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
      {message ? <div className="message-strip message-strip--success">{message}</div> : null}

      {activeSection === 'overview' ? (
        <div className="stack-lg">
          <div className="metric-grid">
            <MetricCard label="Children" value={children.length} helper="Students linked to your account." />
            <MetricCard label="Unread alerts" value={unreadCount} helper="Notifications that still need attention." />
            <MetricCard label="Total alerts" value={notifications.length} helper="Attendance, marks, exams, and assignment updates." />
            <MetricCard
              label="Primary phone"
              value={profile?.parent?.phoneNumber || 'Not set'}
              helper="Contact number stored in the backend."
            />
          </div>

          <SectionCard title="Parent profile" description="Maps to GET /api/parent/me.">
            <div className="detail-grid">
              <div>
                <span className="detail-grid__label">Name</span>
                <strong>{profile?.parent?.name}</strong>
              </div>
              <div>
                <span className="detail-grid__label">Email</span>
                <strong>{profile?.parent?.email}</strong>
              </div>
              <div>
                <span className="detail-grid__label">Phone number</span>
                <strong>{profile?.parent?.phoneNumber}</strong>
              </div>
              <div>
                <span className="detail-grid__label">Children</span>
                <strong>{profile?.parent?.children?.map((child) => child.name).join(', ') || 'No children linked'}</strong>
              </div>
            </div>
          </SectionCard>
        </div>
      ) : null}

      {activeSection === 'children' ? (
        <div className="stack-lg">
          {children.length ? (
            children.map((child) => (
              <SectionCard
                key={child.student.id}
                title={child.student.name}
                description={`${child.student.gradeLevel} • ${child.student.email}`}
              >
                <div className="stack-md">
                  <div className="chip-row">
                    {child.teachers.length ? (
                      child.teachers.map((teacher) => (
                        <span className="chip" key={teacher.id}>
                          {teacher.name} • {teacher.subject}
                        </span>
                      ))
                    ) : (
                      <span className="empty-inline">No teachers assigned yet.</span>
                    )}
                  </div>

                  <div className="split-grid">
                    <DataTable
                      columns={[
                        { key: 'attendanceDate', label: 'Date', render: (entry) => formatDate(entry.attendanceDate) },
                        { key: 'status', label: 'Status', render: (entry) => <StatusBadge value={entry.status} tone={entry.status === 'PRESENT' ? 'success' : 'warn'} /> },
                      ]}
                      rows={child.attendance}
                      emptyMessage="No attendance records."
                    />

                    <DataTable
                      columns={[
                        { key: 'title', label: 'Exam' },
                        { key: 'subject', label: 'Subject' },
                        { key: 'examDate', label: 'Exam date', render: (exam) => formatDate(exam.examDate) },
                      ]}
                      rows={child.exams}
                      emptyMessage="No exams found."
                    />
                  </div>

                  <DataTable
                    columns={[
                      { key: 'examTitle', label: 'Exam' },
                      { key: 'teacherName', label: 'Teacher' },
                      { key: 'score', label: 'Score' },
                      { key: 'remarks', label: 'Remarks' },
                    ]}
                    rows={child.marks}
                    emptyMessage="No marks recorded."
                  />
                </div>
              </SectionCard>
            ))
          ) : (
            <SectionCard title="Children" description="Maps to GET /api/parent/me/children.">
              <div className="empty-state">No children are linked to this parent account yet.</div>
            </SectionCard>
          )}
        </div>
      ) : null}

      {activeSection === 'notifications' ? (
        <SectionCard title="Notifications" description="Maps to GET and PATCH /api/parent/me/notifications.">
          <DataTable
            columns={[
              { key: 'title', label: 'Title' },
              { key: 'studentName', label: 'Student' },
              { key: 'message', label: 'Message' },
              { key: 'createdAt', label: 'Created', render: (notification) => formatDateTime(notification.createdAt) },
              { key: 'readFlag', label: 'State', render: (notification) => <StatusBadge value={notification.readFlag ? 'READ' : 'UNREAD'} tone={notification.readFlag ? 'neutral' : 'info'} /> },
            ]}
            rows={notifications}
            emptyMessage="No notifications yet."
            renderActions={(notification) =>
              notification.readFlag ? (
                <span className="empty-inline">Already read</span>
              ) : (
                <button
                  type="button"
                  className="button button--soft"
                  onClick={() => handleMarkRead(notification.id)}
                >
                  Mark read
                </button>
              )
            }
          />
        </SectionCard>
      ) : null}
    </div>
  );
}
