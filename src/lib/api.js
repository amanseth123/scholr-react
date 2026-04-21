const API_BASE = import.meta.env.VITE_API_BASE_URL || '/api';

async function request(path, options = {}) {
  const { token, body, headers, ...rest } = options;
  const response = await fetch(`${API_BASE}${path}`, {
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
          subject: form.subject,
          username: form.username,
          password: form.password,
        },
      },
      STUDENT: {
        path: '/admin/students',
        body: {
          name: form.name,
          email: form.email,
          gradeLevel: form.gradeLevel,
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
  updateSchool: (token, body) =>
    request('/admin/school', {
      method: 'PUT',
      token,
      body,
    }),
  getTeachers: (token) => request('/admin/teachers', { token }),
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
  getStudents: (token) => request('/admin/students', { token }),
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
  assignParentToStudent: (token, studentId, parentId) =>
    request(`/admin/students/${studentId}/parents/${parentId}`, {
      method: 'POST',
      token,
    }),
  assignTeacherToStudent: (token, studentId, teacherId) =>
    request(`/admin/students/${studentId}/teachers/${teacherId}`, {
      method: 'POST',
      token,
    }),
};

export const teacherApi = {
  getMe: (token) => request('/teacher/me', { token }),
  getStudents: (token) => request('/teacher/students', { token }),
  markStudentAttendance: (token, body) =>
    request('/teacher/attendance/students', {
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
};

export const studentApi = {
  getMe: (token) => request('/student/me', { token }),
  getDashboard: (token) => request('/student/me/dashboard', { token }),
  getAttendance: (token) => request('/student/me/attendance', { token }),
  getExams: (token) => request('/student/me/exams', { token }),
  getMarks: (token) => request('/student/me/marks', { token }),
};

export const parentApi = {
  getMe: (token) => request('/parent/me', { token }),
  getChildren: (token) => request('/parent/me/children', { token }),
  getNotifications: (token) => request('/parent/me/notifications', { token }),
  markNotificationRead: (token, notificationId) =>
    request(`/parent/me/notifications/${notificationId}/read`, {
      method: 'PATCH',
      token,
    }),
};
