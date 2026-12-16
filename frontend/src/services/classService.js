import { apiRequest } from './apiClient';

export async function getClasses() {
  const data = await apiRequest('/classes');
  return data?.classes || [];
}

export async function createClass({ name, section, academicYear }) {
  const data = await apiRequest('/classes', {
    method: 'POST',
    body: JSON.stringify({ name, section, academicYear }),
  });
  return data?.classItem;
}

export async function updateClass(classId, { name, section, academicYear }) {
  const data = await apiRequest(`/classes/${encodeURIComponent(classId)}`, {
    method: 'PATCH',
    body: JSON.stringify({ name, section, academicYear }),
  });
  return data?.classItem;
}

export async function updateClassStatus(classId, isActive) {
  const data = await apiRequest(
    `/classes/${encodeURIComponent(classId)}/status`,
    {
      method: 'PATCH',
      body: JSON.stringify({ isActive }),
    }
  );
  return data?.classItem;
}

export async function getClassAssignments(classId) {
  const data = await apiRequest(
    `/classes/${encodeURIComponent(classId)}/assignments`
  );
  return data?.assignments || [];
}

export async function assignTeacherToClass(
  classId,
  { teacherUid, isClassTeacher }
) {
  const data = await apiRequest(
    `/classes/${encodeURIComponent(classId)}/assignments`,
    {
      method: 'POST',
      body: JSON.stringify({ teacherUid, isClassTeacher }),
    }
  );
  return data?.assignment;
}

export async function updateClassAssignment(
  classId,
  teacherUid,
  { isActive, isClassTeacher }
) {
  const data = await apiRequest(
    `/classes/${encodeURIComponent(classId)}/assignments/${encodeURIComponent(teacherUid)}`,
    {
      method: 'PATCH',
      body: JSON.stringify({ isActive, isClassTeacher }),
    }
  );
  return data?.assignment;
}

export async function getTeacherClasses() {
  const data = await apiRequest('/teacher/classes');
  return data?.classes || [];
}
