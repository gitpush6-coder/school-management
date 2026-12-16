import { apiRequest } from './apiClient';

export async function getTeacherMonthlyReport({ classId, studentId, month }) {
  const params = new URLSearchParams();
  params.set('classId', classId);
  params.set('studentId', studentId);
  params.set('month', month);

  const data = await apiRequest(`/teacher/reports/monthly?${params.toString()}`);
  return data?.report;
}
