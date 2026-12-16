import { apiRequest } from './apiClient';

export async function getTeachers() {
  const data = await apiRequest('/teachers');
  return data?.teachers || [];
}

export async function createTeacher({ displayName, email, password }) {
  const data = await apiRequest('/teachers', {
    method: 'POST',
    body: JSON.stringify({ displayName, email, password }),
  });
  return data?.teacher;
}

export async function updateTeacherStatus(uid, isActive) {
  const data = await apiRequest(
    `/teachers/${encodeURIComponent(uid)}/status`,
    {
      method: 'PATCH',
      body: JSON.stringify({ isActive }),
    }
  );
  return data?.teacher;
}
