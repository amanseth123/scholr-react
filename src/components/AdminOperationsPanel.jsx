import { useState } from 'react';
import { adminApi } from '../lib/api';
import { formatClassLabel, formatDateTime, joinList } from '../lib/format';
import DataTable from './DataTable';
import { FormField, SelectField, TextAreaField } from './FormField';
import SectionCard from './SectionCard';
import StatusBadge from './StatusBadge';

function toJson(value) {
  return JSON.stringify(value, null, 2);
}

function parseJson(value) {
  return JSON.parse(value || '{}');
}

const dayOptions = [
  { value: 'MONDAY', label: 'Monday' },
  { value: 'TUESDAY', label: 'Tuesday' },
  { value: 'WEDNESDAY', label: 'Wednesday' },
  { value: 'THURSDAY', label: 'Thursday' },
  { value: 'FRIDAY', label: 'Friday' },
  { value: 'SATURDAY', label: 'Saturday' },
  { value: 'SUNDAY', label: 'Sunday' },
];

export default function AdminOperationsPanel({ session, teachers, students, classes = [], onDataChanged }) {
  const [activeTab, setActiveTab] = useState('classes');
  const [error, setError] = useState('');
  const [message, setMessage] = useState('');
  const [output, setOutput] = useState(null);

  const [classForm, setClassForm] = useState({ classId: '', className: '', section: '', classTeacherId: '' });
  const [subjectForm, setSubjectForm] = useState({ subjectId: '', name: '', code: '', type: 'THEORY' });
  const [assignmentForm, setAssignmentForm] = useState({ assignmentId: '', teacherId: '', classId: '', subjectName: '', subjectId: '' });
  const [scheduleForm, setScheduleForm] = useState({
    scheduleId: '',
    assignmentId: '',
    teacherId: '',
    classId: '',
    subjectName: '',
    dayOfWeek: 'MONDAY',
    periodLabel: '',
    startTime: '09:00:00',
    endTime: '09:45:00',
    classroomNumber: '',
    dutyDescription: '',
  });
  const [reportForm, setReportForm] = useState({ classId: '', year: String(new Date().getFullYear()), month: String(new Date().getMonth() + 1), examId: '', months: '6' });
  const [bulkForm, setBulkForm] = useState({
    classId: '',
    sourceClassId: '',
    transferTargetClassId: '',
    effectiveDate: new Date().toISOString().slice(0, 10),
    studentIdsCsv: '',
  });
  const [noticeForm, setNoticeForm] = useState({
    title: '',
    message: '',
    classId: '',
    notifyStudents: true,
    notifyParents: true,
    notifyTeachers: true,
  });
  const [downloadForm, setDownloadForm] = useState({
    resourceId: '',
    title: '',
    description: '',
    category: 'HOMEWORK',
    subjectName: '',
    classId: '',
    forStudents: true,
    forParents: true,
    forTeachers: true,
    fileName: '',
    fileUrl: '',
  });
  const [settingsForm, setSettingsForm] = useState({
    schoolName: '',
    schoolCode: '',
    schoolAddress: '',
    currentAcademicSession: '',
    sessionStartMonth: '4',
    schoolLogoUrl: '',
  });
  const [sessionForm, setSessionForm] = useState({ sessionId: '', name: '', startDate: '', endDate: '', active: true });
  const [feeForm, setFeeForm] = useState({ studentId: '', title: '', termName: '', amount: '', dueDate: '' });
  const [leaveActionForm, setLeaveActionForm] = useState({ leaveRequestId: '', action: 'APPROVE' });
  const [timetableForm, setTimetableForm] = useState({ classId: '', dayOfWeek: 'MONDAY' });
  const [rawScheduleBulk, setRawScheduleBulk] = useState('{\n  "schedules": []\n}');
  const [busyAction, setBusyAction] = useState('');

  function updateForm(setter) {
    return (event) => {
      const { name, value } = event.target;
      setter((current) => ({
        ...current,
        [name]: value,
      }));
    };
  }

  async function run(actionKey, label, action) {
    setError('');
    setMessage('');

    try {
      setBusyAction(actionKey);
      const result = await action();
      setOutput(result ?? null);
      setMessage(`${label} completed successfully.`);
      if (onDataChanged) {
        await onDataChanged();
      }
    } catch (runError) {
      setError(runError.message);
    } finally {
      setBusyAction('');
    }
  }

  function requireValue(value, message) {
    if (value === undefined || value === null || value === '') {
      throw new Error(message);
    }
  }

  function parseStudentIds(csv) {
    return csv
      .split(',')
      .map((item) => Number(item.trim()))
      .filter((item) => Number.isFinite(item) && item > 0);
  }

  function buildSchedulePayload() {
    const payload = {
      assignmentId: scheduleForm.assignmentId ? Number(scheduleForm.assignmentId) : null,
      teacherId: scheduleForm.teacherId ? Number(scheduleForm.teacherId) : null,
      classId: scheduleForm.classId ? Number(scheduleForm.classId) : null,
      subjectName: scheduleForm.subjectName || null,
      dayOfWeek: scheduleForm.dayOfWeek,
      periodLabel: scheduleForm.periodLabel,
      startTime: scheduleForm.startTime,
      endTime: scheduleForm.endTime,
      classroomNumber: scheduleForm.classroomNumber,
      dutyDescription: scheduleForm.dutyDescription,
    };

    if (!payload.assignmentId && (!payload.teacherId || !payload.classId || !payload.subjectName)) {
      throw new Error('Provide either an assignment ID, or a teacher, class, and subject name.');
    }

    return payload;
  }

  const teacherOptions = [
    { value: '', label: 'Select teacher' },
    ...teachers.map((teacher) => ({
      value: String(teacher.id),
      label: `${teacher.name} • ${joinList(teacher.subjects)}`,
    })),
  ];

  const classOptions = [
    { value: '', label: 'Select class' },
    ...classes.map((schoolClass) => ({
      value: String(schoolClass.id),
      label: formatClassLabel(schoolClass),
    })),
  ];

  return (
    <div className="stack-lg">
      {error ? <div className="message-strip message-strip--error">{error}</div> : null}
      {message ? <div className="message-strip message-strip--success">{message}</div> : null}
      {busyAction ? <div className="loading-state">Running: {busyAction}...</div> : null}

      <div className="page-nav">
        {[
          { id: 'classes', label: 'Classes & Subjects' },
          { id: 'schedules', label: 'Schedules & Timetable' },
          { id: 'bulk', label: 'Bulk Moves & Reports' },
          { id: 'finance', label: 'Fees, Notices & Sessions' },
        ].map((tab) => (
          <button
            key={tab.id}
            type="button"
            className={activeTab === tab.id ? 'page-nav__button is-active' : 'page-nav__button'}
            onClick={() => setActiveTab(tab.id)}
          >
            {tab.label}
          </button>
        ))}
      </div>

      {activeTab === 'classes' ? (
      <SectionCard title="Class and subject operations" description="Maps to /api/admin/classes, /api/admin/subjects, and /api/admin/subject-assignments.">
        <fieldset disabled={Boolean(busyAction)} style={{ border: 'none', padding: 0, margin: 0 }}>
          <div className="stack-md">
          <div className="form-grid">
            <FormField label="Class ID (for update)" name="classId" value={classForm.classId} onChange={updateForm(setClassForm)} />
            <FormField label="Class name" name="className" value={classForm.className} onChange={updateForm(setClassForm)} />
            <FormField label="Section" name="section" value={classForm.section} onChange={updateForm(setClassForm)} />
            <SelectField
              label="Class teacher"
              name="classTeacherId"
              value={classForm.classTeacherId}
              onChange={updateForm(setClassForm)}
              options={[
                { value: '', label: 'Select teacher' },
                ...teachers.map((teacher) => ({
                  value: String(teacher.id),
                  label: `${teacher.name} • ${joinList(teacher.subjects)}`,
                })),
              ]}
            />
          </div>
          <div className="inline-actions">
            <button type="button" className="button button--primary" onClick={() => run('Create class', 'Create class', () => {
              requireValue(classForm.className, 'Class name is required.');
              requireValue(classForm.section, 'Section is required.');
              requireValue(classForm.classTeacherId, 'Class teacher is required.');
              return adminApi.createClass(session.token, { className: classForm.className, section: classForm.section, classTeacherId: Number(classForm.classTeacherId) });
            })}>Create class</button>
            <button type="button" className="button button--soft" onClick={() => run('Update class', 'Update class', () => {
              requireValue(classForm.classId, 'Class ID is required for update.');
              return adminApi.updateClass(session.token, Number(classForm.classId), { className: classForm.className, section: classForm.section, classTeacherId: Number(classForm.classTeacherId) });
            })}>Update class</button>
            <button type="button" className="button button--ghost" onClick={() => run('Get classes', 'Get classes', () => adminApi.getClasses(session.token))}>Get classes</button>
          </div>

          <div className="form-grid">
            <FormField label="Subject ID (for update)" name="subjectId" value={subjectForm.subjectId} onChange={updateForm(setSubjectForm)} />
            <FormField label="Subject name" name="name" value={subjectForm.name} onChange={updateForm(setSubjectForm)} />
            <FormField label="Subject code" name="code" value={subjectForm.code} onChange={updateForm(setSubjectForm)} />
            <FormField label="Type" name="type" value={subjectForm.type} onChange={updateForm(setSubjectForm)} />
          </div>
          <div className="inline-actions">
            <button type="button" className="button button--primary" onClick={() => run('Create subject', 'Create subject', () => {
              requireValue(subjectForm.name, 'Subject name is required.');
              requireValue(subjectForm.code, 'Subject code is required.');
              return adminApi.createSubject(session.token, { name: subjectForm.name, code: subjectForm.code, type: subjectForm.type });
            })}>Create subject</button>
            <button type="button" className="button button--soft" onClick={() => run('Update subject', 'Update subject', () => {
              requireValue(subjectForm.subjectId, 'Subject ID is required for update.');
              return adminApi.updateSubject(session.token, Number(subjectForm.subjectId), { name: subjectForm.name, code: subjectForm.code, type: subjectForm.type });
            })}>Update subject</button>
            <button type="button" className="button button--ghost" onClick={() => run('Get subjects', 'Get subjects', () => adminApi.getSubjects(session.token))}>Get subjects</button>
          </div>

          <div className="form-grid">
            <FormField label="Assignment ID (for delete)" name="assignmentId" value={assignmentForm.assignmentId} onChange={updateForm(setAssignmentForm)} />
            <SelectField
              label="Teacher"
              name="teacherId"
              value={assignmentForm.teacherId}
              onChange={updateForm(setAssignmentForm)}
              options={teacherOptions}
            />
            <SelectField
              label="Class"
              name="classId"
              value={assignmentForm.classId}
              onChange={updateForm(setAssignmentForm)}
              options={classOptions}
            />
            <FormField label="Subject name" name="subjectName" value={assignmentForm.subjectName} onChange={updateForm(setAssignmentForm)} />
            <FormField label="Subject ID" name="subjectId" value={assignmentForm.subjectId} onChange={updateForm(setAssignmentForm)} />
          </div>
          <div className="inline-actions">
            <button type="button" className="button button--primary" onClick={() => run('Create teacher assignment', 'Create teacher assignment', () => adminApi.createTeacherAssignment(session.token, { teacherId: Number(assignmentForm.teacherId), classId: Number(assignmentForm.classId), subjectName: assignmentForm.subjectName }))}>Create teacher assignment</button>
            <button type="button" className="button button--soft" onClick={() => run('Create subject assignment', 'Create subject assignment', () => adminApi.createSubjectAssignment(session.token, { teacherId: Number(assignmentForm.teacherId), classId: Number(assignmentForm.classId), subjectId: Number(assignmentForm.subjectId) }))}>Create subject assignment</button>
            <button type="button" className="button button--soft" onClick={() => run('Delete teacher assignment', 'Delete teacher assignment', () => adminApi.deleteTeacherAssignment(session.token, Number(assignmentForm.assignmentId)))}>Delete assignment</button>
            <button type="button" className="button button--ghost" onClick={() => run('Get teacher assignments', 'Get teacher assignments', () => adminApi.getTeacherAssignments(session.token))}>Get assignments</button>
          </div>
          </div>
        </fieldset>
      </SectionCard>
      ) : null}

      {activeTab === 'schedules' ? (
      <SectionCard title="Schedules, leaves, and timetable" description="Maps to /api/admin/teacher-schedules, /api/admin/teacher-leaves, and /api/admin/classes/{classId}/timetable.">
        <fieldset disabled={Boolean(busyAction)} style={{ border: 'none', padding: 0, margin: 0 }}>
          <div className="stack-md">
          <div className="form-grid">
            <FormField label="Schedule ID (update/delete)" name="scheduleId" value={scheduleForm.scheduleId} onChange={updateForm(setScheduleForm)} />
            <FormField
              label="Assignment ID"
              name="assignmentId"
              value={scheduleForm.assignmentId}
              onChange={updateForm(setScheduleForm)}
              help="Still supported. Leave blank if you prefer the teacher + class + subject flow."
            />
            <SelectField label="Teacher" name="teacherId" value={scheduleForm.teacherId} onChange={updateForm(setScheduleForm)} options={teacherOptions} />
            <SelectField label="Class" name="classId" value={scheduleForm.classId} onChange={updateForm(setScheduleForm)} options={classOptions} />
            <FormField
              label="Subject name"
              name="subjectName"
              value={scheduleForm.subjectName}
              onChange={updateForm(setScheduleForm)}
              placeholder="Mathematics"
              help="When assignment ID is omitted, the backend will create or reuse the teacher-class-subject assignment automatically."
            />
            <SelectField label="Day" name="dayOfWeek" value={scheduleForm.dayOfWeek} onChange={updateForm(setScheduleForm)} options={dayOptions} />
            <FormField label="Period" name="periodLabel" value={scheduleForm.periodLabel} onChange={updateForm(setScheduleForm)} />
            <FormField label="Start time" name="startTime" value={scheduleForm.startTime} onChange={updateForm(setScheduleForm)} />
            <FormField label="End time" name="endTime" value={scheduleForm.endTime} onChange={updateForm(setScheduleForm)} />
            <FormField label="Classroom" name="classroomNumber" value={scheduleForm.classroomNumber} onChange={updateForm(setScheduleForm)} />
            <FormField label="Duty description" name="dutyDescription" value={scheduleForm.dutyDescription} onChange={updateForm(setScheduleForm)} />
          </div>
          <div className="inline-actions">
            <button type="button" className="button button--primary" onClick={() => run('Create teacher schedule', 'Create teacher schedule', () => adminApi.createTeacherSchedule(session.token, buildSchedulePayload()))}>Create schedule</button>
            <button type="button" className="button button--soft" onClick={() => run('Update teacher schedule', 'Update teacher schedule', () => adminApi.updateTeacherSchedule(session.token, Number(scheduleForm.scheduleId), buildSchedulePayload()))}>Update schedule</button>
            <button type="button" className="button button--soft" onClick={() => run('Delete teacher schedule', 'Delete teacher schedule', () => adminApi.deleteTeacherSchedule(session.token, Number(scheduleForm.scheduleId)))}>Delete schedule</button>
          </div>

          <div className="inline-actions">
            <button
              type="button"
              className="button button--ghost"
              onClick={() =>
                setRawScheduleBulk('{\n  "schedules": [\n    {\n      "teacherId": 1,\n      "classId": 1,\n      "subjectName": "Mathematics",\n      "dayOfWeek": "MONDAY",\n      "periodLabel": "P2",\n      "startTime": "10:00:00",\n      "endTime": "10:45:00",\n      "classroomNumber": "R-201",\n      "dutyDescription": "Algebra practice"\n    }\n  ]\n}')
              }
            >
              Use bulk schedule preset
            </button>
          </div>

          <TextAreaField label="Bulk schedules JSON" name="rawScheduleBulk" value={rawScheduleBulk} onChange={(event) => setRawScheduleBulk(event.target.value)} rows={6} />
          <button type="button" className="button button--ghost" onClick={() => run('Create teacher schedules in bulk', 'Create teacher schedules in bulk', () => adminApi.createTeacherSchedulesBulk(session.token, parseJson(rawScheduleBulk)))}>Create schedules (bulk)</button>

          <div className="form-grid">
            <FormField label="Timetable class ID" name="classId" value={timetableForm.classId} onChange={updateForm(setTimetableForm)} />
            <SelectField label="Timetable day" name="dayOfWeek" value={timetableForm.dayOfWeek} onChange={updateForm(setTimetableForm)} options={dayOptions} />
          </div>
          <div className="inline-actions">
            <button type="button" className="button button--soft" onClick={() => run('Get class timetable (single day)', 'Get class timetable (single day)', () => adminApi.getClassTimetable(session.token, Number(timetableForm.classId), timetableForm.dayOfWeek))}>Get timetable by day</button>
            <button type="button" className="button button--ghost" onClick={() => run('Get class timetable (all days)', 'Get class timetable (all days)', () => adminApi.getClassTimetable(session.token, Number(timetableForm.classId)))}>Get full timetable</button>
          </div>

          <div className="form-grid">
            <FormField label="Leave request ID" name="leaveRequestId" value={leaveActionForm.leaveRequestId} onChange={updateForm(setLeaveActionForm)} />
            <SelectField label="Action" name="action" value={leaveActionForm.action} onChange={updateForm(setLeaveActionForm)} options={[{ value: 'APPROVE', label: 'Approve' }, { value: 'REJECT', label: 'Reject' }]} />
          </div>
          <div className="inline-actions">
            <button type="button" className="button button--soft" onClick={() => run('Approve/reject teacher leave', 'Approve/reject teacher leave', () => adminApi.updateTeacherLeaveStatus(session.token, Number(leaveActionForm.leaveRequestId), { action: leaveActionForm.action }))}>Submit leave action</button>
            <button type="button" className="button button--ghost" onClick={() => run('Get teacher leaves', 'Get teacher leaves', () => adminApi.getTeacherLeaves(session.token))}>Get teacher leaves</button>
          </div>
          </div>
        </fieldset>
      </SectionCard>
      ) : null}

      {activeTab === 'bulk' ? (
      <SectionCard title="Bulk class movement and reports" description="Maps to bulk assign/deassign APIs and report endpoints.">
        <fieldset disabled={Boolean(busyAction)} style={{ border: 'none', padding: 0, margin: 0 }}>
          <div className="stack-md">
          <div className="form-grid">
            <FormField label="Class ID" name="classId" value={bulkForm.classId} onChange={updateForm(setBulkForm)} />
            <FormField label="Source class ID" name="sourceClassId" value={bulkForm.sourceClassId} onChange={updateForm(setBulkForm)} />
            <FormField label="Target class ID" name="transferTargetClassId" value={bulkForm.transferTargetClassId} onChange={updateForm(setBulkForm)} />
            <FormField label="Effective date" name="effectiveDate" type="date" value={bulkForm.effectiveDate} onChange={updateForm(setBulkForm)} />
            <FormField label="Student IDs CSV" name="studentIdsCsv" value={bulkForm.studentIdsCsv} onChange={updateForm(setBulkForm)} help="Example: 1,2,3" />
          </div>
          <div className="inline-actions">
            <button type="button" className="button button--primary" onClick={() => run('Bulk assign students', 'Bulk assign students', () => adminApi.bulkAssignStudentsToClass(session.token, Number(bulkForm.classId), { studentIds: parseStudentIds(bulkForm.studentIdsCsv), effectiveDate: bulkForm.effectiveDate }))}>Assign students</button>
            <button type="button" className="button button--soft" onClick={() => run('Bulk deassign students', 'Bulk deassign students', () => adminApi.bulkDeassignStudentsFromClass(session.token, Number(bulkForm.sourceClassId), { studentIds: parseStudentIds(bulkForm.studentIdsCsv), transferTargetClassId: Number(bulkForm.transferTargetClassId), effectiveDate: bulkForm.effectiveDate }))}>Deassign students</button>
            <button type="button" className="button button--soft" onClick={() => run('Assign report', 'Assign report', () => adminApi.bulkAssignStudentsToClassReport(session.token, Number(bulkForm.classId), { studentIds: parseStudentIds(bulkForm.studentIdsCsv), effectiveDate: bulkForm.effectiveDate }))}>Assign report</button>
            <button type="button" className="button button--ghost" onClick={() => run('Deassign report', 'Deassign report', () => adminApi.bulkDeassignStudentsFromClassReport(session.token, Number(bulkForm.sourceClassId), { studentIds: parseStudentIds(bulkForm.studentIdsCsv), transferTargetClassId: Number(bulkForm.transferTargetClassId), effectiveDate: bulkForm.effectiveDate }))}>Deassign report</button>
          </div>

          <div className="inline-actions">
            <button
              type="button"
              className="button button--ghost"
              onClick={() =>
                setReportForm((current) => ({
                  ...current,
                  classId: '1',
                  year: String(new Date().getFullYear()),
                  month: String(new Date().getMonth() + 1),
                  months: '6',
                }))
              }
            >
              Use report preset
            </button>
          </div>

          <div className="form-grid">
            <FormField label="Report class ID" name="classId" value={reportForm.classId} onChange={updateForm(setReportForm)} />
            <FormField label="Report year" name="year" value={reportForm.year} onChange={updateForm(setReportForm)} />
            <FormField label="Report month" name="month" value={reportForm.month} onChange={updateForm(setReportForm)} />
            <FormField label="Exam ID" name="examId" value={reportForm.examId} onChange={updateForm(setReportForm)} />
            <FormField label="Trend months" name="months" value={reportForm.months} onChange={updateForm(setReportForm)} />
          </div>
          <div className="inline-actions">
            <button type="button" className="button button--primary" onClick={() => run('Dashboard aggregates', 'Dashboard aggregates', () => adminApi.getDashboardAggregates(session.token))}>Dashboard aggregates</button>
            <button type="button" className="button button--soft" onClick={() => run('Dashboard trends', 'Dashboard trends', () => adminApi.getDashboardTrends(session.token, Number(reportForm.months)))}>Dashboard trends</button>
            <button type="button" className="button button--soft" onClick={() => run('Class-wise snapshot', 'Class-wise snapshot', () => adminApi.getClassWiseSnapshot(session.token))}>Class-wise snapshot</button>
            <button type="button" className="button button--soft" onClick={() => run('Monthly attendance report', 'Monthly attendance report', () => adminApi.getMonthlyAttendanceReport(session.token, { classId: Number(reportForm.classId), year: Number(reportForm.year), month: Number(reportForm.month) }))}>Monthly attendance</button>
            <button type="button" className="button button--ghost" onClick={() => run('Exam marks report', 'Exam marks report', () => adminApi.getExamMarksReport(session.token, Number(reportForm.examId)))}>Exam marks report</button>
          </div>
          </div>
        </fieldset>
      </SectionCard>
      ) : null}

      {activeTab === 'finance' ? (
      <SectionCard title="Fees, notices, downloads, and sessions" description="Maps to /api/admin/fees, /api/admin/notices, /api/admin/download-center, /api/admin/system-settings, and /api/admin/academic-sessions.">
        <fieldset disabled={Boolean(busyAction)} style={{ border: 'none', padding: 0, margin: 0 }}>
          <div className="stack-md">
          <div className="form-grid">
            <SelectField
              label="Fee student"
              name="studentId"
              value={feeForm.studentId}
              onChange={updateForm(setFeeForm)}
              options={[
                { value: '', label: 'Select student' },
                ...students.map((student) => ({
                  value: String(student.id),
                  label: `${student.name} • ${formatClassLabel(student)}`,
                })),
              ]}
            />
            <FormField label="Fee title" name="title" value={feeForm.title} onChange={updateForm(setFeeForm)} />
            <FormField label="Term name" name="termName" value={feeForm.termName} onChange={updateForm(setFeeForm)} />
            <FormField label="Amount" name="amount" type="number" value={feeForm.amount} onChange={updateForm(setFeeForm)} />
            <FormField label="Due date" name="dueDate" type="date" value={feeForm.dueDate} onChange={updateForm(setFeeForm)} />
          </div>
          <div className="inline-actions">
            <button type="button" className="button button--primary" onClick={() => run('Create fee record', 'Create fee record', () => adminApi.createFeeRecord(session.token, { studentId: Number(feeForm.studentId), title: feeForm.title, termName: feeForm.termName, amount: Number(feeForm.amount), dueDate: feeForm.dueDate }))}>Create fee record</button>
            <button type="button" className="button button--soft" onClick={() => run('Get fee records', 'Get fee records', () => adminApi.getFeeRecords(session.token, Number(feeForm.studentId)))}>Get fee records</button>
            <button type="button" className="button button--ghost" onClick={() => run('Get payment transactions', 'Get payment transactions', () => adminApi.getPaymentTransactions(session.token))}>Get payment transactions</button>
          </div>

          <div className="form-grid">
            <FormField label="Notice title" name="title" value={noticeForm.title} onChange={updateForm(setNoticeForm)} />
            <FormField label="Class ID" name="classId" value={noticeForm.classId} onChange={updateForm(setNoticeForm)} />
            <SelectField label="Notify students" name="notifyStudents" value={String(noticeForm.notifyStudents)} onChange={(event) => setNoticeForm((current) => ({ ...current, notifyStudents: event.target.value === 'true' }))} options={[{ value: 'true', label: 'Yes' }, { value: 'false', label: 'No' }]} />
            <SelectField label="Notify parents" name="notifyParents" value={String(noticeForm.notifyParents)} onChange={(event) => setNoticeForm((current) => ({ ...current, notifyParents: event.target.value === 'true' }))} options={[{ value: 'true', label: 'Yes' }, { value: 'false', label: 'No' }]} />
            <SelectField label="Notify teachers" name="notifyTeachers" value={String(noticeForm.notifyTeachers)} onChange={(event) => setNoticeForm((current) => ({ ...current, notifyTeachers: event.target.value === 'true' }))} options={[{ value: 'true', label: 'Yes' }, { value: 'false', label: 'No' }]} />
          </div>
          <TextAreaField label="Notice message" name="message" value={noticeForm.message} onChange={updateForm(setNoticeForm)} rows={3} />
          <button type="button" className="button button--soft" onClick={() => run('Publish notice', 'Publish notice', () => adminApi.publishNotice(session.token, { ...noticeForm, classId: Number(noticeForm.classId) }))}>Publish notice</button>

          <div className="form-grid">
            <FormField label="Resource ID (update/delete)" name="resourceId" value={downloadForm.resourceId} onChange={updateForm(setDownloadForm)} />
            <FormField label="Resource title" name="title" value={downloadForm.title} onChange={updateForm(setDownloadForm)} />
            <FormField label="Category" name="category" value={downloadForm.category} onChange={updateForm(setDownloadForm)} />
            <FormField label="Subject" name="subjectName" value={downloadForm.subjectName} onChange={updateForm(setDownloadForm)} />
            <FormField label="Class ID" name="classId" value={downloadForm.classId} onChange={updateForm(setDownloadForm)} />
            <FormField label="File name" name="fileName" value={downloadForm.fileName} onChange={updateForm(setDownloadForm)} />
            <FormField label="File URL" name="fileUrl" value={downloadForm.fileUrl} onChange={updateForm(setDownloadForm)} />
          </div>
          <TextAreaField label="Description" name="description" value={downloadForm.description} onChange={updateForm(setDownloadForm)} rows={3} />
          <div className="inline-actions">
            <button type="button" className="button button--primary" onClick={() => run('Create download resource', 'Create download resource', () => adminApi.createDownloadCenterResource(session.token, { ...downloadForm, classId: Number(downloadForm.classId) }))}>Create resource</button>
            <button type="button" className="button button--soft" onClick={() => run('Update download resource', 'Update download resource', () => adminApi.updateDownloadCenterResource(session.token, Number(downloadForm.resourceId), { ...downloadForm, classId: Number(downloadForm.classId) }))}>Update resource</button>
            <button type="button" className="button button--soft" onClick={() => run('Delete download resource', 'Delete download resource', () => adminApi.deleteDownloadCenterResource(session.token, Number(downloadForm.resourceId)))}>Delete resource</button>
            <button type="button" className="button button--ghost" onClick={() => run('Get download center resources', 'Get download center resources', () => adminApi.getDownloadCenterResources(session.token))}>Get resources</button>
          </div>

          <div className="form-grid">
            <FormField label="Session ID" name="sessionId" value={sessionForm.sessionId} onChange={updateForm(setSessionForm)} />
            <FormField label="Session name" name="name" value={sessionForm.name} onChange={updateForm(setSessionForm)} />
            <FormField label="Start date" name="startDate" type="date" value={sessionForm.startDate} onChange={updateForm(setSessionForm)} />
            <FormField label="End date" name="endDate" type="date" value={sessionForm.endDate} onChange={updateForm(setSessionForm)} />
            <SelectField label="Active" name="active" value={String(sessionForm.active)} onChange={(event) => setSessionForm((current) => ({ ...current, active: event.target.value === 'true' }))} options={[{ value: 'true', label: 'True' }, { value: 'false', label: 'False' }]} />
          </div>
          <div className="inline-actions">
            <button type="button" className="button button--primary" onClick={() => run('Create academic session', 'Create academic session', () => adminApi.createAcademicSession(session.token, sessionForm))}>Create session</button>
            <button type="button" className="button button--soft" onClick={() => run('Update academic session', 'Update academic session', () => adminApi.updateAcademicSession(session.token, Number(sessionForm.sessionId), sessionForm))}>Update session</button>
            <button type="button" className="button button--soft" onClick={() => run('Activate academic session', 'Activate academic session', () => adminApi.activateAcademicSession(session.token, Number(sessionForm.sessionId)))}>Activate session</button>
            <button type="button" className="button button--ghost" onClick={() => run('Get academic sessions', 'Get academic sessions', () => adminApi.getAcademicSessions(session.token))}>Get sessions</button>
          </div>

          <div className="form-grid">
            <FormField label="School name" name="schoolName" value={settingsForm.schoolName} onChange={updateForm(setSettingsForm)} />
            <FormField label="School code" name="schoolCode" value={settingsForm.schoolCode} onChange={updateForm(setSettingsForm)} />
            <FormField label="Address" name="schoolAddress" value={settingsForm.schoolAddress} onChange={updateForm(setSettingsForm)} />
            <FormField label="Academic session" name="currentAcademicSession" value={settingsForm.currentAcademicSession} onChange={updateForm(setSettingsForm)} />
            <FormField label="Session start month" name="sessionStartMonth" type="number" value={settingsForm.sessionStartMonth} onChange={updateForm(setSettingsForm)} />
            <FormField label="Logo URL" name="schoolLogoUrl" value={settingsForm.schoolLogoUrl} onChange={updateForm(setSettingsForm)} />
          </div>
          <div className="inline-actions">
            <button type="button" className="button button--soft" onClick={() => run('Get system settings', 'Get system settings', () => adminApi.getSystemSettings(session.token))}>Get settings</button>
            <button type="button" className="button button--ghost" onClick={() => run('Update system settings', 'Update system settings', () => adminApi.updateSystemSettings(session.token, { ...settingsForm, sessionStartMonth: Number(settingsForm.sessionStartMonth) }))}>Update settings</button>
            <button type="button" className="button button--soft" onClick={() => run('Get fee summary report', 'Get fee summary report', () => adminApi.getFeeSummaryReport(session.token))}>Fee summary report</button>
            <button type="button" className="button button--ghost" onClick={() => run('Get student filtered report', 'Get student filtered report', () => adminApi.getStudentFilteredReport(session.token, { category: 'GENERAL', gender: 'MALE', rteBeneficiary: false }))}>Student filtered report</button>
          </div>
          </div>
        </fieldset>
      </SectionCard>
      ) : null}

      {Array.isArray(output) ? (
        <SectionCard title="Latest API output" description="Use this output block to validate payload structures while integrating new UI flows.">
          <DataTable
            columns={Object.keys(output[0] || {}).slice(0, 6).map((key) => ({
              key,
              label: key,
              render: (row) => {
                const value = row[key];
                if (typeof value === 'boolean') {
                  return <StatusBadge value={value ? 'TRUE' : 'FALSE'} tone={value ? 'success' : 'neutral'} />;
                }
                if (key.toLowerCase().includes('date') || key.toLowerCase().includes('at')) {
                  return typeof value === 'string' ? formatDateTime(value) : toJson(value);
                }
                return typeof value === 'object' && value !== null ? toJson(value) : String(value ?? '-');
              },
            }))}
            rows={output}
            emptyMessage="No rows returned."
          />
        </SectionCard>
      ) : output ? (
        <SectionCard title="Latest API output" description="Raw JSON response.">
          <pre className="empty-state" style={{ whiteSpace: 'pre-wrap' }}>{toJson(output)}</pre>
        </SectionCard>
      ) : null}
    </div>
  );
}

