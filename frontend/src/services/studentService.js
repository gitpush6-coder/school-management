import { apiRequest } from './apiClient';

export async function getStudents({
  page = 1,
  pageSize = 20,
  classId = '',
  status = '',
} = {}) {
  const params = new URLSearchParams();
  params.set('page', String(page));
  params.set('pageSize', String(pageSize));
  if (classId) params.set('classId', classId);
  if (status) params.set('status', status);

  const data = await apiRequest(`/students?${params.toString()}`);
  return {
    students: data?.students || [],
    pagination: data?.pagination || {
      page: 1,
      pageSize,
      totalItems: 0,
      totalPages: 1,
      hasNextPage: false,
      hasPrevPage: false,
    },
  };
}

export async function createStudent({
  fullName,
  admissionNumber,
  classId,
  rollNumber,
}) {
  const data = await apiRequest('/students', {
    method: 'POST',
    body: JSON.stringify({
      fullName,
      admissionNumber,
      classId,
      rollNumber: Number(rollNumber),
    }),
  });
  return data?.student;
}

export async function updateStudent(
  studentId,
  { fullName, admissionNumber, classId, rollNumber }
) {
  const data = await apiRequest(
    `/students/${encodeURIComponent(studentId)}`,
    {
      method: 'PATCH',
      body: JSON.stringify({
        fullName,
        admissionNumber,
        classId,
        rollNumber: Number(rollNumber),
      }),
    }
  );
  return data?.student;
}

export async function updateStudentStatus(studentId, isActive) {
  const data = await apiRequest(
    `/students/${encodeURIComponent(studentId)}/status`,
    {
      method: 'PATCH',
      body: JSON.stringify({ isActive }),
    }
  );
  return data?.student;
}

export async function getTeacherStudents(classId = '') {
  const endpoint = classId
    ? `/teacher/classes/${encodeURIComponent(classId)}/students`
    : '/teacher/students';
  const data = await apiRequest(endpoint);
  return data?.students || [];
}
