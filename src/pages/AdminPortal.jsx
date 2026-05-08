import { useEffect, useMemo, useState } from 'react';
import AdminOperationsPanel from '../components/AdminOperationsPanel';
import DataTable from '../components/DataTable';
import { CheckboxField, FormField, SelectField } from '../components/FormField';
import MetricCard from '../components/MetricCard';
import SectionCard from '../components/SectionCard';
import StatusBadge from '../components/StatusBadge';
import { adminApi } from '../lib/api';
import { formatClassLabel, formatDate, formatEnum, formatTime, joinList } from '../lib/format';

const emptyTeacherForm = {
  name: '',
  email: '',
  phoneNumber: '',
  subjects: '',
  maxClassLevel: '',
  username: '',
  password: '',
};

const emptyStudentForm = {
  name: '',
  email: '',
  admissionDate: '',
  classId: '',
  category: '',
  gender: '',
  rteBeneficiary: false,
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
  startTime: '09:00:00',
  endTime: '12:00:00',
  examRoom: '',
  fullMarks: '100',
  passingMarks: '35',
  academicYear: String(new Date().getFullYear()),
  classId: '',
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

function compactObject(input) {
  return Object.fromEntries(
    Object.entries(input).filter(([, value]) => value !== undefined && value !== null && value !== ''),
  );
}

function parseSubjects(value) {
  return value
    .split(',')
    .map((item) => item.trim())
    .filter(Boolean);
}

function isUpcoming(examDate) {
  if (!examDate) {
    return false;
  }

  const today = new Date();
  today.setHours(0, 0, 0, 0);
  const date = new Date(examDate);
  return !Number.isNaN(date.getTime()) && date >= today;
}

function flattenStudentExamSchedule(groups) {
  if (!Array.isArray(groups)) {
    return [];
  }

  return groups.flatMap((group) =>
    (group.exams || []).map((exam) => ({
      id: `${group.studentId}-${exam.examId}`,
      studentId: group.studentId,
      studentName: group.studentName,
      classId: group.classId,
      className: group.className,
      section: group.section,
      examId: exam.examId,
      title: exam.title,
      subject: exam.subject,
      examDate: exam.examDate,
      startTime: exam.startTime,
      endTime: exam.endTime,
      examRoom: exam.examRoom,
      fullMarks: exam.fullMarks,
      pendingMarksCount: exam.pendingMarksCount,
      upcoming: exam.upcoming,
    })),
  );
}

function buildTeacherPayload(form, editing) {
  const payload = {
    name: form.name,
    email: form.email,
    phoneNumber: form.phoneNumber,
    subjects: parseSubjects(form.subjects),
    maxClassLevel: form.maxClassLevel ? Number(form.maxClassLevel) : null,
    username: form.username || undefined,
    password: form.password || undefined,
  };

  if (!editing) {
    return payload;
  }

  return compactObject(payload);
}

function buildStudentPayload(form, editing) {
  const payload = {
    name: form.name,
    email: form.email,
    admissionDate: form.admissionDate,
    classId: form.classId ? Number(form.classId) : null,
    category: form.category || null,
    gender: form.gender || null,
    rteBeneficiary: Boolean(form.rteBeneficiary),
    username: form.username || undefined,
    password: form.password || undefined,
  };

  if (!editing) {
    return payload;
  }

  return compactObject(payload);
}

function buildParentPayload(form, editing) {
  const payload = {
    name: form.name,
    email: form.email,
    phoneNumber: form.phoneNumber,
    username: form.username || undefined,
    password: form.password || undefined,
  };

  if (!editing) {
    return payload;
  }

  return compactObject(payload);
}

function buildExamPayload(form) {
  return {
    title: form.title,
    subject: form.subject,
    examDate: form.examDate,
    startTime: form.startTime,
    endTime: form.endTime,
    examRoom: form.examRoom,
    fullMarks: Number(form.fullMarks),
    passingMarks: Number(form.passingMarks),
    academicYear: Number(form.academicYear),
    classId: Number(form.classId),
  };
}

function toneForLeave(status) {
  const value = String(status || 'PENDING').toUpperCase();
  if (value === 'APPROVED') return 'success';
  if (value === 'REJECTED') return 'warn';
  return 'info';
}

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

  const [studentsTab, setStudentsTab] = useState('search');
  const [parentsTab, setParentsTab] = useState('search');
  const [examsTab, setExamsTab] = useState('planner');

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

  const [teacherSearchForm, setTeacherSearchForm] = useState({
    name: '',
    mobileNumber: '',
    email: '',
    subject: '',
  });
  const [teacherSearchResults, setTeacherSearchResults] = useState(null);

  const [studentSearchForm, setStudentSearchForm] = useState({
    name: '',
    className: '',
    section: '',
    parentName: '',
    mobileNumber: '',
    classTeacherName: '',
    category: '',
    gender: '',
    rteBeneficiary: '',
  });
  const [studentSearchResults, setStudentSearchResults] = useState(null);
  const [studentSearchSummary, setStudentSearchSummary] = useState(null);
  const [selectedStudentDetail, setSelectedStudentDetail] = useState(null);

  const [parentSearchForm, setParentSearchForm] = useState({
    studentName: '',
    className: '',
    section: '',
    mobileNumber: '',
  });
  const [parentSearchResults, setParentSearchResults] = useState(null);

  const [examSearchForm, setExamSearchForm] = useState({
    classId: '',
    academicYear: '',
    subject: '',
    scope: 'UPCOMING',
  });
  const [examSearchResults, setExamSearchResults] = useState(null);
  const [examSearchSummary, setExamSearchSummary] = useState(null);

  const [studentExamSearchForm, setStudentExamSearchForm] = useState({
    studentName: '',
    className: '',
    section: '',
    upcomingOnly: 'true',
  });
  const [studentExamSearchResults, setStudentExamSearchResults] = useState(null);

  const [selectedExamId, setSelectedExamId] = useState('');
  const [examDetails, setExamDetails] = useState(null);
  const [examAttendanceSummary, setExamAttendanceSummary] = useState(null);
  const [marksRegisterTeacherId, setMarksRegisterTeacherId] = useState('');
  const [marksRegisterRows, setMarksRegisterRows] = useState([]);
  const [marksRegisterReport, setMarksRegisterReport] = useState(null);
  const [examInsightLoading, setExamInsightLoading] = useState(false);

  const [teacherClassForm, setTeacherClassForm] = useState({
    teacherId: '',
    classId: '',
    subjectName: '',
  });

  const [substitutionFilters, setSubstitutionFilters] = useState({
    classId: '',
    timeOfDay: '',
  });
  const [substitutionOverrides, setSubstitutionOverrides] = useState({});

  async function loadPortalSnapshot() {
    const [
      schoolResponse,
      teachersResponse,
      studentsResponse,
      parentsResponse,
      examsResponse,
      leavesResponse,
      substitutionsResponse,
      classesResponse,
    ] = await Promise.all([
      adminApi.getSchool(session.token),
      adminApi.getTeachers(session.token),
      adminApi.getStudents(session.token),
      adminApi.getParents(session.token),
      adminApi.getExams(session.token),
      adminApi.getTeacherLeaves(session.token).catch(() => []),
      adminApi.getTeacherSubstitutions(session.token).catch(() => []),
      adminApi.getClasses(session.token).catch(() => []),
    ]);

    return {
      schoolResponse,
      teachersResponse,
      studentsResponse,
      parentsResponse,
      examsResponse,
      leavesResponse,
      substitutionsResponse,
      classesResponse,
    };
  }

  function applySnapshot(snapshot) {
    const nextTeachers = Array.isArray(snapshot.teachersResponse) ? snapshot.teachersResponse : [];
    const nextStudents = Array.isArray(snapshot.studentsResponse) ? snapshot.studentsResponse : [];
    const nextParents = Array.isArray(snapshot.parentsResponse) ? snapshot.parentsResponse : [];
    const nextClasses = Array.isArray(snapshot.classesResponse) ? snapshot.classesResponse : [];
    const nextExams = Array.isArray(snapshot.examsResponse)
      ? [...snapshot.examsResponse].sort((left, right) => String(left.examDate).localeCompare(String(right.examDate)))
      : [];

    setSchool(snapshot.schoolResponse);
    setTeachers(nextTeachers);
    setStudents(nextStudents);
    setParents(nextParents);
    setExams(nextExams);
    setTeacherLeaves(Array.isArray(snapshot.leavesResponse) ? snapshot.leavesResponse : []);
    setSubstitutions(Array.isArray(snapshot.substitutionsResponse) ? snapshot.substitutionsResponse : []);
    setClasses(nextClasses);
    setSchoolForm({
      name: snapshot.schoolResponse?.name || '',
      code: snapshot.schoolResponse?.code || '',
    });
    setAssignmentForm((current) => ({
      studentId: current.studentId || String(nextStudents[0]?.id || ''),
      parentId: current.parentId || String(nextParents[0]?.id || ''),
      teacherId: current.teacherId || String(nextTeachers[0]?.id || ''),
    }));
  }

  useEffect(() => {
    let active = true;

    async function loadPortal() {
      try {
        setLoading(true);
        setError('');
        const snapshot = await loadPortalSnapshot();

        if (!active) {
          return;
        }

        applySnapshot(snapshot);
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
      const { name, value, type, checked } = event.target;
      setter((current) => ({
        ...current,
        [name]: type === 'checkbox' ? checked : value,
      }));
    };
  }

  function clearEntityFeedback() {
    setError('');
    setMessage('');
  }

  async function refreshAll() {
    try {
      setRefreshing(true);
      setError('');
      const snapshot = await loadPortalSnapshot();
      applySnapshot(snapshot);
    } catch (refreshError) {
      setError(refreshError.message);
    } finally {
      setRefreshing(false);
    }
  }

  function guessTeacherIdForExam(exam) {
    const examSubject = String(exam?.subject || '').toLowerCase();
    const teacher = teachers.find((item) =>
      (item.subjects || []).some((subject) => String(subject).toLowerCase() === examSubject),
    );
    return teacher?.id || '';
  }

  function buildMarksRegisterSeed(exam) {
    return students
      .filter((student) => Number(student.classId) === Number(exam?.classId))
      .map((student) => ({
        studentId: student.id,
        studentName: student.name,
        classLabel: formatClassLabel(student),
        examAttended: true,
        score: '',
        remarks: '',
      }));
  }

  async function loadExamInsights(examId, options = {}) {
    const { announce = true, resetRegister = true } = options;
    if (announce) {
      clearEntityFeedback();
    }

    try {
      setExamInsightLoading(true);
      const [detailsResponse, attendanceResponse] = await Promise.all([
        adminApi.getExamDetails(session.token, examId),
        adminApi.getExamAttendanceSummary(session.token, examId),
      ]);

      setSelectedExamId(String(examId));
      setExamDetails(detailsResponse);
      setExamAttendanceSummary(attendanceResponse);
      if (resetRegister) {
        setMarksRegisterTeacherId(String(guessTeacherIdForExam(detailsResponse.exam) || ''));
        setMarksRegisterRows(buildMarksRegisterSeed(detailsResponse.exam));
        setMarksRegisterReport(null);
      }
      if (announce) {
        setMessage('Exam insights loaded successfully.');
      }
    } catch (examError) {
      setError(examError.message);
    } finally {
      setExamInsightLoading(false);
    }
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
      const payload = buildTeacherPayload(teacherForm, Boolean(editingTeacherId));

      if (editingTeacherId) {
        await adminApi.updateTeacher(session.token, editingTeacherId, payload);
        setMessage('Teacher updated successfully.');
      } else {
        await adminApi.createTeacher(session.token, payload);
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
      const payload = buildStudentPayload(studentForm, Boolean(editingStudentId));

      if (editingStudentId) {
        await adminApi.updateStudent(session.token, editingStudentId, payload);
        setMessage('Student updated successfully.');
      } else {
        await adminApi.createStudent(session.token, payload);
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
      const payload = buildParentPayload(parentForm, Boolean(editingParentId));

      if (editingParentId) {
        await adminApi.updateParent(session.token, editingParentId, payload);
        setMessage('Parent updated successfully.');
      } else {
        await adminApi.createParent(session.token, payload);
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
      const payload = buildExamPayload(examForm);

      if (editingExamId) {
        await adminApi.updateExam(session.token, editingExamId, payload);
        setMessage('Exam updated successfully. Notifications were triggered by the backend for linked students, parents, and teachers.');
      } else {
        await adminApi.createExam(session.token, payload);
        setMessage('Exam created successfully. Notifications were triggered by the backend for linked students, parents, and teachers.');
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

  async function handleTeacherSearch(event) {
    event.preventDefault();
    clearEntityFeedback();

    try {
      const response = await adminApi.searchTeachers(session.token, teacherSearchForm);
      setTeacherSearchResults(Array.isArray(response?.teachers) ? response.teachers : []);
      setMessage(`Teacher search returned ${response?.totalResults ?? 0} result(s).`);
    } catch (searchError) {
      setError(searchError.message);
    }
  }

  async function handleStudentSearch(event) {
    event.preventDefault();
    clearEntityFeedback();

    try {
      const response = await adminApi.searchStudents(session.token, {
        ...studentSearchForm,
        rteBeneficiary:
          studentSearchForm.rteBeneficiary === ''
            ? undefined
            : studentSearchForm.rteBeneficiary === 'true',
      });

      setStudentSearchResults(Array.isArray(response?.students) ? response.students : []);
      setStudentSearchSummary(response);
      setMessage(`Student search returned ${response?.totalResults ?? 0} result(s).`);
    } catch (searchError) {
      setError(searchError.message);
    }
  }

  async function handleLoadStudentDetails(studentId) {
    clearEntityFeedback();

    try {
      const details = await adminApi.getStudentDetails(session.token, studentId);
      setSelectedStudentDetail(details);
      setMessage('Student detail loaded successfully.');
    } catch (detailsError) {
      setError(detailsError.message);
    }
  }

  async function handleParentSearch(event) {
    event.preventDefault();
    clearEntityFeedback();

    try {
      const response = await adminApi.searchStudents(session.token, {
        name: parentSearchForm.studentName || undefined,
        className: parentSearchForm.className || undefined,
        section: parentSearchForm.section || undefined,
        mobileNumber: parentSearchForm.mobileNumber || undefined,
      });

      const groupedParents = new Map();
      (response?.students || []).forEach((student) => {
        (student.parents || []).forEach((parent) => {
          const key = String(parent.parentId);
          const current = groupedParents.get(key) || {
            id: parent.parentId,
            name: parent.parentName,
            email: parent.email,
            phoneNumber: parent.phoneNumber,
            matchedChildren: [],
          };
          current.matchedChildren.push(
            `${student.studentName}${student.className ? ` • ${student.className}` : ''}${student.section ? ` / ${student.section}` : ''}`,
          );
          groupedParents.set(key, current);
        });
      });

      setParentSearchResults(Array.from(groupedParents.values()));
      setMessage(`Parent lookup returned ${groupedParents.size} parent record(s).`);
    } catch (searchError) {
      setError(searchError.message);
    }
  }

  async function handleExamSearch(event) {
    event.preventDefault();
    clearEntityFeedback();

    try {
      const scope = examSearchForm.scope;
      const response = await adminApi.searchExams(session.token, {
        classId: examSearchForm.classId || undefined,
        academicYear: examSearchForm.academicYear || undefined,
        subject: examSearchForm.subject || undefined,
        upcomingOnly: scope === 'UPCOMING' ? 'true' : undefined,
        currentYearOnly: scope === 'CURRENT_YEAR' ? 'true' : undefined,
      });

      setExamSearchResults(Array.isArray(response?.exams) ? response.exams : []);
      setExamSearchSummary(response);
      setMessage(`Exam search returned ${response?.totalResults ?? 0} result(s).`);
    } catch (searchError) {
      setError(searchError.message);
    }
  }

  async function handleStudentExamSearch(event) {
    event.preventDefault();
    clearEntityFeedback();

    try {
      const response = await adminApi.searchStudentExamSchedule(session.token, studentExamSearchForm);
      setStudentExamSearchResults(Array.isArray(response) ? response : []);
      setMessage(`Student exam schedule returned ${Array.isArray(response) ? response.length : 0} student match(es).`);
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
      setMessage('Teacher linked to class successfully.');
      setTeacherClassForm({ teacherId: '', classId: '', subjectName: '' });
      await refreshAll();
    } catch (assignError) {
      setError(assignError.message);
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
      setMessage('Substitute teacher updated successfully.');
      await refreshAll();
    } catch (overrideError) {
      setError(overrideError.message);
    }
  }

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

  async function handleSubmitMarksRegister(event) {
    event.preventDefault();
    clearEntityFeedback();

    if (!selectedExamId) {
      setError('Load an exam insight first.');
      return;
    }

    if (!marksRegisterTeacherId) {
      setError('Select the teacher responsible for this marks register.');
      return;
    }

    const marks = marksRegisterRows
      .filter((row) => !row.examAttended || row.score !== '' || row.remarks.trim())
      .map((row) => ({
        studentId: Number(row.studentId),
        examAttended: Boolean(row.examAttended),
        score: row.examAttended && row.score !== '' ? Number(row.score) : null,
        remarks: row.remarks.trim() || null,
      }));

    if (!marks.length) {
      setError('Enter at least one marks row or mark a student absent before submitting.');
      return;
    }

    try {
      const report = await adminApi.submitMarksRegister(session.token, Number(selectedExamId), {
        teacherId: Number(marksRegisterTeacherId),
        marks,
      });
      setMarksRegisterReport(report);
      await refreshAll();
      await loadExamInsights(Number(selectedExamId), { announce: false, resetRegister: false });
      setMessage('Marks register submitted successfully.');
    } catch (submitError) {
      setError(submitError.message);
    }
  }

  function startTeacherEdit(teacher) {
    setActiveSection('teachers');
    setEditingTeacherId(teacher.id);
    setTeacherForm({
      name: teacher.name || '',
      email: teacher.email || '',
      phoneNumber: teacher.phoneNumber || '',
      subjects: (teacher.subjects || []).join(', '),
      maxClassLevel: teacher.maxClassLevel ? String(teacher.maxClassLevel) : '',
      username: '',
      password: '',
    });
  }

  function startStudentEdit(student) {
    setActiveSection('students');
    setStudentsTab('form');
    setEditingStudentId(student.id);
    setStudentForm({
      name: student.name || '',
      email: student.email || '',
      admissionDate: student.admissionDate || '',
      classId: student.classId ? String(student.classId) : '',
      category: student.category || '',
      gender: student.gender || '',
      rteBeneficiary: Boolean(student.rteBeneficiary),
      username: '',
      password: '',
    });
  }

  function startParentEdit(parent) {
    setActiveSection('parents');
    setParentsTab('form');
    setEditingParentId(parent.id);
    setParentForm({
      name: parent.name || '',
      email: parent.email || '',
      phoneNumber: parent.phoneNumber || '',
      username: '',
      password: '',
    });
  }

  function startExamEdit(exam) {
    setActiveSection('exams');
    setExamsTab('form');
    setEditingExamId(exam.id);
    setExamForm({
      title: exam.title || '',
      subject: exam.subject || '',
      examDate: exam.examDate || '',
      startTime: exam.startTime || '09:00:00',
      endTime: exam.endTime || '12:00:00',
      examRoom: exam.examRoom || '',
      fullMarks: exam.fullMarks ? String(exam.fullMarks) : '',
      passingMarks: exam.passingMarks ? String(exam.passingMarks) : '',
      academicYear: exam.academicYear ? String(exam.academicYear) : String(new Date().getFullYear()),
      classId: exam.classId ? String(exam.classId) : '',
    });
  }

  const classOptions = useMemo(
    () => [
      { value: '', label: 'All classes' },
      ...classes.map((schoolClass) => ({
        value: String(schoolClass.id),
        label: formatClassLabel(schoolClass),
      })),
    ],
    [classes],
  );

  const classOptionsForForm = useMemo(
    () => [
      { value: '', label: 'Select class' },
      ...classes.map((schoolClass) => ({
        value: String(schoolClass.id),
        label: formatClassLabel(schoolClass),
      })),
    ],
    [classes],
  );

  const teacherOptions = useMemo(
    () => [
      { value: '', label: 'Select teacher' },
      ...teachers.map((teacher) => ({
        value: String(teacher.id),
        label: `${teacher.name} • ${joinList(teacher.subjects)}`,
      })),
    ],
    [teachers],
  );

  const studentOptions = useMemo(
    () => [
      { value: '', label: 'Select student' },
      ...students.map((student) => ({
        value: String(student.id),
        label: `${student.name} • ${formatClassLabel(student)}`,
      })),
    ],
    [students],
  );

  const parentOptions = useMemo(
    () => [
      { value: '', label: 'Select parent' },
      ...parents.map((parent) => ({
        value: String(parent.id),
        label: `${parent.name}${parent.phoneNumber ? ` • ${parent.phoneNumber}` : ''}`,
      })),
    ],
    [parents],
  );

  const filteredSubstitutions = useMemo(() => {
    const bucketFor = (row) => {
      const hour = Number(String(row?.startTime || '').slice(0, 2));
      if (!Number.isFinite(hour)) return 'UNKNOWN';
      if (hour < 12) return 'MORNING';
      if (hour < 15) return 'MIDDAY';
      return 'AFTERNOON';
    };

    return substitutions.filter((row) => {
      if (substitutionFilters.classId && String(row.classId || '') !== substitutionFilters.classId) {
        return false;
      }

      if (substitutionFilters.timeOfDay && bucketFor(row) !== substitutionFilters.timeOfDay) {
        return false;
      }

      return true;
    });
  }, [substitutionFilters, substitutions]);

  const flattenedStudentExamRows = useMemo(
    () => flattenStudentExamSchedule(studentExamSearchResults),
    [studentExamSearchResults],
  );

  const upcomingExam = useMemo(() => exams.find((exam) => isUpcoming(exam.examDate)) || exams[0], [exams]);
  const pendingLeaves = useMemo(
    () => teacherLeaves.filter((leave) => String(leave.status || 'PENDING').toUpperCase() === 'PENDING'),
    [teacherLeaves],
  );

  if (loading) {
    return <div className="loading-state">Loading admin workspace...</div>;
  }

  return (
    <div className="portal-page">
      <header className="page-hero">
        <div>
          <p className="eyebrow">Admin Workspace</p>
          <h1>Manage the complete school operation with search-first workflows.</h1>
          <p className="page-hero__copy">
            This workspace now reflects the richer backend for searchable teachers, deep student detail,
            exam planning, exam attendance insight, and admin-side marks register uploads.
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
            <MetricCard label="Teachers" value={teachers.length} helper="Educators currently available in the school." />
            <MetricCard label="Students" value={students.length} helper="Active student records in the system." />
            <MetricCard label="Parents" value={parents.length} helper="Parent accounts connected to the school." />
            <MetricCard label="Classes" value={classes.length} helper="Class-section combinations available for assignment." />
            <MetricCard
              label="Upcoming exam"
              value={upcomingExam ? upcomingExam.title : 'No exam yet'}
              helper={
                upcomingExam
                  ? `${formatDate(upcomingExam.examDate)} • ${formatClassLabel(upcomingExam)}`
                  : 'Create the first exam schedule.'
              }
            />
            <MetricCard
              label="Pending leaves"
              value={pendingLeaves.length}
              helper={pendingLeaves.length ? 'Teacher leave requests awaiting admin action.' : 'No leave approvals pending.'}
            />
            <MetricCard
              label="Substitutions"
              value={substitutions.length}
              helper="Auto-generated or manually adjusted substitution slots."
            />
          </div>

          <SectionCard title="School snapshot" description="A quick view into the current school owner, roster, and academic motion.">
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

          <SectionCard title="Recently managed lists" description="Use these edit and detail actions as quick shortcuts into the main workflows.">
            <div className="split-grid">
              <DataTable
                columns={[
                  { key: 'name', label: 'Teacher' },
                  { key: 'email', label: 'Email' },
                  { key: 'phoneNumber', label: 'Phone', render: (teacher) => teacher.phoneNumber || '—' },
                  { key: 'subjects', label: 'Subjects', render: (teacher) => joinList(teacher.subjects) },
                ]}
                rows={teachers.slice(0, 5)}
                emptyMessage="No teachers available yet."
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
                  { key: 'className', label: 'Class', render: (student) => formatClassLabel(student) },
                  { key: 'category', label: 'Category', render: (student) => student.category || '—' },
                ]}
                rows={students.slice(0, 5)}
                emptyMessage="No students available yet."
                renderActions={(student) => (
                  <div className="inline-actions">
                    <button type="button" className="button button--soft" onClick={() => startStudentEdit(student)}>
                      Edit
                    </button>
                    <button type="button" className="button button--ghost" onClick={() => handleLoadStudentDetails(student.id)}>
                      Details
                    </button>
                  </div>
                )}
              />
            </div>
          </SectionCard>
        </div>
      ) : null}

      {activeSection === 'school' ? (
        <SectionCard title="School profile" description="Maps to GET and PUT /api/admin/school.">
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
          <SectionCard title="Search teachers" description="Maps to GET /api/admin/teachers/search with name, mobile number, email, and subject filters.">
            <form className="form-stack" onSubmit={handleTeacherSearch}>
              <div className="form-grid">
                <FormField label="Teacher name" name="name" value={teacherSearchForm.name} onChange={updateForm(setTeacherSearchForm)} placeholder="e.g. Anita" />
                <FormField label="Mobile number" name="mobileNumber" value={teacherSearchForm.mobileNumber} onChange={updateForm(setTeacherSearchForm)} placeholder="e.g. 9000000001" />
                <FormField label="Email" name="email" value={teacherSearchForm.email} onChange={updateForm(setTeacherSearchForm)} placeholder="teacher@school.com" />
                <FormField label="Subject" name="subject" value={teacherSearchForm.subject} onChange={updateForm(setTeacherSearchForm)} placeholder="Mathematics" />
              </div>
              <div className="inline-actions">
                <button type="submit" className="button button--primary">Search teachers</button>
                <button
                  type="button"
                  className="button button--ghost"
                  onClick={() => {
                    setTeacherSearchForm({ name: '', mobileNumber: '', email: '', subject: '' });
                    setTeacherSearchResults(null);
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
                  { key: 'phoneNumber', label: 'Phone', render: (teacher) => teacher.phoneNumber || '—' },
                  { key: 'subjects', label: 'Subjects', render: (teacher) => joinList(teacher.subjects) },
                  { key: 'maxClassLevel', label: 'Max class level', render: (teacher) => teacher.maxClassLevel || '—' },
                ]}
                rows={teacherSearchResults ?? []}
                emptyMessage={
                  teacherSearchResults === null
                    ? 'Use the search form above to find teachers quickly.'
                    : 'No teachers matched the current filters.'
                }
                renderActions={(teacher) => (
                  <button type="button" className="button button--soft" onClick={() => startTeacherEdit(teacher)}>
                    Edit
                  </button>
                )}
              />
            </div>
          </SectionCard>

          <SectionCard title="Teacher directory" description="Maps to GET /api/admin/teachers.">
            <div className="catalog-grid" style={{ marginBottom: '1.15rem' }}>
              {teachers.slice(0, 8).map((teacher) => (
                <article className="catalog-card" key={teacher.id}>
                  <div className="catalog-card__avatar">
                    {(teacher.name || 'T').slice(0, 1).toUpperCase()}
                  </div>
                  <h3>{teacher.name}</h3>
                  <p className="catalog-card__meta">{teacher.email}</p>
                  <div className="chip-row">
                    {(teacher.subjects || []).slice(0, 3).map((subject) => (
                      <span className="chip" key={subject}>
                        {subject}
                      </span>
                    ))}
                  </div>
                  <div className="catalog-card__stats">
                    <span>{teacher.phoneNumber || 'Phone not set'}</span>
                    <span>Level {teacher.maxClassLevel || '—'}</span>
                  </div>
                  <div className="inline-actions">
                    <button type="button" className="button button--primary" onClick={() => startTeacherEdit(teacher)}>
                      Edit profile
                    </button>
                  </div>
                </article>
              ))}
            </div>

            <DataTable
              columns={[
                { key: 'name', label: 'Name' },
                { key: 'email', label: 'Email' },
                { key: 'phoneNumber', label: 'Phone', render: (teacher) => teacher.phoneNumber || '—' },
                { key: 'subjects', label: 'Subjects', render: (teacher) => joinList(teacher.subjects) },
                { key: 'maxClassLevel', label: 'Max class level', render: (teacher) => teacher.maxClassLevel || '—' },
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

          <SectionCard title={editingTeacherId ? 'Update teacher' : 'Create teacher'} description="Maps to POST and PUT /api/admin/teachers.">
            <form className="form-stack" onSubmit={handleTeacherSubmit}>
              <div className="form-grid">
                <FormField label="Name" name="name" value={teacherForm.name} onChange={updateForm(setTeacherForm)} required />
                <FormField label="Email" name="email" type="email" value={teacherForm.email} onChange={updateForm(setTeacherForm)} required />
                <FormField label="Phone number" name="phoneNumber" value={teacherForm.phoneNumber} onChange={updateForm(setTeacherForm)} required />
                <FormField
                  label="Subjects"
                  name="subjects"
                  value={teacherForm.subjects}
                  onChange={updateForm(setTeacherForm)}
                  placeholder="Mathematics, Science"
                  help="Use comma-separated subjects. These values are also used by the new teacher search API."
                  required
                />
                <FormField
                  label="Max class level"
                  name="maxClassLevel"
                  type="number"
                  value={teacherForm.maxClassLevel}
                  onChange={updateForm(setTeacherForm)}
                  placeholder="10"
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
            <>
              <SectionCard title="Search students" description="Maps to GET /api/admin/students/search and now supports parent mobile number plus deeper class and category filters.">
                <form className="form-stack" onSubmit={handleStudentSearch}>
                  <div className="form-grid">
                    <FormField label="Student name" name="name" value={studentSearchForm.name} onChange={updateForm(setStudentSearchForm)} placeholder="e.g. Priya Sharma" />
                    <SelectField label="Class" name="className" value={studentSearchForm.className} onChange={updateForm(setStudentSearchForm)} options={[{ value: '', label: 'Any class' }, ...classes.map((schoolClass) => ({ value: schoolClass.className || '', label: formatClassLabel(schoolClass) }))]} />
                    <FormField label="Section" name="section" value={studentSearchForm.section} onChange={updateForm(setStudentSearchForm)} />
                    <FormField label="Parent mobile number" name="mobileNumber" value={studentSearchForm.mobileNumber} onChange={updateForm(setStudentSearchForm)} placeholder="Filter by parent phone" />
                  </div>
                  <details style={{ margin: 0 }}>
                    <summary style={{ cursor: 'pointer' }}>More filters</summary>
                    <div className="form-grid" style={{ marginTop: '0.85rem' }}>
                      <FormField label="Parent name" name="parentName" value={studentSearchForm.parentName} onChange={updateForm(setStudentSearchForm)} />
                      <FormField label="Class teacher name" name="classTeacherName" value={studentSearchForm.classTeacherName} onChange={updateForm(setStudentSearchForm)} />
                      <FormField label="Category" name="category" value={studentSearchForm.category} onChange={updateForm(setStudentSearchForm)} />
                      <FormField label="Gender" name="gender" value={studentSearchForm.gender} onChange={updateForm(setStudentSearchForm)} />
                      <SelectField
                        label="RTE beneficiary"
                        name="rteBeneficiary"
                        value={studentSearchForm.rteBeneficiary}
                        onChange={updateForm(setStudentSearchForm)}
                        options={[
                          { value: '', label: 'Any' },
                          { value: 'true', label: 'Yes' },
                          { value: 'false', label: 'No' },
                        ]}
                      />
                    </div>
                  </details>
                  <div className="inline-actions">
                    <button type="submit" className="button button--primary">Search students</button>
                    <button
                      type="button"
                      className="button button--ghost"
                      onClick={() => {
                        setStudentSearchForm({
                          name: '',
                          className: '',
                          section: '',
                          parentName: '',
                          mobileNumber: '',
                          classTeacherName: '',
                          category: '',
                          gender: '',
                          rteBeneficiary: '',
                        });
                        setStudentSearchResults(null);
                        setStudentSearchSummary(null);
                        setSelectedStudentDetail(null);
                      }}
                    >
                      Clear
                    </button>
                  </div>
                </form>

                {studentSearchSummary ? (
                  <div className="metric-grid" style={{ marginTop: '1rem' }}>
                    <MetricCard label="Matches" value={studentSearchSummary.totalResults || 0} helper="Students found for the current filters." />
                    <MetricCard label="Parent mobile filter" value={studentSearchSummary.filters?.mobileNumber || 'Not used'} helper="Confirms the applied parent-phone lookup." />
                    <MetricCard label="Category" value={studentSearchSummary.filters?.category || 'Any'} helper="Shows the category filter sent to the backend." />
                  </div>
                ) : null}

                <div style={{ marginTop: '1rem' }}>
                  <DataTable
                    columns={[
                      { key: 'studentName', label: 'Student' },
                      { key: 'email', label: 'Email' },
                      { key: 'className', label: 'Class', render: (student) => formatClassLabel(student) },
                      {
                        key: 'parents',
                        label: 'Parents',
                        render: (student) =>
                          (student.parents || []).length
                            ? student.parents.map((parent) => `${parent.parentName}${parent.phoneNumber ? ` (${parent.phoneNumber})` : ''}`).join(', ')
                            : 'No parent linked',
                      },
                      { key: 'classTeacherName', label: 'Class teacher', render: (student) => student.classTeacherName || '—' },
                      { key: 'category', label: 'Category', render: (student) => student.category || '—' },
                      { key: 'gender', label: 'Gender', render: (student) => student.gender || '—' },
                      { key: 'rteBeneficiary', label: 'RTE', render: (student) => <StatusBadge value={student.rteBeneficiary ? 'YES' : 'NO'} tone={student.rteBeneficiary ? 'success' : 'neutral'} /> },
                    ]}
                    rows={studentSearchResults ?? []}
                    emptyMessage={
                      studentSearchResults === null
                        ? 'Use the search form above to find students and their linked parents.'
                        : 'No students matched the current filters.'
                    }
                    renderActions={(student) => (
                      <div className="inline-actions">
                        <button type="button" className="button button--soft" onClick={() => handleLoadStudentDetails(student.studentId)}>
                          Details
                        </button>
                        <button
                          type="button"
                          className="button button--ghost"
                          onClick={() =>
                            startStudentEdit(
                              students.find((entry) => entry.id === student.studentId) || {
                                id: student.studentId,
                                name: student.studentName,
                                email: student.email,
                                classId: student.classId,
                                className: student.className,
                                section: student.section,
                                category: student.category,
                                gender: student.gender,
                                rteBeneficiary: student.rteBeneficiary,
                              },
                            )
                          }
                        >
                          Edit
                        </button>
                      </div>
                    )}
                  />
                </div>
              </SectionCard>

              {selectedStudentDetail ? (
                <SectionCard title="Student detail view" description="Maps to GET /api/admin/students/{studentId}/details and includes parents, attendance, marks, and class teacher context.">
                  <div className="stack-md">
                    <div className="student-spotlight">
                      <div className="student-spotlight__hero">
                        <div className="student-spotlight__avatar">
                          {(selectedStudentDetail.student?.name || 'S').slice(0, 1).toUpperCase()}
                        </div>
                        <div>
                          <h3>{selectedStudentDetail.student?.name}</h3>
                          <p>{formatClassLabel(selectedStudentDetail.student)}</p>
                        </div>
                      </div>

                      <div className="student-spotlight__stats">
                        <div>
                          <span className="detail-grid__label">Admission</span>
                          <strong>{formatDate(selectedStudentDetail.student?.admissionDate)}</strong>
                        </div>
                        <div>
                          <span className="detail-grid__label">Category</span>
                          <strong>{selectedStudentDetail.student?.category || '—'}</strong>
                        </div>
                        <div>
                          <span className="detail-grid__label">Class teacher</span>
                          <strong>{selectedStudentDetail.classTeacher?.name || 'Not assigned yet'}</strong>
                        </div>
                        <div>
                          <span className="detail-grid__label">Teacher subjects</span>
                          <strong>{joinList(selectedStudentDetail.classTeacher?.subjects || [])}</strong>
                        </div>
                        <div>
                          <span className="detail-grid__label">Gender</span>
                          <strong>{selectedStudentDetail.student?.gender || '—'}</strong>
                        </div>
                        <div>
                          <span className="detail-grid__label">RTE beneficiary</span>
                          <strong>{selectedStudentDetail.student?.rteBeneficiary ? 'Yes' : 'No'}</strong>
                        </div>
                      </div>
                    </div>

                    <div className="chip-row">
                      {(selectedStudentDetail.parents || []).length ? (
                        selectedStudentDetail.parents.map((parent) => (
                          <span className="chip" key={parent.parentId}>
                            {parent.parentName}
                            {parent.phoneNumber ? ` • ${parent.phoneNumber}` : ''}
                          </span>
                        ))
                      ) : (
                        <span className="empty-inline">No parent links available yet.</span>
                      )}
                    </div>

                    <div className="split-grid">
                      <DataTable
                        columns={[
                          { key: 'attendanceDate', label: 'Attendance date', render: (entry) => formatDate(entry.attendanceDate) },
                          { key: 'status', label: 'Status', render: (entry) => <StatusBadge value={entry.status} tone={entry.status === 'PRESENT' ? 'success' : 'warn'} /> },
                          { key: 'teacherName', label: 'Marked by', render: (entry) => entry.teacherName || '—' },
                        ]}
                        rows={selectedStudentDetail.attendance || []}
                        emptyMessage="No attendance records returned."
                      />

                      <DataTable
                        columns={[
                          { key: 'examTitle', label: 'Exam' },
                          { key: 'subject', label: 'Subject' },
                          { key: 'examDate', label: 'Exam date', render: (entry) => formatDate(entry.examDate) },
                          { key: 'examAttended', label: 'Attendance', render: (entry) => <StatusBadge value={entry.examAttended ? 'ATTENDED' : 'ABSENT'} tone={entry.examAttended ? 'success' : 'warn'} /> },
                          { key: 'score', label: 'Score', render: (entry) => (entry.examAttended ? `${entry.score ?? '—'} / ${entry.fullMarks ?? '—'}` : 'Absent') },
                          { key: 'resultStatus', label: 'Result', render: (entry) => entry.resultStatus || '—' },
                        ]}
                        rows={selectedStudentDetail.marks || []}
                        emptyMessage="No marks records returned."
                      />
                    </div>
                  </div>
                </SectionCard>
              ) : null}

              <SectionCard title="Current student roster" description="Maps to GET /api/admin/students.">
                <DataTable
                  columns={[
                    { key: 'name', label: 'Name' },
                    { key: 'email', label: 'Email' },
                    { key: 'className', label: 'Class', render: (student) => formatClassLabel(student) },
                    { key: 'category', label: 'Category', render: (student) => student.category || '—' },
                    { key: 'gender', label: 'Gender', render: (student) => student.gender || '—' },
                    { key: 'rteBeneficiary', label: 'RTE', render: (student) => <StatusBadge value={student.rteBeneficiary ? 'YES' : 'NO'} tone={student.rteBeneficiary ? 'success' : 'neutral'} /> },
                  ]}
                  rows={students}
                  emptyMessage="No students found."
                  renderActions={(student) => (
                    <div className="inline-actions">
                      <button type="button" className="button button--soft" onClick={() => startStudentEdit(student)}>
                        Edit
                      </button>
                      <button type="button" className="button button--ghost" onClick={() => handleLoadStudentDetails(student.id)}>
                        Details
                      </button>
                    </div>
                  )}
                />
              </SectionCard>
            </>
          ) : null}

          {studentsTab === 'form' ? (
            <SectionCard title={editingStudentId ? 'Update student' : 'Create student'} description="Maps to POST and PUT /api/admin/students.">
              <form className="form-stack" onSubmit={handleStudentSubmit}>
                <div className="form-grid">
                  <FormField label="Name" name="name" value={studentForm.name} onChange={updateForm(setStudentForm)} required />
                  <FormField label="Email" name="email" type="email" value={studentForm.email} onChange={updateForm(setStudentForm)} required />
                  <FormField label="Admission date" name="admissionDate" type="date" value={studentForm.admissionDate} onChange={updateForm(setStudentForm)} required />
                  <SelectField label="Class" name="classId" value={studentForm.classId} onChange={updateForm(setStudentForm)} options={classOptionsForForm} required />
                  <FormField label="Category" name="category" value={studentForm.category} onChange={updateForm(setStudentForm)} placeholder="General / OBC / SC / ST" />
                  <FormField label="Gender" name="gender" value={studentForm.gender} onChange={updateForm(setStudentForm)} placeholder="Male / Female / Other" />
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
                <CheckboxField
                  label="RTE beneficiary"
                  name="rteBeneficiary"
                  checked={studentForm.rteBeneficiary}
                  onChange={updateForm(setStudentForm)}
                  help="This feeds both the student response and the richer admin search filters."
                />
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
              { id: 'search', label: 'Find parent by child' },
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
            <>
              <SectionCard title="Find parents through student search" description="Uses the richer student search API and now supports parent mobile lookups through matching student records.">
                <form className="form-stack" onSubmit={handleParentSearch}>
                  <div className="form-grid">
                    <FormField label="Student name" name="studentName" value={parentSearchForm.studentName} onChange={updateForm(setParentSearchForm)} placeholder="e.g. Priya Sharma" />
                    <SelectField label="Class" name="className" value={parentSearchForm.className} onChange={updateForm(setParentSearchForm)} options={[{ value: '', label: 'Any class' }, ...classes.map((schoolClass) => ({ value: schoolClass.className || '', label: formatClassLabel(schoolClass) }))]} />
                    <FormField label="Section" name="section" value={parentSearchForm.section} onChange={updateForm(setParentSearchForm)} />
                    <FormField label="Parent mobile number" name="mobileNumber" value={parentSearchForm.mobileNumber} onChange={updateForm(setParentSearchForm)} placeholder="Filter by parent's phone" />
                  </div>
                  <div className="inline-actions">
                    <button type="submit" className="button button--primary">Find parents</button>
                    <button
                      type="button"
                      className="button button--ghost"
                      onClick={() => {
                        setParentSearchForm({ studentName: '', className: '', section: '', mobileNumber: '' });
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
                      { key: 'phoneNumber', label: 'Phone', render: (parent) => parent.phoneNumber || '—' },
                      { key: 'email', label: 'Email', render: (parent) => parent.email || '—' },
                      {
                        key: 'matchedChildren',
                        label: 'Matched children',
                        render: (parent) => parent.matchedChildren.join(', '),
                      },
                    ]}
                    rows={parentSearchResults ?? []}
                    emptyMessage={
                      parentSearchResults === null
                        ? 'Search for a student to surface parent contact details.'
                        : 'No parents matched the current lookup.'
                    }
                    renderActions={(parent) => (
                      <button
                        type="button"
                        className="button button--soft"
                        onClick={() =>
                          startParentEdit(
                            parents.find((entry) => entry.id === parent.id) || {
                              id: parent.id,
                              name: parent.name,
                              email: parent.email,
                              phoneNumber: parent.phoneNumber,
                            },
                          )
                        }
                      >
                        Edit
                      </button>
                    )}
                  />
                </div>
              </SectionCard>

              <SectionCard title="Parent directory" description="Maps to GET /api/admin/parents.">
                <DataTable
                  columns={[
                    { key: 'name', label: 'Name' },
                    { key: 'email', label: 'Email' },
                    { key: 'phoneNumber', label: 'Phone', render: (parent) => parent.phoneNumber || '—' },
                    {
                      key: 'children',
                      label: 'Children',
                      render: (parent) =>
                        (parent.children || []).length
                          ? parent.children.map((child) => `${child.name} • ${formatClassLabel(child)}`).join(', ')
                          : 'No linked children',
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
            </>
          ) : null}

          {parentsTab === 'form' ? (
            <SectionCard title={editingParentId ? 'Update parent' : 'Create parent'} description="Maps to POST and PUT /api/admin/parents.">
              <form className="form-stack" onSubmit={handleParentSubmit}>
                <div className="form-grid">
                  <FormField label="Name" name="name" value={parentForm.name} onChange={updateForm(setParentForm)} required />
                  <FormField label="Email" name="email" type="email" value={parentForm.email} onChange={updateForm(setParentForm)} required />
                  <FormField label="Phone number" name="phoneNumber" value={parentForm.phoneNumber} onChange={updateForm(setParentForm)} required />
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
              { id: 'studentSearch', label: 'Student schedule' },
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
            <SectionCard title="Exam planner" description="Maps to GET /api/admin/exams and gives the admin a quick operational planner view.">
              <DataTable
                columns={[
                  { key: 'title', label: 'Title' },
                  { key: 'subject', label: 'Subject' },
                  { key: 'className', label: 'Class', render: (exam) => formatClassLabel(exam) },
                  { key: 'examDate', label: 'Exam date', render: (exam) => formatDate(exam.examDate) },
                  { key: 'startTime', label: 'Start', render: (exam) => formatTime(exam.startTime) },
                  { key: 'examRoom', label: 'Room', render: (exam) => exam.examRoom || '—' },
                  { key: 'fullMarks', label: 'Full marks', render: (exam) => exam.fullMarks ?? '—' },
                  { key: 'status', label: 'Timing', render: (exam) => <StatusBadge value={isUpcoming(exam.examDate) ? 'UPCOMING' : 'COMPLETED'} tone={isUpcoming(exam.examDate) ? 'info' : 'neutral'} /> },
                ]}
                rows={exams}
                emptyMessage="No exams found."
                renderActions={(exam) => (
                  <div className="inline-actions">
                    <button type="button" className="button button--soft" onClick={() => loadExamInsights(exam.id)}>
                      Insights
                    </button>
                    <button type="button" className="button button--ghost" onClick={() => startExamEdit(exam)}>
                      Edit
                    </button>
                  </div>
                )}
              />
            </SectionCard>
          ) : null}

          {examsTab === 'search' ? (
            <SectionCard title="Search exams" description="Maps to GET /api/admin/exams/search and now exposes planner counts like upcoming, completed, and pending marks.">
              <form className="form-stack" onSubmit={handleExamSearch}>
                <div className="form-grid">
                  <SelectField label="Class" name="classId" value={examSearchForm.classId} onChange={updateForm(setExamSearchForm)} options={classOptions} />
                  <FormField label="Academic year" name="academicYear" type="number" value={examSearchForm.academicYear} onChange={updateForm(setExamSearchForm)} placeholder="e.g. 2026" />
                  <FormField label="Subject" name="subject" value={examSearchForm.subject} onChange={updateForm(setExamSearchForm)} placeholder="Mathematics" />
                  <SelectField
                    label="Time scope"
                    name="scope"
                    value={examSearchForm.scope}
                    onChange={updateForm(setExamSearchForm)}
                    options={[
                      { value: 'UPCOMING', label: 'Upcoming only' },
                      { value: 'CURRENT_YEAR', label: 'Current academic year' },
                      { value: 'ALL', label: 'All exams' },
                    ]}
                  />
                </div>
                <div className="inline-actions">
                  <button type="submit" className="button button--primary">Search exams</button>
                  <button
                    type="button"
                    className="button button--ghost"
                    onClick={() => {
                      setExamSearchForm({ classId: '', academicYear: '', subject: '', scope: 'UPCOMING' });
                      setExamSearchResults(null);
                      setExamSearchSummary(null);
                    }}
                  >
                    Clear
                  </button>
                </div>
              </form>

              {examSearchSummary ? (
                <div className="metric-grid" style={{ marginTop: '1rem' }}>
                  <MetricCard label="Matches" value={examSearchSummary.totalResults || 0} helper="Planner items returned for the current filters." />
                  <MetricCard label="Upcoming" value={examSearchSummary.upcomingCount || 0} helper="Exam planner items still ahead of today." />
                  <MetricCard label="Completed" value={examSearchSummary.completedCount || 0} helper="Past exams included in the planner result." />
                </div>
              ) : null}

              <div style={{ marginTop: '1rem' }}>
                <DataTable
                  columns={[
                    { key: 'title', label: 'Title' },
                    { key: 'subject', label: 'Subject' },
                    { key: 'className', label: 'Class', render: (exam) => formatClassLabel(exam) },
                    { key: 'examDate', label: 'Exam date', render: (exam) => formatDate(exam.examDate) },
                    { key: 'fullMarks', label: 'Full marks', render: (exam) => exam.fullMarks ?? '—' },
                    { key: 'pendingMarksCount', label: 'Pending marks', render: (exam) => exam.pendingMarksCount ?? '—' },
                    { key: 'upcoming', label: 'Status', render: (exam) => <StatusBadge value={exam.upcoming ? 'UPCOMING' : 'COMPLETED'} tone={exam.upcoming ? 'info' : 'neutral'} /> },
                  ]}
                  rows={examSearchResults ?? []}
                  emptyMessage={
                    examSearchResults === null
                      ? 'Run a search to filter exams by class, academic year, or subject.'
                      : 'No exams matched the selected filters.'
                  }
                  renderActions={(exam) => (
                    <button type="button" className="button button--soft" onClick={() => loadExamInsights(exam.examId || exam.id)}>
                      Insights
                    </button>
                  )}
                />
              </div>
            </SectionCard>
          ) : null}

          {examsTab === 'studentSearch' ? (
            <SectionCard title="Student exam schedule" description="Maps to GET /api/admin/exams/student-search so admins can inspect upcoming or all exams per student.">
              <form className="form-stack" onSubmit={handleStudentExamSearch}>
                <div className="form-grid">
                  <FormField label="Student name" name="studentName" value={studentExamSearchForm.studentName} onChange={updateForm(setStudentExamSearchForm)} />
                  <SelectField label="Class" name="className" value={studentExamSearchForm.className} onChange={updateForm(setStudentExamSearchForm)} options={[{ value: '', label: 'Any class' }, ...classes.map((schoolClass) => ({ value: schoolClass.className || '', label: formatClassLabel(schoolClass) }))]} />
                  <FormField label="Section" name="section" value={studentExamSearchForm.section} onChange={updateForm(setStudentExamSearchForm)} />
                  <SelectField
                    label="Upcoming only"
                    name="upcomingOnly"
                    value={studentExamSearchForm.upcomingOnly}
                    onChange={updateForm(setStudentExamSearchForm)}
                    options={[
                      { value: 'true', label: 'Yes' },
                      { value: 'false', label: 'No' },
                    ]}
                  />
                </div>
                <div className="inline-actions">
                  <button type="submit" className="button button--primary">Search schedule</button>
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

              <div style={{ marginTop: '1rem' }}>
                <DataTable
                  columns={[
                    { key: 'studentName', label: 'Student' },
                    { key: 'className', label: 'Class', render: (row) => formatClassLabel(row) },
                    { key: 'title', label: 'Exam' },
                    { key: 'subject', label: 'Subject' },
                    { key: 'examDate', label: 'Exam date', render: (row) => formatDate(row.examDate) },
                    { key: 'startTime', label: 'Start', render: (row) => formatTime(row.startTime) },
                    { key: 'upcoming', label: 'Status', render: (row) => <StatusBadge value={row.upcoming ? 'UPCOMING' : 'COMPLETED'} tone={row.upcoming ? 'info' : 'neutral'} /> },
                  ]}
                  rows={flattenedStudentExamRows}
                  emptyMessage={
                    studentExamSearchResults === null
                      ? 'Search by student, class, or section to view exam schedules.'
                      : 'No exam schedule matched the selected filters.'
                  }
                  renderActions={(row) => (
                    <button type="button" className="button button--soft" onClick={() => loadExamInsights(row.examId)}>
                      Insights
                    </button>
                  )}
                />
              </div>
            </SectionCard>
          ) : null}

          {examsTab === 'form' ? (
            <SectionCard title={editingExamId ? 'Update exam' : 'Create exam'} description="Maps to POST and PUT /api/admin/exams with the richer time, room, marks, year, and class payload.">
              <form className="form-stack" onSubmit={handleExamSubmit}>
                <div className="form-grid">
                  <FormField label="Title" name="title" value={examForm.title} onChange={updateForm(setExamForm)} required />
                  <FormField label="Subject" name="subject" value={examForm.subject} onChange={updateForm(setExamForm)} required />
                  <SelectField label="Class" name="classId" value={examForm.classId} onChange={updateForm(setExamForm)} options={classOptionsForForm} required />
                  <FormField label="Academic year" name="academicYear" type="number" value={examForm.academicYear} onChange={updateForm(setExamForm)} required />
                  <FormField label="Exam date" name="examDate" type="date" value={examForm.examDate} onChange={updateForm(setExamForm)} required />
                  <FormField label="Start time" name="startTime" type="time" value={examForm.startTime} onChange={updateForm(setExamForm)} required />
                  <FormField label="End time" name="endTime" type="time" value={examForm.endTime} onChange={updateForm(setExamForm)} required />
                  <FormField label="Exam room" name="examRoom" value={examForm.examRoom} onChange={updateForm(setExamForm)} placeholder="R-101" />
                  <FormField label="Full marks" name="fullMarks" type="number" value={examForm.fullMarks} onChange={updateForm(setExamForm)} required />
                  <FormField label="Passing marks" name="passingMarks" type="number" value={examForm.passingMarks} onChange={updateForm(setExamForm)} required />
                </div>
                <p className="empty-inline" style={{ margin: 0 }}>
                  Creating or updating an exam now notifies students, parents, and assigned teachers automatically through the backend.
                </p>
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

          {examDetails ? (
            <SectionCard title={`Exam insights: ${examDetails.exam?.title || 'Exam'}`} description="Maps to GET /api/admin/exams/{examId}, GET /api/admin/exams/{examId}/attendance, and POST /api/admin/exams/{examId}/marks-register.">
              <div className="stack-lg">
                {examInsightLoading ? <div className="loading-state">Loading exam insights...</div> : null}

                <div className="metric-grid">
                  <MetricCard label="Enrolled students" value={examDetails.enrolledStudentCount ?? 0} helper="Student count linked to the exam class." />
                  <MetricCard label="Marks entered" value={examDetails.marksEnteredCount ?? 0} helper="Marks already recorded for this exam." />
                  <MetricCard label="Present" value={examAttendanceSummary?.examPresentCount ?? examDetails.examPresentCount ?? 0} helper="Attendance summary from the exam attendance endpoint." />
                  <MetricCard label="Absent" value={examAttendanceSummary?.examAbsentCount ?? examDetails.examAbsentCount ?? 0} helper="Students marked absent for the exam." />
                  <MetricCard label="Pending marks" value={examDetails.pendingMarksCount ?? 0} helper="Students still awaiting mark entry." />
                </div>

                <div className="detail-grid">
                  <div>
                    <span className="detail-grid__label">Class</span>
                    <strong>{formatClassLabel(examDetails.exam)}</strong>
                  </div>
                  <div>
                    <span className="detail-grid__label">Subject</span>
                    <strong>{examDetails.exam?.subject || '—'}</strong>
                  </div>
                  <div>
                    <span className="detail-grid__label">Date</span>
                    <strong>{formatDate(examDetails.exam?.examDate)}</strong>
                  </div>
                  <div>
                    <span className="detail-grid__label">Time</span>
                    <strong>{`${formatTime(examDetails.exam?.startTime)} - ${formatTime(examDetails.exam?.endTime)}`}</strong>
                  </div>
                  <div>
                    <span className="detail-grid__label">Room</span>
                    <strong>{examDetails.exam?.examRoom || '—'}</strong>
                  </div>
                  <div>
                    <span className="detail-grid__label">Marks range</span>
                    <strong>{`${examDetails.exam?.passingMarks ?? '—'} / ${examDetails.exam?.fullMarks ?? '—'}`}</strong>
                  </div>
                </div>

                <form className="form-stack" onSubmit={handleSubmitMarksRegister}>
                  <div className="form-grid">
                    <SelectField
                      label="Teacher for marks register"
                      name="marksRegisterTeacherId"
                      value={marksRegisterTeacherId}
                      onChange={(event) => setMarksRegisterTeacherId(event.target.value)}
                      options={teacherOptions}
                      required
                    />
                    <FormField
                      label="Exam ID"
                      name="selectedExamId"
                      value={selectedExamId}
                      onChange={(event) => setSelectedExamId(event.target.value)}
                      help="This is prefilled from the selected exam insight and is used for quick verification."
                    />
                  </div>

                  {marksRegisterRows.length ? (
                    <>
                      <div className="inline-actions">
                        <button
                          type="button"
                          className="button button--ghost"
                          onClick={() =>
                            setMarksRegisterRows((current) =>
                              current.map((row) => ({ ...row, examAttended: true })),
                            )
                          }
                        >
                          Mark all attended
                        </button>
                        <button
                          type="button"
                          className="button button--ghost"
                          onClick={() =>
                            setMarksRegisterRows((current) =>
                              current.map((row) => ({ ...row, examAttended: false, score: '' })),
                            )
                          }
                        >
                          Mark all absent
                        </button>
                      </div>

                      <div className="data-table-wrapper">
                        <table className="data-table">
                          <thead>
                            <tr>
                              <th>Student</th>
                              <th>Class</th>
                              <th>Attended</th>
                              <th>Score</th>
                              <th>Remarks</th>
                            </tr>
                          </thead>
                          <tbody>
                            {marksRegisterRows.map((row) => (
                              <tr key={row.studentId}>
                                <td data-label="Student">{row.studentName}</td>
                                <td data-label="Class">{row.classLabel}</td>
                                <td data-label="Attended">
                                  <select
                                    className="field__input"
                                    value={String(row.examAttended)}
                                    onChange={(event) =>
                                      setMarksRegisterRows((current) =>
                                        current.map((item) =>
                                          item.studentId === row.studentId
                                            ? {
                                                ...item,
                                                examAttended: event.target.value === 'true',
                                                score: event.target.value === 'true' ? item.score : '',
                                              }
                                            : item,
                                        ),
                                      )
                                    }
                                  >
                                    <option value="true">Yes</option>
                                    <option value="false">No</option>
                                  </select>
                                </td>
                                <td data-label="Score">
                                  <input
                                    className="field__input"
                                    type="number"
                                    value={row.score}
                                    disabled={!row.examAttended}
                                    onChange={(event) =>
                                      setMarksRegisterRows((current) =>
                                        current.map((item) =>
                                          item.studentId === row.studentId
                                            ? { ...item, score: event.target.value }
                                            : item,
                                        ),
                                      )
                                    }
                                  />
                                </td>
                                <td data-label="Remarks">
                                  <input
                                    className="field__input"
                                    value={row.remarks}
                                    onChange={(event) =>
                                      setMarksRegisterRows((current) =>
                                        current.map((item) =>
                                          item.studentId === row.studentId
                                            ? { ...item, remarks: event.target.value }
                                            : item,
                                        ),
                                      )
                                    }
                                    placeholder="Optional context"
                                  />
                                </td>
                              </tr>
                            ))}
                          </tbody>
                        </table>
                      </div>
                    </>
                  ) : (
                    <div className="empty-state">No students were found for the exam class, so the marks register grid is empty.</div>
                  )}

                  <button type="submit" className="button button--primary">
                    Submit marks register
                  </button>
                </form>

                {marksRegisterReport ? (
                  <div className="stack-md">
                    <div className="detail-grid">
                      <div>
                        <span className="detail-grid__label">Grand total</span>
                        <strong>{marksRegisterReport.grandTotal ?? '—'}</strong>
                      </div>
                      <div>
                        <span className="detail-grid__label">Average percentage</span>
                        <strong>{marksRegisterReport.averagePercentage ?? '—'}</strong>
                      </div>
                      <div>
                        <span className="detail-grid__label">Pass count</span>
                        <strong>{marksRegisterReport.passCount ?? 0}</strong>
                      </div>
                      <div>
                        <span className="detail-grid__label">Fail count</span>
                        <strong>{marksRegisterReport.failCount ?? 0}</strong>
                      </div>
                      <div>
                        <span className="detail-grid__label">Absent count</span>
                        <strong>{marksRegisterReport.absentCount ?? 0}</strong>
                      </div>
                    </div>

                    <DataTable
                      columns={[
                        { key: 'studentName', label: 'Student' },
                        { key: 'examAttended', label: 'Attendance', render: (row) => <StatusBadge value={row.examAttended ? 'ATTENDED' : 'ABSENT'} tone={row.examAttended ? 'success' : 'warn'} /> },
                        { key: 'score', label: 'Score', render: (row) => (row.examAttended ? row.score ?? '—' : 'Absent') },
                        { key: 'percentage', label: 'Percentage', render: (row) => row.percentage ?? '—' },
                        { key: 'grade', label: 'Grade', render: (row) => row.grade || '—' },
                        { key: 'resultStatus', label: 'Result', render: (row) => row.resultStatus || '—' },
                      ]}
                      rows={marksRegisterReport.students || []}
                      emptyMessage="No marks register report rows were returned."
                    />
                  </div>
                ) : null}
              </div>
            </SectionCard>
          ) : null}
        </div>
      ) : null}

      {activeSection === 'assignments' ? (
        <div className="stack-lg">
          <div className="split-grid split-grid--equal">
            <SectionCard title="Assign parent to student" description="Maps to POST /api/admin/students/{studentId}/parents/{parentId}.">
              <form className="form-stack" onSubmit={handleAssignParent}>
                <SelectField label="Student" name="studentId" value={assignmentForm.studentId} onChange={updateForm(setAssignmentForm)} options={studentOptions} required />
                <SelectField label="Parent" name="parentId" value={assignmentForm.parentId} onChange={updateForm(setAssignmentForm)} options={parentOptions} required />
                <button type="submit" className="button button--primary">
                  Assign parent
                </button>
              </form>
            </SectionCard>

            <SectionCard title="Link teacher to class" description="Maps to POST /api/admin/teacher-assignments and prepares the data the timetable builder can auto-reuse later.">
              <form className="form-stack" onSubmit={handleCreateTeacherClassAssignment}>
                <SelectField label="Teacher" name="teacherId" value={teacherClassForm.teacherId} onChange={updateForm(setTeacherClassForm)} options={teacherOptions} required />
                <SelectField label="Class" name="classId" value={teacherClassForm.classId} onChange={updateForm(setTeacherClassForm)} options={classOptionsForForm} required />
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

          <SectionCard title="Assignment note" description="What changed in the backend and how this UI supports it.">
            <div className="empty-state">
              Timetable creation no longer requires an existing assignment ID if you provide the teacher,
              class, and subject. The Operations tab now supports both approaches so admins can move faster
              without losing backward compatibility.
            </div>
          </SectionCard>
        </div>
      ) : null}

      {activeSection === 'substitutions' ? (
        <SectionCard title="Teacher substitutions" description="Maps to GET /api/admin/teacher-substitutions and PUT /api/admin/teacher-substitutions/{id}.">
          <div className="form-grid" style={{ marginBottom: '1rem' }}>
            <SelectField
              label="Class"
              name="classId"
              value={substitutionFilters.classId}
              onChange={(event) => setSubstitutionFilters((current) => ({ ...current, classId: event.target.value }))}
              options={classOptions}
            />
            <SelectField
              label="Time of day"
              name="timeOfDay"
              value={substitutionFilters.timeOfDay}
              onChange={(event) => setSubstitutionFilters((current) => ({ ...current, timeOfDay: event.target.value }))}
              options={[
                { value: '', label: 'Any time' },
                { value: 'MORNING', label: 'Morning (before 12:00)' },
                { value: 'MIDDAY', label: 'Midday (12:00 - 15:00)' },
                { value: 'AFTERNOON', label: 'Afternoon (15:00 onwards)' },
              ]}
            />
          </div>

          <p className="empty-inline" style={{ margin: '0 0 0.75rem' }}>
            Showing {filteredSubstitutions.length} of {substitutions.length} substitution(s).
          </p>

          <DataTable
            columns={[
              { key: 'substitutionDate', label: 'Date', render: (row) => formatDate(row.substitutionDate) },
              { key: 'dayOfWeek', label: 'Day', render: (row) => formatEnum(row.dayOfWeek) },
              { key: 'periodLabel', label: 'Period', render: (row) => row.periodLabel || '—' },
              { key: 'subjectName', label: 'Subject', render: (row) => row.subjectName || '—' },
              { key: 'className', label: 'Class', render: (row) => formatClassLabel(row) },
              { key: 'originalTeacherName', label: 'Original teacher', render: (row) => row.originalTeacherName || '—' },
              { key: 'substituteTeacherName', label: 'Substitute', render: (row) => row.substituteTeacherName || '—' },
              { key: 'classroomNumber', label: 'Room', render: (row) => row.classroomNumber || '—' },
            ]}
            rows={filteredSubstitutions}
            emptyMessage="No substitution records are available."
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
                  style={{ minWidth: 170 }}
                >
                  <option value="">Select substitute</option>
                  {teachers.map((teacher) => (
                    <option key={teacher.id} value={String(teacher.id)}>
                      {teacher.name} • {joinList(teacher.subjects)}
                    </option>
                  ))}
                </select>
                <button type="button" className="button button--soft" onClick={() => handleOverrideSubstitution(row.id)}>
                  Override
                </button>
              </div>
            )}
          />
        </SectionCard>
      ) : null}

      {activeSection === 'leaves' ? (
        <SectionCard title="Teacher leave requests" description="Maps to GET and PUT /api/admin/teacher-leaves. Approved leaves can now cascade into substitution generation automatically.">
          <DataTable
            columns={[
              { key: 'teacherName', label: 'Teacher', render: (leave) => leave.teacherName || '—' },
              { key: 'leaveDate', label: 'Date', render: (leave) => formatDate(leave.leaveDate) },
              { key: 'reason', label: 'Reason' },
              { key: 'status', label: 'Status', render: (leave) => <StatusBadge value={leave.status || 'PENDING'} tone={toneForLeave(leave.status)} /> },
            ]}
            rows={teacherLeaves}
            emptyMessage="No teacher leave requests are on file."
            renderActions={(leave) => {
              const status = String(leave.status || 'PENDING').toUpperCase();
              if (status !== 'PENDING') {
                return <span className="empty-inline">Resolved</span>;
              }

              return (
                <div className="inline-actions">
                  <button type="button" className="button button--soft" onClick={() => handleLeaveAction(leave.id, 'APPROVE')}>
                    Approve
                  </button>
                  <button type="button" className="button button--ghost" onClick={() => handleLeaveAction(leave.id, 'REJECT')}>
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
          classes={classes}
          onDataChanged={refreshAll}
        />
      ) : null}
    </div>
  );
}
