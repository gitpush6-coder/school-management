import { apiRequest } from './apiClient';

export async function getTeacherLogs({
  classId = '',
  logDate = '',
  status = '',
  page = 1,
  pageSize = 20,
} = {}) {
  const params = new URLSearchParams();
  params.set('page', String(page));
  params.set('pageSize', String(pageSize));
  if (classId) params.set('classId', classId);
  if (logDate) params.set('logDate', logDate);
  if (status) params.set('status', status);

  const data = await apiRequest(`/teacher/logs?${params.toString()}`);
  return {
    logs: data?.logs || [],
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

export async function getTeacherLogById(logId) {
  const data = await apiRequest(`/teacher/logs/${encodeURIComponent(logId)}`);
  return data?.log;
}

export async function createTeacherLog(payload) {
  const data = await apiRequest('/teacher/logs', {
    method: 'POST',
    body: JSON.stringify(payload),
  });
  return data?.log;
}

export async function updateTeacherLog(logId, payload) {
  const data = await apiRequest(`/teacher/logs/${encodeURIComponent(logId)}`, {
    method: 'PATCH',
    body: JSON.stringify(payload),
  });
  return data?.log;
}

export async function submitTeacherLog(logId) {
  const data = await apiRequest(
    `/teacher/logs/${encodeURIComponent(logId)}/submit`,
    {
      method: 'POST',
    }
  );
  return data?.log;
}

export async function getAdminLogs({
  teacherUid = '',
  classId = '',
  logDate = '',
  status = '',
  page = 1,
  pageSize = 20,
} = {}) {
  const params = new URLSearchParams();
  params.set('page', String(page));
  params.set('pageSize', String(pageSize));
  if (teacherUid) params.set('teacherUid', teacherUid);
  if (classId) params.set('classId', classId);
  if (logDate) params.set('logDate', logDate);
  if (status) params.set('status', status);

  const data = await apiRequest(`/logs?${params.toString()}`);
  return {
    logs: data?.logs || [],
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

export async function getAdminLogById(logId) {
  const data = await apiRequest(`/logs/${encodeURIComponent(logId)}`);
  return data?.log;
}

export async function reviewAdminLog(logId) {
  const data = await apiRequest(
    `/logs/${encodeURIComponent(logId)}/review`,
    {
      method: 'POST',
    }
  );
  return data?.log;
}

export async function reopenAdminLog(logId, reason = '') {
  const data = await apiRequest(
    `/logs/${encodeURIComponent(logId)}/reopen`,
    {
      method: 'POST',
      body: JSON.stringify({ reason }),
    }
  );
  return data?.log;
}
