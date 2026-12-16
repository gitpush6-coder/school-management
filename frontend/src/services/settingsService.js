import { apiRequest } from './apiClient';

export async function getAdminSettings() {
  const data = await apiRequest('/settings');
  return {
    settings: data?.settings || {
      id: 'default',
      schoolName: 'Aasha School',
      tagline: '',
      address: '',
      phone: '',
      email: '',
      currentAcademicYear: '',
      hasSavedSettings: false,
    },
    userAccessSummary: data?.userAccessSummary || {
      adminCount: 0,
      activeTeacherCount: 0,
      inactiveTeacherCount: 0,
      activeClassCount: 0,
    },
    timetableLocks: data?.timetableLocks || {
      days: [],
      initializedCount: 0,
      totalDays: 6,
    },
    systemInfo: data?.systemInfo || {
      environment: '',
      firebaseProjectId: '',
      backendVersion: '',
      firebasePlan: 'Spark (Free)',
      serviceAccountConfigured: false,
    },
  };
}

export async function updateAdminSettings(payload) {
  const data = await apiRequest('/settings', {
    method: 'PUT',
    body: JSON.stringify(payload),
  });
  return data?.settings;
}
