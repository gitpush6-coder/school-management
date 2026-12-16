import { FieldValue } from 'firebase-admin/firestore';
import { adminDb } from '../config/firebaseAdmin.js';
import { ServiceError } from './teacherService.js';
import classService from './classService.js';

const DEFAULT_PAGE_SIZE = 20;
const MAX_PAGE_SIZE = 50;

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

function parsePositiveInt(value, fieldLabel) {
  const num = Number(value);
  if (!Number.isInteger(num) || num < 1) {
    throw new ServiceError(
      `${fieldLabel} must be a positive whole number`,
      400
    );
  }
  return num;
}

function normalizeStudentInput({
  fullName,
  admissionNumber,
  classId,
  rollNumber,
}) {
  const cleanName = typeof fullName === 'string' ? fullName.trim() : '';
  const cleanAdm =
    typeof admissionNumber === 'string' ? admissionNumber.trim() : '';
  const cleanClassId = typeof classId === 'string' ? classId.trim() : '';

  if (!cleanName) {
    throw new ServiceError('Student full name is required', 400);
  }

  if (!cleanAdm) {
    throw new ServiceError('Admission number is required', 400);
  }

  if (!cleanClassId) {
    throw new ServiceError('Class selection is required', 400);
  }

  const parsedRoll = parsePositiveInt(rollNumber, 'Roll number');

  return {
    fullName: cleanName,
    admissionNumber: cleanAdm,
    admissionNumberNormalized: cleanAdm.toUpperCase(),
    classId: cleanClassId,
    rollNumber: parsedRoll,
  };
}

function formatStudentDoc(doc, classMap = null) {
  const data = doc.data() || {};
  const classInfo = classMap?.get(data.classId) || null;
  return {
    id: data.id || doc.id,
    fullName: data.fullName || '',
    admissionNumber: data.admissionNumber || '',
    classId: data.classId || '',
    className: classInfo?.name || '',
    classSection: classInfo?.section || '',
    academicYear: classInfo?.academicYear || '',
    rollNumber: Number(data.rollNumber) || 0,
    isActive: Boolean(data.isActive),
    createdByUid: data.createdByUid || '',
    createdAt: toIsoTimestamp(data.createdAt),
    updatedAt: toIsoTimestamp(data.updatedAt),
  };
}

export function createStudentService({ db, classesSvc = classService } = {}) {
  function ensureDb() {
    if (!db) {
      throw new ServiceError('Firestore service is not configured', 503);
    }
  }

  async function buildClassMap(classIds) {
    const uniqueIds = [...new Set(classIds.filter(Boolean))];
    if (uniqueIds.length === 0) return new Map();

    const docs = await Promise.all(
      uniqueIds.map((id) => db.collection('classes').doc(id).get())
    );

    const map = new Map();
    for (const doc of docs) {
      if (doc.exists) {
        const d = doc.data() || {};
        map.set(doc.id, {
          id: doc.id,
          name: d.name || '',
          section: d.section || '',
          academicYear: d.academicYear || '',
          isActive: Boolean(d.isActive),
        });
      }
    }
    return map;
  }

  async function listStudents({
    page = 1,
    pageSize = DEFAULT_PAGE_SIZE,
    classId = '',
    status = '',
  } = {}) {
    ensureDb();

    const parsedPage =
      page === undefined || page === ''
        ? 1
        : parsePositiveInt(page, 'page');
    const parsedPageSize =
      pageSize === undefined || pageSize === ''
        ? DEFAULT_PAGE_SIZE
        : parsePositiveInt(pageSize, 'pageSize');

    if (parsedPageSize > MAX_PAGE_SIZE) {
      throw new ServiceError(
        `pageSize cannot exceed ${MAX_PAGE_SIZE}`,
        400
      );
    }

    const cleanClassId = typeof classId === 'string' ? classId.trim() : '';
    const cleanStatus =
      typeof status === 'string' ? status.trim().toLowerCase() : '';

    if (cleanStatus && cleanStatus !== 'active' && cleanStatus !== 'inactive') {
      throw new ServiceError(
        'status filter must be either "active" or "inactive"',
        400
      );
    }

    let query = db.collection('students');
    if (cleanClassId) {
      query = query.where('classId', '==', cleanClassId);
    }
    if (cleanStatus === 'active') {
      query = query.where('isActive', '==', true);
    } else if (cleanStatus === 'inactive') {
      query = query.where('isActive', '==', false);
    }

    const countSnap = await query.count().get();
    const totalItems = countSnap.data().count || 0;
    const totalPages = Math.max(1, Math.ceil(totalItems / parsedPageSize));
    const offset = (parsedPage - 1) * parsedPageSize;

    let orderedQuery = query;
    if (cleanClassId) {
      orderedQuery = orderedQuery.orderBy('rollNumber', 'asc');
    } else {
      orderedQuery = orderedQuery
        .orderBy('classId', 'asc')
        .orderBy('rollNumber', 'asc');
    }

    const pageSnap = await orderedQuery
      .offset(offset)
      .limit(parsedPageSize)
      .get();

    const classIds = pageSnap.docs.map((doc) => doc.data()?.classId);
    const classMap = await buildClassMap(classIds);

    const students = pageSnap.docs.map((doc) => formatStudentDoc(doc, classMap));

    return {
      students,
      pagination: {
        page: parsedPage,
        pageSize: parsedPageSize,
        totalItems,
        totalPages,
        hasNextPage: parsedPage < totalPages,
        hasPrevPage: parsedPage > 1,
      },
    };
  }

  async function createStudent({
    fullName,
    admissionNumber,
    classId,
    rollNumber,
    createdByUid,
  }) {
    ensureDb();
    if (!createdByUid) {
      throw new ServiceError('Authenticated admin UID is required', 401);
    }

    const clean = normalizeStudentInput({
      fullName,
      admissionNumber,
      classId,
      rollNumber,
    });

    const created = await db.runTransaction(async (tx) => {
      const classRef = db.collection('classes').doc(clean.classId);
      const classSnap = await tx.get(classRef);
      if (!classSnap.exists) {
        throw new ServiceError('Selected class not found', 404);
      }

      const classData = classSnap.data() || {};
      if (classData.isActive !== true) {
        throw new ServiceError(
          'Cannot assign a student to an inactive class',
          400
        );
      }

      const admQuery = db
        .collection('students')
        .where('admissionNumberNormalized', '==', clean.admissionNumberNormalized)
        .limit(1);
      const admSnap = await tx.get(admQuery);
      if (!admSnap.empty) {
        throw new ServiceError(
          'A student with this admission number already exists',
          409
        );
      }

      const classStudentsQuery = db
        .collection('students')
        .where('classId', '==', clean.classId);
      const classStudentsSnap = await tx.get(classStudentsQuery);
      const rollTaken = classStudentsSnap.docs.some((doc) => {
        const d = doc.data() || {};
        return d.isActive === true && Number(d.rollNumber) === clean.rollNumber;
      });

      if (rollTaken) {
        throw new ServiceError(
          `Roll number ${clean.rollNumber} is already assigned to an active student in this class`,
          409
        );
      }

      const studentRef = db.collection('students').doc();
      tx.set(studentRef, {
        id: studentRef.id,
        fullName: clean.fullName,
        admissionNumber: clean.admissionNumber,
        admissionNumberNormalized: clean.admissionNumberNormalized,
        classId: clean.classId,
        rollNumber: clean.rollNumber,
        isActive: true,
        createdByUid,
        createdAt: FieldValue.serverTimestamp(),
        updatedAt: FieldValue.serverTimestamp(),
      });

      return {
        id: studentRef.id,
        fullName: clean.fullName,
        admissionNumber: clean.admissionNumber,
        classId: clean.classId,
        className: classData.name || '',
        classSection: classData.section || '',
        academicYear: classData.academicYear || '',
        rollNumber: clean.rollNumber,
        isActive: true,
        createdByUid,
        createdAt: new Date().toISOString(),
        updatedAt: new Date().toISOString(),
      };
    });

    return created;
  }

  async function updateStudent({
    studentId,
    fullName,
    admissionNumber,
    classId,
    rollNumber,
  }) {
    ensureDb();
    const cleanId = typeof studentId === 'string' ? studentId.trim() : '';
    if (!cleanId) {
      throw new ServiceError('Student ID is required', 400);
    }

    const clean = normalizeStudentInput({
      fullName,
      admissionNumber,
      classId,
      rollNumber,
    });

    const updated = await db.runTransaction(async (tx) => {
      const studentRef = db.collection('students').doc(cleanId);
      const studentSnap = await tx.get(studentRef);
      if (!studentSnap.exists) {
        throw new ServiceError('Student not found', 404);
      }

      const existing = studentSnap.data() || {};
      const isTransfer = clean.classId !== existing.classId;

      const classRef = db.collection('classes').doc(clean.classId);
      const classSnap = await tx.get(classRef);
      if (!classSnap.exists) {
        throw new ServiceError('Selected class not found', 404);
      }

      const classData = classSnap.data() || {};
      if ((isTransfer || existing.isActive === true) && classData.isActive !== true) {
        throw new ServiceError(
          'Destination class must be active',
          400
        );
      }

      if (clean.admissionNumberNormalized !== existing.admissionNumberNormalized) {
        const admQuery = db
          .collection('students')
          .where('admissionNumberNormalized', '==', clean.admissionNumberNormalized);
        const admSnap = await tx.get(admQuery);
        const duplicateAdm = admSnap.docs.some((doc) => doc.id !== cleanId);
        if (duplicateAdm) {
          throw new ServiceError(
            'A student with this admission number already exists',
            409
          );
        }
      }

      if (
        existing.isActive === true &&
        (isTransfer || clean.rollNumber !== Number(existing.rollNumber))
      ) {
        const classStudentsQuery = db
          .collection('students')
          .where('classId', '==', clean.classId);
        const classStudentsSnap = await tx.get(classStudentsQuery);
        const rollTaken = classStudentsSnap.docs.some((doc) => {
          if (doc.id === cleanId) return false;
          const d = doc.data() || {};
          return d.isActive === true && Number(d.rollNumber) === clean.rollNumber;
        });

        if (rollTaken) {
          throw new ServiceError(
            `Roll number ${clean.rollNumber} is already assigned to an active student in this class`,
            409
          );
        }
      }

      tx.update(studentRef, {
        fullName: clean.fullName,
        admissionNumber: clean.admissionNumber,
        admissionNumberNormalized: clean.admissionNumberNormalized,
        classId: clean.classId,
        rollNumber: clean.rollNumber,
        updatedAt: FieldValue.serverTimestamp(),
      });

      return {
        id: cleanId,
        fullName: clean.fullName,
        admissionNumber: clean.admissionNumber,
        classId: clean.classId,
        className: classData.name || '',
        classSection: classData.section || '',
        academicYear: classData.academicYear || '',
        rollNumber: clean.rollNumber,
        isActive: Boolean(existing.isActive),
        createdByUid: existing.createdByUid || '',
        createdAt: toIsoTimestamp(existing.createdAt),
        updatedAt: new Date().toISOString(),
      };
    });

    return updated;
  }

  async function updateStudentStatus({ studentId, isActive }) {
    ensureDb();
    const cleanId = typeof studentId === 'string' ? studentId.trim() : '';
    if (!cleanId) {
      throw new ServiceError('Student ID is required', 400);
    }

    if (typeof isActive !== 'boolean') {
      throw new ServiceError('isActive must be a boolean', 400);
    }

    const updated = await db.runTransaction(async (tx) => {
      const studentRef = db.collection('students').doc(cleanId);
      const studentSnap = await tx.get(studentRef);
      if (!studentSnap.exists) {
        throw new ServiceError('Student not found', 404);
      }

      const existing = studentSnap.data() || {};
      const classRef = db.collection('classes').doc(existing.classId);
      const classSnap = await tx.get(classRef);
      const classData = classSnap.exists ? classSnap.data() || {} : {};

      if (isActive === true && existing.isActive !== true) {
        if (!classSnap.exists || classData.isActive !== true) {
          throw new ServiceError(
            'Cannot reactivate student because their assigned class is inactive',
            400
          );
        }

        const classStudentsQuery = db
          .collection('students')
          .where('classId', '==', existing.classId);
        const classStudentsSnap = await tx.get(classStudentsQuery);
        const rollTaken = classStudentsSnap.docs.some((doc) => {
          if (doc.id === cleanId) return false;
          const d = doc.data() || {};
          return (
            d.isActive === true &&
            Number(d.rollNumber) === Number(existing.rollNumber)
          );
        });

        if (rollTaken) {
          throw new ServiceError(
            `Cannot reactivate student: roll number ${existing.rollNumber} is already occupied in this class`,
            409
          );
        }
      }

      tx.update(studentRef, {
        isActive,
        updatedAt: FieldValue.serverTimestamp(),
      });

      return {
        id: cleanId,
        fullName: existing.fullName || '',
        admissionNumber: existing.admissionNumber || '',
        classId: existing.classId || '',
        className: classData.name || '',
        classSection: classData.section || '',
        academicYear: classData.academicYear || '',
        rollNumber: Number(existing.rollNumber) || 0,
        isActive,
        createdByUid: existing.createdByUid || '',
        createdAt: toIsoTimestamp(existing.createdAt),
        updatedAt: new Date().toISOString(),
      };
    });

    return updated;
  }

  async function listTeacherStudents({ teacherUid, classId = '' }) {
    ensureDb();
    if (!teacherUid) {
      throw new ServiceError('Authenticated teacher UID is required', 401);
    }

    const assignedClasses = await classesSvc.listTeacherAssignedClasses(
      teacherUid
    );

    const cleanClassId = typeof classId === 'string' ? classId.trim() : '';
    if (cleanClassId) {
      const targetClass = assignedClasses.find((c) => c.id === cleanClassId);
      if (!targetClass) {
        throw new ServiceError(
          'You are not authorized to view students for this class',
          403
        );
      }
    }

    const targetClassIds = cleanClassId
      ? [cleanClassId]
      : assignedClasses.map((c) => c.id);

    if (targetClassIds.length === 0) {
      return [];
    }

    const classMap = new Map(assignedClasses.map((c) => [c.id, c]));

    // Firestore 'in' supports up to 30 values per query
    const chunks = [];
    for (let i = 0; i < targetClassIds.length; i += 30) {
      chunks.push(targetClassIds.slice(i, i + 30));
    }

    const snapshots = await Promise.all(
      chunks.map((chunk) =>
        db.collection('students').where('classId', 'in', chunk).get()
      )
    );

    const students = [];
    for (const snap of snapshots) {
      for (const doc of snap.docs) {
        const d = doc.data() || {};
        if (d.isActive !== true) continue;
        const cInfo = classMap.get(d.classId);
        students.push({
          id: d.id || doc.id,
          fullName: d.fullName || '',
          admissionNumber: d.admissionNumber || '',
          classId: d.classId || '',
          className: cInfo?.name || '',
          classSection: cInfo?.section || '',
          academicYear: cInfo?.academicYear || '',
          rollNumber: Number(d.rollNumber) || 0,
        });
      }
    }

    students.sort((a, b) => {
      if (a.classId !== b.classId) {
        return a.className.localeCompare(b.className);
      }
      return a.rollNumber - b.rollNumber;
    });

    return students;
  }

  return {
    listStudents,
    createStudent,
    updateStudent,
    updateStudentStatus,
    listTeacherStudents,
  };
}

const studentService = createStudentService({
  db: adminDb,
  classesSvc: classService,
});

export default studentService;
