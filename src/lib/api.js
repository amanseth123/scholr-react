const API_BASE = import.meta.env.VITE_API_BASE_URL || '/api';

async function request(path, options = {}) {
  const { token, body, headers, query, ...rest } = options;
  const queryString = query
    ? `?${new URLSearchParams(
        Object.entries(query).reduce((acc, [key, value]) => {
          if (value !== undefined && value !== null && value !== '') {
            acc[key] = String(value);
          }
          return acc;
        }, {}),
      ).toString()}`
    : '';

  const response = await fetch(`${API_BASE}${path}${queryString}`, {
    ...rest,
    headers: {
      'Content-Type': 'application/json',
      ...(token ? { Authorization: `Bearer ${token}` } : {}),
      ...headers,
    },
    body: body === undefined ? undefined : JSON.stringify(body),
  });

  const text = await response.text();
  let payload = null;

  if (text) {
    try {
      payload = JSON.parse(text);
    } catch {
      payload = { message: text };
    }
  }

  if (!response.ok) {
    throw new Error(payload?.message || 'Something went wrong while talking to the server.');
  }

  return payload;
}

export const authApi = {
  login(credentials) {
    return request('/auth/login', {
      method: 'POST',
      body: credentials,
    });
  },
};

export const onboardingApi = {
  async createManagedAccount(form) {
    const adminSession = await authApi.login({
      username: form.adminUsername,
      password: form.adminPassword,
    });

    if (adminSession.role !== 'ADMIN') {
      throw new Error('Only school admins can create new accounts.');
    }

    const roleConfig = {
      TEACHER: {
        path: '/admin/teachers',
        body: {
          name: form.name,
          email: form.email,
          phoneNumber: form.phoneNumber,
          subjects: form.subjects
            .split(',')
            .map((item) => item.trim())
            .filter(Boolean),
          maxClassLevel: form.maxClassLevel ? Number(form.maxClassLevel) : null,
          username: form.username,
          password: form.password,
        },
      },
      STUDENT: {
        path: '/admin/students',
        body: {
          name: form.name,
          email: form.email,
          admissionDate: form.admissionDate,
          classId: Number(form.classId),
          category: form.category,
          gender: form.gender,
          rteBeneficiary: Boolean(form.rteBeneficiary),
          username: form.username,
          password: form.password,
        },
      },
      PARENT: {
        path: '/admin/parents',
        body: {
          name: form.name,
          email: form.email,
          phoneNumber: form.phoneNumber,
          username: form.username,
          password: form.password,
        },
      },
    };

    const config = roleConfig[form.role];

    if (!config) {
      throw new Error('Admin signup is not exposed by the backend.');
    }

    const account = await request(config.path, {
      method: 'POST',
      token: adminSession.token,
      body: config.body,
    });

    return {
      account,
      credentials: {
        username: form.username,
        password: form.password,
      },
    };
  },
};

export const adminApi = {
  getSchool: (token) => request('/admin/school', { token }),
  getSystemSettings: (token) => request('/admin/system-settings', { token }),
  updateSchool: (token, body) =>
    request('/admin/school', {
      method: 'PUT',
      token,
      body,
    }),
  updateSystemSettings: (token, body) =>
    request('/admin/system-settings', {
      method: 'PUT',
      token,
      body,
    }),

  getTeachers: (token) => request('/admin/teachers', { token }),
  searchTeachers: (token, query) =>
    request('/admin/teachers/search', {
      token,
      query,
    }),
  createTeacher: (token, body) =>
    request('/admin/teachers', {
      method: 'POST',
      token,
      body,
    }),
  updateTeacher: (token, teacherId, body) =>
    request(`/admin/teachers/${teacherId}`, {
      method: 'PUT',
      token,
      body,
    }),

  getClasses: (token) => request('/admin/classes', { token }),
  createClass: (token, body) =>
    request('/admin/classes', {
      method: 'POST',
      token,
      body,
    }),
  updateClass: (token, classId, body) =>
    request(`/admin/classes/${classId}`, {
      method: 'PUT',
      token,
      body,
    }),
  createBulkClassSections: (token, body) =>
    request('/admin/classes/bulk', {
      method: 'POST',
      token,
      body,
    }),
  getClassTimetable: (token, classId, dayOfWeek) =>
    request(`/admin/classes/${classId}/timetable`, {
      token,
      query: dayOfWeek ? { dayOfWeek } : undefined,
    }),

  getStudents: (token) => request('/admin/students', { token }),
  getStudentDetails: (token, studentId) => request(`/admin/students/${studentId}/details`, { token }),
  createStudent: (token, body) =>
    request('/admin/students', {
      method: 'POST',
      token,
      body,
    }),
  updateStudent: (token, studentId, body) =>
    request(`/admin/students/${studentId}`, {
      method: 'PUT',
      token,
      body,
    }),
  getParents: (token) => request('/admin/parents', { token }),
  createParent: (token, body) =>
    request('/admin/parents', {
      method: 'POST',
      token,
      body,
    }),
  updateParent: (token, parentId, body) =>
    request(`/admin/parents/${parentId}`, {
      method: 'PUT',
      token,
      body,
    }),
  getExams: (token) => request('/admin/exams', { token }),
  getExamDetails: (token, examId) => request(`/admin/exams/${examId}`, { token }),
  getExamAttendanceSummary: (token, examId) => request(`/admin/exams/${examId}/attendance`, { token }),
  submitMarksRegister: (token, examId, body) =>
    request(`/admin/exams/${examId}/marks-register`, {
      method: 'POST',
      token,
      body,
    }),
  createExam: (token, body) =>
    request('/admin/exams', {
      method: 'POST',
      token,
      body,
    }),
  updateExam: (token, examId, body) =>
    request(`/admin/exams/${examId}`, {
      method: 'PUT',
      token,
      body,
    }),

  getSubjects: (token) => request('/admin/subjects', { token }),
  createSubject: (token, body) =>
    request('/admin/subjects', {
      method: 'POST',
      token,
      body,
    }),
  updateSubject: (token, subjectId, body) =>
    request(`/admin/subjects/${subjectId}`, {
      method: 'PUT',
      token,
      body,
    }),

  getTeacherAssignments: (token) => request('/admin/teacher-assignments', { token }),
  createTeacherAssignment: (token, body) =>
    request('/admin/teacher-assignments', {
      method: 'POST',
      token,
      body,
    }),
  createSubjectAssignment: (token, body) =>
    request('/admin/subject-assignments', {
      method: 'POST',
      token,
      body,
    }),
  deleteTeacherAssignment: (token, assignmentId) =>
    request(`/admin/teacher-assignments/${assignmentId}`, {
      method: 'DELETE',
      token,
    }),
  getTeacherSubstitutions: (token) => request('/admin/teacher-substitutions', { token }),
  overrideTeacherSubstitution: (token, substitutionId, body) =>
    request(`/admin/teacher-substitutions/${substitutionId}`, {
      method: 'PUT',
      token,
      body,
    }),

  searchStudents: (token, query) =>
    request('/admin/students/search', {
      token,
      query,
    }),
  searchExams: (token, query) =>
    request('/admin/exams/search', {
      token,
      query,
    }),
  searchStudentExamSchedule: (token, query) =>
    request('/admin/exams/student-search', {
      token,
      query,
    }),

  createTeacherSchedule: (token, body) =>
    request('/admin/teacher-schedules', {
      method: 'POST',
      token,
      body,
    }),
  createTeacherSchedulesBulk: (token, body) =>
    request('/admin/teacher-schedules/bulk', {
      method: 'POST',
      token,
      body,
    }),
  updateTeacherSchedule: (token, scheduleId, body) =>
    request(`/admin/teacher-schedules/${scheduleId}`, {
      method: 'PUT',
      token,
      body,
    }),
  deleteTeacherSchedule: (token, scheduleId) =>
    request(`/admin/teacher-schedules/${scheduleId}`, {
      method: 'DELETE',
      token,
    }),

  getTeacherLeaves: (token) => request('/admin/teacher-leaves', { token }),
  updateTeacherLeaveStatus: (token, leaveRequestId, body) =>
    request(`/admin/teacher-leaves/${leaveRequestId}`, {
      method: 'PUT',
      token,
      body,
    }),

  getFeeSummaryReport: (token) => request('/admin/reports/fees/summary', { token }),
  getStudentFilteredReport: (token, query) =>
    request('/admin/reports/students/filtered', {
      token,
      query,
    }),
  getMonthlyAttendanceReport: (token, query) =>
    request('/admin/reports/attendance/monthly', {
      token,
      query,
    }),
  getExamMarksReport: (token, examId) => request(`/admin/reports/exams/${examId}/marks`, { token }),

  bulkAssignStudentsToClass: (token, classId, body) =>
    request(`/admin/classes/${classId}/students/assign`, {
      method: 'POST',
      token,
      body,
    }),
  bulkDeassignStudentsFromClass: (token, classId, body) =>
    request(`/admin/classes/${classId}/students/deassign`, {
      method: 'POST',
      token,
      body,
    }),
  bulkAssignStudentsToClassReport: (token, classId, body) =>
    request(`/admin/classes/${classId}/students/assign/report`, {
      method: 'POST',
      token,
      body,
    }),
  bulkDeassignStudentsFromClassReport: (token, classId, body) =>
    request(`/admin/classes/${classId}/students/deassign/report`, {
      method: 'POST',
      token,
      body,
    }),

  getDashboardTrends: (token, months) =>
    request('/admin/dashboard/trends', {
      token,
      query: { months },
    }),
  getClassWiseSnapshot: (token) => request('/admin/dashboard/class-wise-snapshot', { token }),
  getDashboardAggregates: (token) => request('/admin/dashboard/aggregates', { token }),

  publishNotice: (token, body) =>
    request('/admin/notices', {
      method: 'POST',
      token,
      body,
    }),

  getDownloadCenterResources: (token) => request('/admin/download-center', { token }),
  createDownloadCenterResource: (token, body) =>
    request('/admin/download-center', {
      method: 'POST',
      token,
      body,
    }),
  updateDownloadCenterResource: (token, resourceId, body) =>
    request(`/admin/download-center/${resourceId}`, {
      method: 'PUT',
      token,
      body,
    }),
  deleteDownloadCenterResource: (token, resourceId) =>
    request(`/admin/download-center/${resourceId}`, {
      method: 'DELETE',
      token,
    }),

  getAcademicSessions: (token) => request('/admin/academic-sessions', { token }),
  createAcademicSession: (token, body) =>
    request('/admin/academic-sessions', {
      method: 'POST',
      token,
      body,
    }),
  updateAcademicSession: (token, sessionId, body) =>
    request(`/admin/academic-sessions/${sessionId}`, {
      method: 'PUT',
      token,
      body,
    }),
  activateAcademicSession: (token, sessionId) =>
    request(`/admin/academic-sessions/${sessionId}/activate`, {
      method: 'POST',
      token,
    }),

  getFeeRecords: (token, studentId) =>
    request('/admin/fees/records', {
      token,
      query: studentId ? { studentId } : undefined,
    }),
  createFeeRecord: (token, body) =>
    request('/admin/fees/records', {
      method: 'POST',
      token,
      body,
    }),
  getPaymentTransactions: (token) => request('/admin/fees/payments', { token }),

  assignParentToStudent: (token, studentId, parentId) =>
    request(`/admin/students/${studentId}/parents/${parentId}`, {
      method: 'POST',
      token,
    }),
};

export const teacherApi = {
  getMe: (token) => request('/teacher/me', { token }),
  getSchedule: (token, dayOfWeek) =>
    request('/teacher/schedule', {
      token,
      query: dayOfWeek ? { dayOfWeek } : undefined,
    }),
  getStudents: (token, query) =>
    request('/teacher/students', {
      token,
      query,
    }),
  getStudentDetails: (token, studentId) => request(`/teacher/students/${studentId}`, { token }),
  markStudentAttendance: (token, body) =>
    request('/teacher/attendance/students', {
      method: 'POST',
      token,
      body,
    }),
  markClassAttendance: (token, body) =>
    request('/teacher/attendance/classes', {
      method: 'POST',
      token,
      body,
    }),
  markSelfAttendance: (token, body) =>
    request('/teacher/attendance/self', {
      method: 'POST',
      token,
      body,
    }),
  recordMarks: (token, body) =>
    request('/teacher/marks', {
      method: 'POST',
      token,
      body,
    }),
  requestLeave: (token, body) =>
    request('/teacher/leaves', {
      method: 'POST',
      token,
      body,
    }),
  getLeaves: (token) => request('/teacher/leaves', { token }),
  getNotifications: (token) => request('/teacher/me/notifications', { token }),
  markNotificationRead: (token, notificationId) =>
    request(`/teacher/me/notifications/${notificationId}/read`, {
      method: 'PATCH',
      token,
    }),
  getDownloads: (token) => request('/teacher/me/downloads', { token }),
  createHomeworkDocument: (token, body) =>
    request('/teacher/homework-documents', {
      method: 'POST',
      token,
      body,
    }),
  deleteHomeworkDocument: (token, resourceId) =>
    request(`/teacher/homework-documents/${resourceId}`, {
      method: 'DELETE',
      token,
    }),
};

export const studentApi = {
  getMe: (token) => request('/student/me', { token }),
  getDashboard: (token) => request('/student/me/dashboard', { token }),
  getProgress: (token) => request('/student/me/progress', { token }),
  getAttendance: (token) => request('/student/me/attendance', { token }),
  getExams: (token) => request('/student/me/exams', { token }),
  getMarks: (token) => request('/student/me/marks', { token }),
  getNotifications: (token) => request('/student/me/notifications', { token }),
  markNotificationRead: (token, notificationId) =>
    request(`/student/me/notifications/${notificationId}/read`, {
      method: 'PATCH',
      token,
    }),
  getDownloads: (token) => request('/student/me/downloads', { token }),
  getTodayTimetable: (token) => request('/student/me/timetable/today', { token }),
  getWeekTimetable: (token) => request('/student/me/timetable/week', { token }),
  getUpcomingClass: (token) => request('/student/me/timetable/upcoming', { token }),
};

export const parentApi = {
  getMe: (token) => request('/parent/me', { token }),
  getChildren: (token) => request('/parent/me/children', { token }),
  getChildProgress: (token, studentId) => request(`/parent/me/children/${studentId}/progress`, { token }),
  getDownloads: (token) => request('/parent/me/downloads', { token }),
  getChildFeeRecords: (token, studentId) => request(`/parent/me/children/${studentId}/fees`, { token }),
  getPayments: (token) => request('/parent/me/payments', { token }),
  initiateChildPayment: (token, studentId, feeRecordId, body) =>
    request(`/parent/me/children/${studentId}/fees/${feeRecordId}/payments/initiate`, {
      method: 'POST',
      token,
      body,
    }),
  getNotifications: (token) => request('/parent/me/notifications', { token }),
  markNotificationRead: (token, notificationId) =>
    request(`/parent/me/notifications/${notificationId}/read`, {
      method: 'PATCH',
      token,
    }),
};

export function apiConsoleRequest() {
  throw new Error('API Console has been removed.');
}


