import { apiRequest } from './apiClient';

export async function createAbsence(payload) {
  const data = await apiRequest('/substitutes/absences', {
    method: 'POST',
    body: JSON.stringify(payload),
  });
  return data?.absence;
}

export async function getAbsences({
  date = '',
  teacherUid = '',
  status = '',
} = {}) {
  const params = new URLSearchParams();
  if (date) params.set('date', date);
  if (teacherUid) params.set('teacherUid', teacherUid);
  if (status) params.set('status', status);

  const query = params.toString();
  const endpoint = query ? `/substitutes/absences?${query}` : '/substitutes/absences';
  const data = await apiRequest(endpoint);
  return data?.absences || [];
}

export async function getAbsenceById(absenceId) {
  const data = await apiRequest(
    `/substitutes/absences/${encodeURIComponent(absenceId)}`
  );
  return {
    absence: data?.absence || null,
    affectedSlots: data?.affectedSlots || [],
    substitutes: data?.substitutes || [],
  };
}

export async function cancelAbsence(absenceId) {
  const data = await apiRequest(
    `/substitutes/absences/${encodeURIComponent(absenceId)}/cancel`,
    { method: 'PATCH' }
  );
  return {
    absence: data?.absence || null,
    cancelledSubstitutesCount: data?.cancelledSubstitutesCount ?? 0,
  };
}

export async function getSubstituteSuggestions(absenceId) {
  const data = await apiRequest(
    `/substitutes/absences/${encodeURIComponent(absenceId)}/suggestions`
  );
  return data?.suggestions || {
    absenceId,
    absenceDate: '',
    dayOfWeek: '',
    slots: [],
    allPeriodsEligibleTeachers: [],
  };
}

export async function getSubstitutes({
  date = '',
  absenceId = '',
  substituteTeacherUid = '',
  status = '',
} = {}) {
  const params = new URLSearchParams();
  if (date) params.set('date', date);
  if (absenceId) params.set('absenceId', absenceId);
  if (substituteTeacherUid) params.set('substituteTeacherUid', substituteTeacherUid);
  if (status) params.set('status', status);

  const query = params.toString();
  const endpoint = query ? `/substitutes?${query}` : '/substitutes';
  const data = await apiRequest(endpoint);
  return data?.substitutes || [];
}

export async function confirmSubstitute({
  absenceId,
  slotId,
  substituteTeacherUid,
}) {
  const data = await apiRequest('/substitutes', {
    method: 'POST',
    body: JSON.stringify({ absenceId, slotId, substituteTeacherUid }),
  });
  return data?.substitute;
}

export async function cancelSubstitute(subId) {
  const data = await apiRequest(
    `/substitutes/${encodeURIComponent(subId)}/cancel`,
    { method: 'PATCH' }
  );
  return data?.substitute;
}

export async function getTeacherSubstitutes({ date = '' } = {}) {
  const params = new URLSearchParams();
  if (date) params.set('date', date);
  const query = params.toString();
  const endpoint = query ? `/teacher/substitutes?${query}` : '/teacher/substitutes';
  const data = await apiRequest(endpoint);
  return {
    coveringDuties: data?.coveringDuties || [],
    coveredClasses: data?.coveredClasses || [],
  };
}
