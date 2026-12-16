import { apiRequest } from './apiClient';

export async function getAdminDashboard() {
  const data = await apiRequest('/admin/dashboard');
  return {
    summary: data?.summary || {
      activeTeachers: 0,
      activeStudents: 0,
      activeClasses: 0,
      pendingReviews: 0,
      reviewedLogs: 0,
    },
    recentLogs: data?.recentLogs || [],
  };
}

export async function getTeacherDashboard() {
  const data = await apiRequest('/teacher/dashboard');
  return {
    summary: data?.summary || {
      assignedClasses: 0,
      activeStudents: 0,
      draftLogs: 0,
      submittedLogs: 0,
      reviewedLogs: 0,
    },
    assignedClassesList: data?.assignedClassesList || [],
    recentLogs: data?.recentLogs || [],
  };
}
