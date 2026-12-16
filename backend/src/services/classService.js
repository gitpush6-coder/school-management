import { FieldValue } from 'firebase-admin/firestore';
import { adminDb } from '../config/firebaseAdmin.js';
import { ServiceError } from './teacherService.js';

export const ALLOWED_CLASS_NAMES = [
  'Nursery',
  'LKG',
  'UKG',
  'Class 1',
  'Class 2',
  'Class 3',
  'Class 4',
];

export const ALLOWED_SECTIONS = ['A', 'B', ''];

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

function normalizeClassInput({ name, section, academicYear }) {
  const cleanName = typeof name === 'string' ? name.trim() : '';
  const cleanSection =
    typeof section === 'string' ? section.trim().toUpperCase() : '';
  const cleanYear =
    typeof academicYear === 'string' ? academicYear.trim() : '';

  if (!ALLOWED_CLASS_NAMES.includes(cleanName)) {
    throw new ServiceError(
      `Class name must be one of: ${ALLOWED_CLASS_NAMES.join(', ')}`,
      400
    );
  }

  if (!ALLOWED_SECTIONS.includes(cleanSection)) {
    throw new ServiceError('Section must be A, B, or empty', 400);
  }

  if (!cleanYear || cleanYear.length < 4 || cleanYear.length > 20) {
    throw new ServiceError(
      'Academic year is required (e.g., 2026-2027)',
      400
    );
  }

  return {
    name: cleanName,
    section: cleanSection,
    academicYear: cleanYear,
  };
}

function formatClassDoc(doc) {
  const data = doc.data() || {};
  return {
    id: data.id || doc.id,
    name: data.name || '',
    section: data.section || '',
    academicYear: data.academicYear || '',
    isActive: Boolean(data.isActive),
    createdByUid: data.createdByUid || '',
    createdAt: toIsoTimestamp(data.createdAt),
    updatedAt: toIsoTimestamp(data.updatedAt),
  };
}

export function createClassService({ db } = {}) {
  function ensureDb() {
    if (!db) {
      throw new ServiceError('Firestore service is not configured', 503);
    }
  }

  async function ensureNoDuplicateActiveClass({
    name,
    section,
    academicYear,
    excludeClassId = null,
  }) {
    const activeSnap = await db
      .collection('classes')
      .where('isActive', '==', true)
      .get();

    const normalizedYear = academicYear.toLowerCase();
    const duplicate = activeSnap.docs.find((doc) => {
      if (excludeClassId && doc.id === excludeClassId) return false;
      const d = doc.data() || {};
      return (
        d.name === name &&
        (d.section || '') === section &&
        String(d.academicYear || '').trim().toLowerCase() === normalizedYear
      );
    });

    if (duplicate) {
      throw new ServiceError(
        'An active class with this name, section, and academic year already exists',
        409
      );
    }
  }

  async function ensureNoActiveStudents(classId) {
    const studentsSnap = await db
      .collection('students')
      .where('classId', '==', classId)
      .get();

    const hasActiveStudent = studentsSnap.docs.some(
      (doc) => doc.data()?.isActive === true
    );

    if (hasActiveStudent) {
      throw new ServiceError(
        'Cannot deactivate a class that still has active students enrolled',
        409
      );
    }
  }

  async function verifyActiveTeacher(teacherUid) {
    const cleanUid = typeof teacherUid === 'string' ? teacherUid.trim() : '';
    if (!cleanUid) {
      throw new ServiceError('Teacher UID is required', 400);
    }

    const teacherDoc = await db.collection('users').doc(cleanUid).get();
    if (!teacherDoc.exists) {
      throw new ServiceError('Teacher account not found', 404);
    }

    const teacherData = teacherDoc.data() || {};
    if (teacherData.role !== 'teacher') {
      throw new ServiceError(
        'Selected user is not a teacher account',
        400
      );
    }

    if (teacherData.isActive !== true) {
      throw new ServiceError(
        'Cannot assign an inactive teacher account',
        400
      );
    }

    return {
      uid: cleanUid,
      displayName: teacherData.displayName || '',
      email: teacherData.email || '',
      isActive: true,
    };
  }

  async function listClasses() {
    ensureDb();
    const snapshot = await db.collection('classes').get();
    const classes = snapshot.docs.map(formatClassDoc);

    classes.sort((a, b) => {
      const idxA = ALLOWED_CLASS_NAMES.indexOf(a.name);
      const idxB = ALLOWED_CLASS_NAMES.indexOf(b.name);
      if (idxA !== idxB) return idxA - idxB;
      return (a.section || '').localeCompare(b.section || '');
    });

    return classes;
  }

  async function createClass({ name, section, academicYear, createdByUid }) {
    ensureDb();
    if (!createdByUid) {
      throw new ServiceError('Authenticated admin UID is required', 401);
    }

    let effectiveAcademicYear = academicYear;
    if (typeof effectiveAcademicYear !== 'string' || !effectiveAcademicYear.trim()) {
      const settingsSnap = await db.collection('schoolSettings').doc('default').get();
      const centralYear = settingsSnap.exists
        ? String(settingsSnap.data()?.currentAcademicYear || '').trim()
        : '';
      if (centralYear) {
        effectiveAcademicYear = centralYear;
      }
    }

    const clean = normalizeClassInput({
      name,
      section,
      academicYear: effectiveAcademicYear,
    });
    await ensureNoDuplicateActiveClass(clean);

    const docRef = db.collection('classes').doc();
    await docRef.set({
      id: docRef.id,
      name: clean.name,
      section: clean.section,
      academicYear: clean.academicYear,
      isActive: true,
      createdByUid,
      createdAt: FieldValue.serverTimestamp(),
      updatedAt: FieldValue.serverTimestamp(),
    });

    return {
      id: docRef.id,
      name: clean.name,
      section: clean.section,
      academicYear: clean.academicYear,
      isActive: true,
      createdByUid,
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
    };
  }

  async function updateClass({ classId, name, section, academicYear }) {
    ensureDb();
    const cleanId = typeof classId === 'string' ? classId.trim() : '';
    if (!cleanId) {
      throw new ServiceError('Class ID is required', 400);
    }

    const docRef = db.collection('classes').doc(cleanId);
    const existingSnap = await docRef.get();
    if (!existingSnap.exists) {
      throw new ServiceError('Class not found', 404);
    }

    const existing = existingSnap.data() || {};
    const clean = normalizeClassInput({ name, section, academicYear });

    if (existing.isActive === true) {
      await ensureNoDuplicateActiveClass({
        ...clean,
        excludeClassId: cleanId,
      });
    }

    await docRef.update({
      name: clean.name,
      section: clean.section,
      academicYear: clean.academicYear,
      updatedAt: FieldValue.serverTimestamp(),
    });

    return {
      id: cleanId,
      name: clean.name,
      section: clean.section,
      academicYear: clean.academicYear,
      isActive: Boolean(existing.isActive),
      createdByUid: existing.createdByUid || '',
      createdAt: toIsoTimestamp(existing.createdAt),
      updatedAt: new Date().toISOString(),
    };
  }

  async function updateClassStatus({ classId, isActive }) {
    ensureDb();
    const cleanId = typeof classId === 'string' ? classId.trim() : '';
    if (!cleanId) {
      throw new ServiceError('Class ID is required', 400);
    }

    if (typeof isActive !== 'boolean') {
      throw new ServiceError('isActive must be a boolean', 400);
    }

    const docRef = db.collection('classes').doc(cleanId);
    const existingSnap = await docRef.get();
    if (!existingSnap.exists) {
      throw new ServiceError('Class not found', 404);
    }

    const existing = existingSnap.data() || {};

    if (!isActive) {
      await ensureNoActiveStudents(cleanId);
    } else {
      await ensureNoDuplicateActiveClass({
        name: existing.name,
        section: existing.section || '',
        academicYear: existing.academicYear || '',
        excludeClassId: cleanId,
      });
    }

    await docRef.update({
      isActive,
      updatedAt: FieldValue.serverTimestamp(),
    });

    return {
      id: cleanId,
      name: existing.name || '',
      section: existing.section || '',
      academicYear: existing.academicYear || '',
      isActive,
      createdByUid: existing.createdByUid || '',
      createdAt: toIsoTimestamp(existing.createdAt),
      updatedAt: new Date().toISOString(),
    };
  }

  async function listClassAssignments(classId) {
    ensureDb();
    const cleanId = typeof classId === 'string' ? classId.trim() : '';
    if (!cleanId) {
      throw new ServiceError('Class ID is required', 400);
    }

    const classSnap = await db.collection('classes').doc(cleanId).get();
    if (!classSnap.exists) {
      throw new ServiceError('Class not found', 404);
    }

    const assignSnap = await db
      .collection('teacherAssignments')
      .where('classId', '==', cleanId)
      .get();

    const assignments = await Promise.all(
      assignSnap.docs.map(async (doc) => {
        const d = doc.data() || {};
        const teacherDoc = d.teacherUid
          ? await db.collection('users').doc(d.teacherUid).get()
          : null;
        const tData = teacherDoc?.exists ? teacherDoc.data() || {} : {};

        return {
          id: d.id || doc.id,
          teacherUid: d.teacherUid || '',
          classId: d.classId || cleanId,
          isClassTeacher: Boolean(d.isClassTeacher),
          isActive: Boolean(d.isActive),
          assignedByUid: d.assignedByUid || '',
          createdAt: toIsoTimestamp(d.createdAt),
          updatedAt: toIsoTimestamp(d.updatedAt),
          teacher: {
            uid: d.teacherUid || '',
            displayName: tData.displayName || '',
            email: tData.email || '',
            isActive: Boolean(tData.isActive),
          },
        };
      })
    );

    assignments.sort((a, b) => Number(b.isActive) - Number(a.isActive));
    return assignments;
  }

  async function assignTeacherToClass({
    classId,
    teacherUid,
    isClassTeacher = false,
    assignedByUid,
  }) {
    ensureDb();
    const cleanClassId = typeof classId === 'string' ? classId.trim() : '';
    if (!cleanClassId) {
      throw new ServiceError('Class ID is required', 400);
    }

    if (!assignedByUid) {
      throw new ServiceError('Authenticated admin UID is required', 401);
    }

    const classSnap = await db.collection('classes').doc(cleanClassId).get();
    if (!classSnap.exists) {
      throw new ServiceError('Class not found', 404);
    }

    const classData = classSnap.data() || {};
    if (classData.isActive !== true) {
      throw new ServiceError(
        'Cannot assign teachers to an inactive class',
        400
      );
    }

    const teacher = await verifyActiveTeacher(teacherUid);

    const assignmentId = `${teacher.uid}_${cleanClassId}`;
    const assignRef = db.collection('teacherAssignments').doc(assignmentId);
    const existingAssignSnap = await assignRef.get();

    if (
      existingAssignSnap.exists &&
      existingAssignSnap.data()?.isActive === true
    ) {
      throw new ServiceError(
        'This teacher is already actively assigned to this class',
        409
      );
    }

    const payload = {
      id: assignmentId,
      teacherUid: teacher.uid,
      classId: cleanClassId,
      isClassTeacher: Boolean(isClassTeacher),
      isActive: true,
      assignedByUid,
      updatedAt: FieldValue.serverTimestamp(),
    };

    if (!existingAssignSnap.exists) {
      payload.createdAt = FieldValue.serverTimestamp();
    }

    await assignRef.set(payload, { merge: true });

    return {
      id: assignmentId,
      teacherUid: teacher.uid,
      classId: cleanClassId,
      isClassTeacher: Boolean(isClassTeacher),
      isActive: true,
      assignedByUid,
      teacher,
      createdAt: existingAssignSnap.exists
        ? toIsoTimestamp(existingAssignSnap.data()?.createdAt)
        : new Date().toISOString(),
      updatedAt: new Date().toISOString(),
    };
  }

  async function updateClassAssignment({
    classId,
    teacherUid,
    isActive,
    isClassTeacher,
  }) {
    ensureDb();
    const cleanClassId = typeof classId === 'string' ? classId.trim() : '';
    const cleanTeacherUid =
      typeof teacherUid === 'string' ? teacherUid.trim() : '';

    if (!cleanClassId || !cleanTeacherUid) {
      throw new ServiceError(
        'Class ID and Teacher UID are required',
        400
      );
    }

    const hasIsActive = typeof isActive === 'boolean';
    const hasIsClassTeacher = typeof isClassTeacher === 'boolean';

    if (!hasIsActive && !hasIsClassTeacher) {
      throw new ServiceError(
        'Provide isActive or isClassTeacher as a boolean',
        400
      );
    }

    const assignmentId = `${cleanTeacherUid}_${cleanClassId}`;
    const assignRef = db.collection('teacherAssignments').doc(assignmentId);
    const existingSnap = await assignRef.get();

    if (!existingSnap.exists) {
      throw new ServiceError('Teacher assignment not found', 404);
    }

    if (hasIsActive && isActive === true) {
      const classSnap = await db.collection('classes').doc(cleanClassId).get();
      if (!classSnap.exists || classSnap.data()?.isActive !== true) {
        throw new ServiceError(
          'Cannot activate an assignment for an inactive class',
          400
        );
      }
      await verifyActiveTeacher(cleanTeacherUid);
    }

    const updates = {
      updatedAt: FieldValue.serverTimestamp(),
    };
    if (hasIsActive) updates.isActive = isActive;
    if (hasIsClassTeacher) updates.isClassTeacher = isClassTeacher;

    await assignRef.update(updates);

    const existing = existingSnap.data() || {};
    return {
      id: assignmentId,
      teacherUid: cleanTeacherUid,
      classId: cleanClassId,
      isActive: hasIsActive ? isActive : Boolean(existing.isActive),
      isClassTeacher: hasIsClassTeacher
        ? isClassTeacher
        : Boolean(existing.isClassTeacher),
      assignedByUid: existing.assignedByUid || '',
      createdAt: toIsoTimestamp(existing.createdAt),
      updatedAt: new Date().toISOString(),
    };
  }

  async function listTeacherAssignedClasses(teacherUid) {
    ensureDb();
    const cleanUid = typeof teacherUid === 'string' ? teacherUid.trim() : '';
    if (!cleanUid) {
      throw new ServiceError('Authenticated teacher UID is required', 401);
    }

    const assignSnap = await db
      .collection('teacherAssignments')
      .where('teacherUid', '==', cleanUid)
      .get();

    const activeAssignments = assignSnap.docs
      .map((doc) => doc.data() || {})
      .filter((a) => a.isActive === true && a.classId);

    if (activeAssignments.length === 0) {
      return [];
    }

    const classDocs = await Promise.all(
      activeAssignments.map((a) => db.collection('classes').doc(a.classId).get())
    );

    const assignedClasses = [];
    for (let i = 0; i < classDocs.length; i += 1) {
      const classDoc = classDocs[i];
      if (!classDoc.exists) continue;
      const cData = classDoc.data() || {};
      if (cData.isActive !== true) continue;

      assignedClasses.push({
        id: cData.id || classDoc.id,
        name: cData.name || '',
        section: cData.section || '',
        academicYear: cData.academicYear || '',
        isClassTeacher: Boolean(activeAssignments[i].isClassTeacher),
      });
    }

    assignedClasses.sort((a, b) => {
      const idxA = ALLOWED_CLASS_NAMES.indexOf(a.name);
      const idxB = ALLOWED_CLASS_NAMES.indexOf(b.name);
      if (idxA !== idxB) return idxA - idxB;
      return (a.section || '').localeCompare(b.section || '');
    });

    return assignedClasses;
  }

  return {
    listClasses,
    createClass,
    updateClass,
    updateClassStatus,
    listClassAssignments,
    assignTeacherToClass,
    updateClassAssignment,
    listTeacherAssignedClasses,
  };
}

const classService = createClassService({ db: adminDb });
export default classService;
