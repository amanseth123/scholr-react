import { useEffect, useMemo, useState } from 'react';
import DataTable from '../components/DataTable';
import GrowthChart from '../components/GrowthChart';
import MetricCard from '../components/MetricCard';
import SectionCard from '../components/SectionCard';
import { FormField, SelectField } from '../components/FormField';
import StatusBadge from '../components/StatusBadge';
import { parentApi } from '../lib/api';
import { formatClassLabel, formatDate, formatDateTime, formatTime, joinList } from '../lib/format';

const sections = [
  { id: 'overview', label: 'Overview' },
  { id: 'children', label: 'Children' },
  { id: 'growth', label: 'Growth' },
  { id: 'notifications', label: 'Notifications' },
  { id: 'resources', label: 'Resources' },
  { id: 'fees', label: 'Fees & Payments' },
];

export default function ParentPortal({ session }) {
  const [activeSection, setActiveSection] = useState('overview');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [message, setMessage] = useState('');
  const [profile, setProfile] = useState(null);
  const [children, setChildren] = useState([]);
  const [notifications, setNotifications] = useState([]);
  const [downloads, setDownloads] = useState([]);
  const [payments, setPayments] = useState([]);
  const [selectedChildId, setSelectedChildId] = useState('');
  const [selectedFeeRecordId, setSelectedFeeRecordId] = useState('');
  const [childProgress, setChildProgress] = useState(null);
  const [childFeeRecords, setChildFeeRecords] = useState([]);
  const [paymentForm, setPaymentForm] = useState({
    amount: '',
    paymentMethod: 'PAYPAL',
    gatewayName: 'PAYPAL',
    returnUrl: 'https://localhost:3000/payments/paypal/success',
    cancelUrl: 'https://localhost:3000/payments/paypal/cancel',
  });
  const [growthChildId, setGrowthChildId] = useState('');

  useEffect(() => {
    let active = true;

    async function loadParentPortal() {
      try {
        setLoading(true);
        setError('');

        const [profileResponse, childrenResponse, notificationsResponse, downloadsResponse, paymentsResponse] = await Promise.all([
          parentApi.getMe(session.token),
          parentApi.getChildren(session.token),
          parentApi.getNotifications(session.token),
          parentApi.getDownloads(session.token),
          parentApi.getPayments(session.token),
        ]);

        if (!active) {
          return;
        }

        setProfile(profileResponse);
        setChildren(Array.isArray(childrenResponse) ? childrenResponse : []);
        setNotifications(notificationsResponse);
        setDownloads(Array.isArray(downloadsResponse) ? downloadsResponse : []);
        setPayments(Array.isArray(paymentsResponse) ? paymentsResponse : []);
        const firstChildId = String(childrenResponse?.[0]?.student?.id || '');
        setSelectedChildId(firstChildId);
        setGrowthChildId(firstChildId);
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

  async function refreshFinancials() {
    try {
      const [downloadsResponse, paymentsResponse] = await Promise.all([
        parentApi.getDownloads(session.token),
        parentApi.getPayments(session.token),
      ]);
      setDownloads(Array.isArray(downloadsResponse) ? downloadsResponse : []);
      setPayments(Array.isArray(paymentsResponse) ? paymentsResponse : []);
    } catch (refreshError) {
      setError(refreshError.message);
    }
  }

  async function handleLoadChildDetails() {
    setError('');
    setMessage('');

    if (!selectedChildId) {
      setError('Select a child first.');
      return;
    }

    try {
      const [progressResponse, feeRecordsResponse] = await Promise.all([
        parentApi.getChildProgress(session.token, Number(selectedChildId)),
        parentApi.getChildFeeRecords(session.token, Number(selectedChildId)),
      ]);
      setChildProgress(progressResponse);
      const feeRecords = Array.isArray(feeRecordsResponse) ? feeRecordsResponse : [];
      setChildFeeRecords(feeRecords);
      const firstUnpaid = feeRecords.find((record) => record.status !== 'PAID') || feeRecords[0];
      setSelectedFeeRecordId(String(firstUnpaid?.id || ''));
      const outstanding = feeRecords
        .filter((record) => record.status !== 'PAID')
        .reduce((sum, record) => sum + Number(record.amount || 0), 0);
      setPaymentForm((current) => ({
        ...current,
        amount: firstUnpaid ? String(firstUnpaid.amount ?? outstanding) : String(outstanding || ''),
      }));
    } catch (childError) {
      setError(childError.message);
    }
  }

  // Keep payment amount in sync with the selected fee record.
  useEffect(() => {
    if (!selectedFeeRecordId) return;
    const record = childFeeRecords.find((item) => String(item.id) === selectedFeeRecordId);
    if (record) {
      setPaymentForm((current) => ({ ...current, amount: String(record.amount ?? '') }));
    }
  }, [selectedFeeRecordId, childFeeRecords]);

  const unpaidFeeRecords = useMemo(
    () => childFeeRecords.filter((record) => record.status !== 'PAID'),
    [childFeeRecords],
  );
  const outstandingAmount = useMemo(
    () => unpaidFeeRecords.reduce((sum, record) => sum + Number(record.amount || 0), 0),
    [unpaidFeeRecords],
  );

  const growthChild = useMemo(
    () => children.find((child) => String(child?.student?.id) === growthChildId),
    [children, growthChildId],
  );

  async function handleInitiatePayment(event) {
    event.preventDefault();
    setError('');
    setMessage('');

    if (!selectedChildId || !selectedFeeRecordId) {
      setError('Select child and fee record before initiating payment.');
      return;
    }

    try {
      const response = await parentApi.initiateChildPayment(
        session.token,
        Number(selectedChildId),
        Number(selectedFeeRecordId),
        {
          ...paymentForm,
          amount: Number(paymentForm.amount),
        },
      );
      setMessage(response?.approvalUrl ? `Payment initiated. Approval URL: ${response.approvalUrl}` : 'Payment initiated.');
      await refreshFinancials();
    } catch (paymentError) {
      setError(paymentError.message);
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
            <MetricCard label="Downloads" value={downloads.length} helper="Resources available for parents." />
            <MetricCard label="Payments" value={payments.length} helper="Payment transactions linked to this parent account." />
            <MetricCard
              label="Outstanding fees"
              value={outstandingAmount > 0 ? `₹${outstandingAmount.toLocaleString()}` : '—'}
              helper={
                outstandingAmount > 0
                  ? `${unpaidFeeRecords.length} unpaid record(s) for the selected child.`
                  : 'Load a child in Fees tab to see outstanding balance.'
              }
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
            children.map((child, index) => {
              const student = child?.student || {};
              const schoolClass = child?.schoolClass || student;
              const classTeacher = child?.classTeacher || null;
              const teachersList = Array.isArray(child?.subjectTeachers) ? child.subjectTeachers : [];
              const attendanceList = Array.isArray(child?.attendance) ? child.attendance : [];
              const examsList = Array.isArray(child?.exams) ? child.exams : [];
              const marksList = Array.isArray(child?.marks) ? child.marks : [];
              const key = student.id ?? `child-${index}`;
              return (
                <SectionCard
                  key={key}
                  title={student.name || 'Unnamed student'}
                  description={`${formatClassLabel(schoolClass)} • ${student.email || 'No email'}`}
                >
                  <div className="stack-md">
                    <div className="detail-grid">
                      <div>
                        <span className="detail-grid__label">Class teacher</span>
                        <strong>{classTeacher?.name || 'Not assigned yet'}</strong>
                      </div>
                      <div>
                        <span className="detail-grid__label">Subjects</span>
                        <strong>{joinList(classTeacher?.subjects || [])}</strong>
                      </div>
                      <div>
                        <span className="detail-grid__label">Admission date</span>
                        <strong>{formatDate(student.admissionDate)}</strong>
                      </div>
                      <div>
                        <span className="detail-grid__label">Category</span>
                        <strong>{student.category || '—'}</strong>
                      </div>
                    </div>

                    <div className="chip-row">
                      {teachersList.length ? (
                        teachersList.map((teacher, teacherIndex) => (
                          <span className="chip" key={teacher?.id ?? `teacher-${teacherIndex}`}>
                            {teacher?.name || 'Unnamed'} • {joinList(teacher?.subjects || [])}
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
                        rows={attendanceList}
                        emptyMessage="No attendance records."
                      />

                      <DataTable
                        columns={[
                          { key: 'title', label: 'Exam' },
                          { key: 'subject', label: 'Subject' },
                          { key: 'examDate', label: 'Exam date', render: (exam) => formatDate(exam.examDate) },
                          { key: 'startTime', label: 'Start', render: (exam) => formatTime(exam.startTime) },
                          { key: 'examRoom', label: 'Room', render: (exam) => exam.examRoom || '—' },
                        ]}
                        rows={examsList}
                        emptyMessage="No exams found."
                      />
                    </div>

                    <DataTable
                      columns={[
                        { key: 'examTitle', label: 'Exam' },
                        { key: 'subject', label: 'Subject' },
                        { key: 'teacherName', label: 'Teacher' },
                        { key: 'examAttended', label: 'Attendance', render: (mark) => <StatusBadge value={mark.examAttended ? 'ATTENDED' : 'ABSENT'} tone={mark.examAttended ? 'success' : 'warn'} /> },
                        { key: 'score', label: 'Score', render: (mark) => (mark.examAttended ? `${mark.score ?? '—'} / ${mark.fullMarks ?? '—'}` : 'Absent') },
                        { key: 'grade', label: 'Grade', render: (mark) => mark.grade || '—' },
                        { key: 'resultStatus', label: 'Result', render: (mark) => mark.resultStatus || '—' },
                        { key: 'remarks', label: 'Remarks' },
                      ]}
                      rows={marksList}
                      emptyMessage="No marks recorded."
                    />
                  </div>
                </SectionCard>
              );
            })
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

      {activeSection === 'resources' ? (
        <SectionCard title="Download center" description="Maps to GET /api/parent/me/downloads.">
          <DataTable
            columns={[
              { key: 'title', label: 'Title' },
              { key: 'category', label: 'Category' },
              { key: 'subjectName', label: 'Subject' },
              { key: 'fileName', label: 'File' },
            ]}
            rows={downloads}
            emptyMessage="No resources available."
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

      {activeSection === 'growth' ? (
        <div className="stack-lg">
          <SectionCard
            title="Child growth insights"
            description="Visualize exam performance as a line graph or histogram across the selected date range."
          >
            <div className="form-stack">
              <SelectField
                label="Child"
                name="growthChildId"
                value={growthChildId}
                onChange={(event) => setGrowthChildId(event.target.value)}
                options={[
                  { value: '', label: 'Select child' },
                  ...children.map((item, idx) => ({
                    value: String(item?.student?.id ?? `child-${idx}`),
                    label: `${item?.student?.name || 'Unnamed'} • ${formatClassLabel(item?.schoolClass || item?.student)}`,
                  })),
                ]}
              />
            </div>
            {growthChild ? (
              <GrowthChart
                marks={growthChild.marks || []}
                title={`${growthChild?.student?.name || 'Child'} • exam performance`}
                metric="percentage"
              />
            ) : (
              <div className="empty-state">Select a child to view their growth chart.</div>
            )}
          </SectionCard>
        </div>
      ) : null}

      {activeSection === 'fees' ? (
        <div className="stack-lg">
          <SectionCard title="Child progress and fees" description="Maps to GET /api/parent/me/children/{studentId}/progress and /fees.">
            <div className="form-stack">
              <SelectField
                label="Child"
                name="selectedChildId"
                value={selectedChildId}
                onChange={(event) => setSelectedChildId(event.target.value)}
                options={[
                  { value: '', label: 'Select child' },
                  ...children.map((item, idx) => ({
                    value: String(item?.student?.id ?? `child-${idx}`),
                    label: `${item?.student?.name || 'Unnamed'} • ${formatClassLabel(item?.schoolClass || item?.student)}`,
                  })),
                ]}
              />
              <button type="button" className="button button--primary" onClick={handleLoadChildDetails}>
                Load child details
              </button>
            </div>

            {childProgress ? (
              <>
                <div className="detail-grid" style={{ marginTop: '1rem' }}>
                  <div><span className="detail-grid__label">Student</span><strong>{childProgress.student?.name || 'Not available'}</strong></div>
                  <div><span className="detail-grid__label">Class</span><strong>{formatClassLabel(childProgress.student)}</strong></div>
                  <div><span className="detail-grid__label">Latest year</span><strong>{childProgress.yearlyProgress?.[0]?.year || 'Not available'}</strong></div>
                  <div><span className="detail-grid__label">Latest trend</span><strong>{childProgress.yearlyProgress?.[0]?.trend || 'Not available'}</strong></div>
                </div>
                <DataTable
                  columns={[
                    { key: 'year', label: 'Year' },
                    { key: 'className', label: 'Class', render: (row) => formatClassLabel(row) },
                    { key: 'averageScorePercentage', label: 'Average %', render: (row) => row.averageScorePercentage ?? '—' },
                    { key: 'averageGrade', label: 'Average grade', render: (row) => row.averageGrade || '—' },
                    { key: 'attendancePercentage', label: 'Attendance %', render: (row) => row.attendancePercentage ?? '—' },
                    { key: 'trend', label: 'Trend', render: (row) => row.trend || '—' },
                  ]}
                  rows={childProgress.yearlyProgress || []}
                  emptyMessage="No yearly progress data found for this child."
                />
              </>
            ) : null}

            <div style={{ marginTop: '1rem' }}>
              {childFeeRecords.length ? (
                <div
                  className="section-card"
                  style={{
                    background: '#f8fafc',
                    padding: '1rem',
                    borderRadius: 8,
                    marginBottom: '1rem',
                  }}
                >
                  <strong>Outstanding breakdown:</strong>
                  {unpaidFeeRecords.length ? (
                    <ul style={{ margin: '0.5rem 0 0.75rem 1.25rem' }}>
                      {unpaidFeeRecords.map((record) => (
                        <li key={record.id}>
                          {record.title} • {record.termName || 'Term'} • ₹
                          {Number(record.amount || 0).toLocaleString()} • due{' '}
                          {formatDate(record.dueDate)}
                        </li>
                      ))}
                    </ul>
                  ) : (
                    <p style={{ margin: '0.25rem 0 0' }}>All fees cleared for this child. 🎉</p>
                  )}
                  <strong>
                    Total outstanding: ₹{outstandingAmount.toLocaleString()}
                  </strong>
                </div>
              ) : null}
              <DataTable
                columns={[
                  { key: 'title', label: 'Title' },
                  { key: 'termName', label: 'Term' },
                  { key: 'amount', label: 'Amount' },
                  { key: 'dueDate', label: 'Due date', render: (record) => formatDate(record.dueDate) },
                  { key: 'status', label: 'Status', render: (record) => <StatusBadge value={record.status || 'PENDING'} tone={record.status === 'PAID' ? 'success' : 'warn'} /> },
                ]}
                rows={childFeeRecords}
                emptyMessage="No fee records found for selected child."
              />
            </div>
          </SectionCard>

          <SectionCard title="Initiate fee payment" description="Maps to POST /api/parent/me/children/{studentId}/fees/{feeRecordId}/payments/initiate.">
            <form className="form-stack" onSubmit={handleInitiatePayment}>
              <div className="form-grid">
                <SelectField
                  label="Fee record"
                  name="selectedFeeRecordId"
                  value={selectedFeeRecordId}
                  onChange={(event) => setSelectedFeeRecordId(event.target.value)}
                  options={[
                    { value: '', label: 'Select fee record' },
                    ...childFeeRecords.map((record) => ({
                      value: String(record.id),
                      label: `${record.title} • ${record.amount}`,
                    })),
                  ]}
                />
                <FormField
                  label="Amount"
                  name="amount"
                  type="number"
                  value={paymentForm.amount}
                  onChange={(event) =>
                    setPaymentForm((current) => ({
                      ...current,
                      amount: event.target.value,
                    }))
                  }
                  required
                />
                <FormField
                  label="Return URL"
                  name="returnUrl"
                  value={paymentForm.returnUrl}
                  onChange={(event) =>
                    setPaymentForm((current) => ({
                      ...current,
                      returnUrl: event.target.value,
                    }))
                  }
                />
                <FormField
                  label="Cancel URL"
                  name="cancelUrl"
                  value={paymentForm.cancelUrl}
                  onChange={(event) =>
                    setPaymentForm((current) => ({
                      ...current,
                      cancelUrl: event.target.value,
                    }))
                  }
                />
              </div>
              <button type="submit" className="button button--primary">Initiate payment</button>
            </form>
          </SectionCard>

          <SectionCard title="Payment history" description="Maps to GET /api/parent/me/payments.">
            <DataTable
              columns={[
                { key: 'gatewayName', label: 'Gateway' },
                { key: 'amount', label: 'Amount' },
                { key: 'status', label: 'Status', render: (payment) => <StatusBadge value={payment.status || 'PENDING'} tone={payment.status === 'SUCCESS' ? 'success' : 'warn'} /> },
                { key: 'createdAt', label: 'Created', render: (payment) => formatDateTime(payment.createdAt) },
              ]}
              rows={payments}
              emptyMessage="No payments found."
            />
          </SectionCard>
        </div>
      ) : null}
    </div>
  );
}
