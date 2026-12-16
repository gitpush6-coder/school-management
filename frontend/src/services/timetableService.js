import { apiRequest } from './apiClient';

export const TIMETABLE_WEEKDAYS = [
  { value: 'monday', label: 'Monday' },
  { value: 'tuesday', label: 'Tuesday' },
  { value: 'wednesday', label: 'Wednesday' },
  { value: 'thursday', label: 'Thursday' },
  { value: 'friday', label: 'Friday' },
  { value: 'saturday', label: 'Saturday' },
];

export async function getTimetableSlots({
  classId = '',
  teacherUid = '',
  dayOfWeek = '',
  isActive = '',
} = {}) {
  const params = new URLSearchParams();
  if (classId) params.set('classId', classId);
  if (teacherUid) params.set('teacherUid', teacherUid);
  if (dayOfWeek) params.set('dayOfWeek', dayOfWeek);
  if (isActive !== '' && isActive !== null && isActive !== undefined) {
    params.set('isActive', String(isActive));
  }

  const query = params.toString();
  const endpoint = query ? `/timetable?${query}` : '/timetable';
  const data = await apiRequest(endpoint);
  return data?.slots || [];
}

export async function getTeacherTimetable() {
  const data = await apiRequest('/teacher/timetable');
  return data?.slots || [];
}

export async function createTimetableSlot(payload) {
  const data = await apiRequest('/timetable', {
    method: 'POST',
    body: JSON.stringify(payload),
  });
  return data?.slot;
}

export async function updateTimetableSlot(slotId, payload) {
  const data = await apiRequest(`/timetable/${encodeURIComponent(slotId)}`, {
    method: 'PATCH',
    body: JSON.stringify(payload),
  });
  return data?.slot;
}

export async function updateTimetableSlotStatus(slotId, isActive) {
  const data = await apiRequest(
    `/timetable/${encodeURIComponent(slotId)}/status`,
    {
      method: 'PATCH',
      body: JSON.stringify({ isActive }),
    }
  );
  return data?.slot;
}
