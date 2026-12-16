import { FieldValue } from 'firebase-admin/firestore';
import { adminAuth, adminDb } from '../config/firebaseAdmin.js';

export class ServiceError extends Error {
  constructor(message, statusCode = 500) {
    super(message);
    this.name = 'ServiceError';
    this.statusCode = statusCode;
  }
}

const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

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

function formatTeacherDoc(doc) {
  const data = doc.data() || {};
  return {
    uid: data.uid || doc.id,
    displayName: data.displayName || '',
    email: data.email || '',
    role: data.role || 'teacher',
    isActive: Boolean(data.isActive),
    createdByUid: data.createdByUid || '',
    createdAt: toIsoTimestamp(data.createdAt),
    updatedAt: toIsoTimestamp(data.updatedAt),
  };
}

export function createTeacherService({ auth, db } = {}) {
  function ensureInitialized() {
    if (!auth || !db) {
      throw new ServiceError(
        'Firebase Admin service is not configured',
        503
      );
    }
  }

  async function listTeachers() {
    ensureInitialized();

    const snapshot = await db
      .collection('users')
      .where('role', '==', 'teacher')
      .get();

    const teachers = snapshot.docs.map(formatTeacherDoc);
    teachers.sort((a, b) => {
      if (!a.createdAt && !b.createdAt) return 0;
      if (!a.createdAt) return 1;
      if (!b.createdAt) return -1;
      return b.createdAt.localeCompare(a.createdAt);
    });

    return teachers;
  }

  async function createTeacher({ displayName, email, password, createdByUid }) {
    ensureInitialized();

    const cleanName = typeof displayName === 'string' ? displayName.trim() : '';
    const normalizedEmail =
      typeof email === 'string' ? email.trim().toLowerCase() : '';

    if (!cleanName) {
      throw new ServiceError('Teacher full name is required', 400);
    }

    if (!normalizedEmail || !EMAIL_REGEX.test(normalizedEmail)) {
      throw new ServiceError('A valid email address is required', 400);
    }

    if (typeof password !== 'string' || password.length < 6) {
      throw new ServiceError(
        'Temporary password must be at least 6 characters',
        400
      );
    }

    if (!createdByUid) {
      throw new ServiceError('Authenticated admin UID is required', 401);
    }

    let userRecord;
    try {
      userRecord = await auth.createUser({
        email: normalizedEmail,
        password,
        displayName: cleanName,
        emailVerified: false,
        disabled: false,
      });
    } catch (err) {
      if (err?.code === 'auth/email-already-exists') {
        throw new ServiceError(
          'An account with this email address already exists',
          409
        );
      }
      if (err?.code === 'auth/invalid-email') {
        throw new ServiceError('Invalid email address format', 400);
      }
      if (err?.code === 'auth/invalid-password') {
        throw new ServiceError(
          'Temporary password does not meet Firebase requirements',
          400
        );
      }
      throw new ServiceError('Failed to create Firebase Authentication user', 500);
    }

    try {
      await auth.setCustomUserClaims(userRecord.uid, { role: 'teacher' });

      await db.collection('users').doc(userRecord.uid).set({
        uid: userRecord.uid,
        displayName: cleanName,
        email: normalizedEmail,
        role: 'teacher',
        isActive: true,
        createdByUid,
        createdAt: FieldValue.serverTimestamp(),
        updatedAt: FieldValue.serverTimestamp(),
      });
    } catch (postCreateErr) {
      try {
        await auth.deleteUser(userRecord.uid);
      } catch {
        throw new ServiceError(
          `Failed to complete teacher profile setup and automatic rollback failed for uid ${userRecord.uid}. Manual cleanup is required in Firebase Authentication.`,
          500
        );
      }

      throw new ServiceError(
        'Failed to save teacher profile. The partial authentication user was rolled back.',
        500
      );
    }

    return {
      uid: userRecord.uid,
      displayName: cleanName,
      email: normalizedEmail,
      role: 'teacher',
      isActive: true,
      createdByUid,
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
    };
  }

  async function updateTeacherStatus({
    targetUid,
    isActive,
    requestingAdminUid,
  }) {
    ensureInitialized();

    const cleanUid = typeof targetUid === 'string' ? targetUid.trim() : '';
    if (!cleanUid) {
      throw new ServiceError('Teacher UID is required', 400);
    }

    if (typeof isActive !== 'boolean') {
      throw new ServiceError('isActive must be a boolean', 400);
    }

    if (cleanUid === requestingAdminUid) {
      throw new ServiceError(
        'You cannot deactivate or modify your own account status',
        403
      );
    }

    const userRef = db.collection('users').doc(cleanUid);
    const userSnap = await userRef.get();

    if (!userSnap.exists) {
      throw new ServiceError('Teacher account not found', 404);
    }

    const userData = userSnap.data() || {};
    if (userData.role !== 'teacher') {
      throw new ServiceError(
        'Only teacher accounts can be activated or deactivated here',
        403
      );
    }

    let authUser;
    try {
      authUser = await auth.getUser(cleanUid);
    } catch (err) {
      if (err?.code === 'auth/user-not-found') {
        throw new ServiceError(
          'Teacher authentication record not found',
          404
        );
      }
      throw new ServiceError(
        'Failed to read teacher authentication status',
        500
      );
    }

    const previousAuthDisabled = Boolean(authUser.disabled);
    const nextDisabled = !isActive;

    try {
      await auth.updateUser(cleanUid, { disabled: nextDisabled });
    } catch {
      throw new ServiceError(
        'Failed to update Firebase Authentication account status',
        500
      );
    }

    try {
      await userRef.update({
        isActive,
        updatedAt: FieldValue.serverTimestamp(),
      });
    } catch {
      try {
        await auth.updateUser(cleanUid, { disabled: previousAuthDisabled });
      } catch {
        throw new ServiceError(
          `Failed to update Firestore teacher status and failed to restore Firebase Auth state for uid ${cleanUid}. Manual reconciliation required.`,
          500
        );
      }

      throw new ServiceError(
        'Failed to update teacher status in Firestore. Firebase Authentication state was restored.',
        500
      );
    }

    if (!isActive) {
      try {
        await auth.revokeRefreshTokens(cleanUid);
      } catch {
        throw new ServiceError(
          'Teacher account was disabled in Auth and Firestore, but refresh token revocation failed. Existing sessions may remain valid until token expiry.',
          500
        );
      }
    }

    return {
      uid: cleanUid,
      displayName: userData.displayName || '',
      email: userData.email || '',
      role: 'teacher',
      isActive,
      createdByUid: userData.createdByUid || '',
      createdAt: toIsoTimestamp(userData.createdAt),
      updatedAt: new Date().toISOString(),
    };
  }

  return {
    listTeachers,
    createTeacher,
    updateTeacherStatus,
  };
}

const teacherService = createTeacherService({
  auth: adminAuth,
  db: adminDb,
});

export default teacherService;
