import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import { FieldValue } from 'firebase-admin/firestore';
import { adminDb } from '../config/firebaseAdmin.js';
import env from '../config/env.js';
import { ServiceError } from './teacherService.js';
import {
  ALLOWED_WEEKDAYS,
  TIMETABLE_LOCK_COLLECTION,
} from './timetableService.js';

export const SETTINGS_COLLECTION = 'schoolSettings';
export const SETTINGS_DOC_ID = 'default';
export const DEFAULT_SCHOOL_NAME = 'Aasha School';

const ALLOWED_SETTING_KEYS = new Set([
  'schoolName',
  'tagline',
  'address',
  'phone',
  'email',
  'currentAcademicYear',
]);

const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const backendPkgPath = path.resolve(__dirname, '../../package.json');

function readBackendVersion() {
  try {
    const raw = fs.readFileSync(backendPkgPath, 'utf8');
    const parsed = JSON.parse(raw);
    return typeof parsed?.version === 'string' ? parsed.version : '0.1.0';
  } catch {
    return '0.1.0';
  }
}

const BACKEND_VERSION = readBackendVersion();

function cleanText(value) {
  return typeof value === 'string' ? value.trim() : '';
}

function toIsoTimestamp(value) {
  if (!value) return null;
  if (typeof value.toDate === 'function') {
    return value.toDate().toISOString();
  }
  if (value instanceof Date) {
    return value.toISOString();
  }
  return null;
}

export function validateSettingsPayload(payload) {
  if (!payload || typeof payload !== 'object' || Array.isArray(payload)) {
    throw new ServiceError('Settings payload must be an object', 400);
  }

  for (const key of Object.keys(payload)) {
    if (!ALLOWED_SETTING_KEYS.has(key)) {
      throw new ServiceError(
        `Unknown or disallowed setting field: ${key}`,
        400
      );
    }
  }

  const schoolName = cleanText(payload.schoolName);
  if (!schoolName) {
    throw new ServiceError('School name is required', 400);
  }
  if (schoolName.length > 120) {
    throw new ServiceError('School name cannot exceed 120 characters', 400);
  }

  const tagline = cleanText(payload.tagline);
  if (tagline.length > 160) {
    throw new ServiceError('Tagline cannot exceed 160 characters', 400);
  }

  const address = cleanText(payload.address);
  if (address.length > 300) {
    throw new ServiceError('Address cannot exceed 300 characters', 400);
  }

  const phone = cleanText(payload.phone);
  if (phone.length > 30) {
    throw new ServiceError('Phone cannot exceed 30 characters', 400);
  }

  const email = cleanText(payload.email);
  if (email) {
    if (email.length > 120 || !EMAIL_REGEX.test(email)) {
      throw new ServiceError('Please provide a valid email address', 400);
    }
  }

  const currentAcademicYear = cleanText(payload.currentAcademicYear);
  if (currentAcademicYear) {
    if (currentAcademicYear.length < 4 || currentAcademicYear.length > 20) {
      throw new ServiceError(
        'Academic year must be between 4 and 20 characters',
        400
      );
    }
  }

  return {
    schoolName,
    tagline,
    address,
    phone,
    email,
    currentAcademicYear,
  };
}

export function createSettingsService({ db, appEnv = env } = {}) {
  function ensureDb() {
    if (!db) {
      throw new ServiceError('Firestore service is not configured', 503);
    }
  }

  async function getCount(query) {
    const snap = await query.count().get();
    return snap.data()?.count || 0;
  }

  function formatSettings(snap) {
    const exists = Boolean(snap?.exists);
    const data = exists ? snap.data() || {} : {};
    return {
      id: SETTINGS_DOC_ID,
      schoolName: cleanText(data.schoolName) || DEFAULT_SCHOOL_NAME,
      tagline: cleanText(data.tagline),
      address: cleanText(data.address),
      phone: cleanText(data.phone),
      email: cleanText(data.email),
      currentAcademicYear: cleanText(data.currentAcademicYear),
      hasSavedSettings: exists,
      updatedByUid: data.updatedByUid || null,
      createdAt: toIsoTimestamp(data.createdAt),
      updatedAt: toIsoTimestamp(data.updatedAt),
    };
  }

  async function getAdminSettings() {
    ensureDb();

    const settingsRef = db.collection(SETTINGS_COLLECTION).doc(SETTINGS_DOC_ID);

    const [
      settingsSnap,
      adminCount,
      activeTeacherCount,
      inactiveTeacherCount,
      activeClassCount,
      ...lockSnaps
    ] = await Promise.all([
      settingsRef.get(),
      getCount(db.collection('users').where('role', '==', 'admin')),
      getCount(
        db
          .collection('users')
          .where('role', '==', 'teacher')
          .where('isActive', '==', true)
      ),
      getCount(
        db
          .collection('users')
          .where('role', '==', 'teacher')
          .where('isActive', '==', false)
      ),
      getCount(db.collection('classes').where('isActive', '==', true)),
      ...ALLOWED_WEEKDAYS.map((day) =>
        db.collection(TIMETABLE_LOCK_COLLECTION).doc(day).get()
      ),
    ]);

    const days = ALLOWED_WEEKDAYS.map((day, idx) => {
      const snap = lockSnaps[idx];
      const d = snap?.exists ? snap.data() || {} : {};
      return {
        dayOfWeek: day,
        initialized: Boolean(snap?.exists),
        updatedAt: toIsoTimestamp(d.updatedAt),
      };
    });

    const initializedCount = days.filter((d) => d.initialized).length;

    return {
      settings: formatSettings(settingsSnap),
      userAccessSummary: {
        adminCount,
        activeTeacherCount,
        inactiveTeacherCount,
        activeClassCount,
      },
      timetableLocks: {
        days,
        initializedCount,
        totalDays: ALLOWED_WEEKDAYS.length,
      },
      systemInfo: {
        environment: appEnv.nodeEnv || 'development',
        firebaseProjectId: appEnv.firebaseProjectId || '',
        backendVersion: BACKEND_VERSION,
        firebasePlan: 'Spark (Free)',
        serviceAccountConfigured: Boolean(appEnv.hasServiceAccountFile),
      },
    };
  }

  async function updateAdminSettings(payload = {}, adminUid = '') {
    ensureDb();
    const cleanAdminUid = cleanText(adminUid);
    if (!cleanAdminUid) {
      throw new ServiceError('Authenticated admin UID is required', 401);
    }

    const validated = validateSettingsPayload(payload);
    const settingsRef = db.collection(SETTINGS_COLLECTION).doc(SETTINGS_DOC_ID);
    const existingSnap = await settingsRef.get();

    const writeData = {
      id: SETTINGS_DOC_ID,
      ...validated,
      updatedByUid: cleanAdminUid,
      updatedAt: FieldValue.serverTimestamp(),
    };
    if (!existingSnap.exists) {
      writeData.createdAt = FieldValue.serverTimestamp();
    }

    await settingsRef.set(writeData, { merge: true });

    const nowIso = new Date().toISOString();
    return {
      id: SETTINGS_DOC_ID,
      ...validated,
      hasSavedSettings: true,
      updatedByUid: cleanAdminUid,
      createdAt: existingSnap.exists
        ? toIsoTimestamp(existingSnap.data()?.createdAt)
        : nowIso,
      updatedAt: nowIso,
    };
  }

  return {
    getAdminSettings,
    updateAdminSettings,
  };
}

const settingsService = createSettingsService({ db: adminDb, appEnv: env });
export default settingsService;
