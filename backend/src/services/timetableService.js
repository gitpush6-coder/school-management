import { FieldValue } from 'firebase-admin/firestore';
import { adminDb } from '../config/firebaseAdmin.js';
import { ServiceError } from './teacherService.js';

export const TIMETABLE_LOCK_COLLECTION = 'timetableDayLocks';

export const ALLOWED_WEEKDAYS = [
  'monday',
  'tuesday',
  'wednesday',
  'thursday',
  'friday',
  'saturday',
];

const WEEKDAY_ORDER = new Map(ALLOWED_WEEKDAYS.map((d, i) => [d, i]));
const TIME_24H_REGEX = /^(?:[01]\d|2[0-3]):[0-5]\d$/;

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

export function parseTimeToMinutes(timeStr, fieldLabel = 'Time') {
  const clean = cleanText(timeStr);
  if (!TIME_24H_REGEX.test(clean)) {
    throw new ServiceError(
      `${fieldLabel} must be in valid 24-hour HH:MM format`,
      400
    );
  }
  const [hoursStr, minutesStr] = clean.split(':');
  return Number(hoursStr) * 60 + Number(minutesStr);
}

export function validateWeekday(dayOfWeek) {
  const cleanDay = cleanText(dayOfWeek).toLowerCase();
  if (!WEEKDAY_ORDER.has(cleanDay)) {
    throw new ServiceError(
      'dayOfWeek must be monday, tuesday, wednesday, thursday, friday, or saturday',
      400
    );
  }
  return cleanDay;
}

export function intervalsOverlap(startA, endA, startB, endB) {
  return startA < endB && startB < endA;
}

function validateSlotPayload({
  classId,
  teacherUid,
  dayOfWeek,
  startTime,
  endTime,
  subject,
}) {
  const cleanClassId = cleanText(classId);
  const cleanTeacherUid = cleanText(teacherUid);
  const cleanSubject = cleanText(subject);

  if (!cleanClassId) {
    throw new ServiceError('classId is required', 400);
  }
  if (!cleanTeacherUid) {
    throw new ServiceError('teacherUid is required', 400);
  }
  if (!cleanSubject) {
    throw new ServiceError('subject is required', 400);
  }

  const cleanDay = validateWeekday(dayOfWeek);
  const cleanStartTime = cleanText(startTime);
  const cleanEndTime = cleanText(endTime);
  const startMinutes = parseTimeToMinutes(cleanStartTime, 'startTime');
  const endMinutes = parseTimeToMinutes(cleanEndTime, 'endTime');

  if (endMinutes <= startMinutes) {
    throw new ServiceError('endTime must be later than startTime', 400);
  }

  return {
    classId: cleanClassId,
    teacherUid: cleanTeacherUid,
    dayOfWeek: cleanDay,
    startTime: cleanStartTime,
    endTime: cleanEndTime,
    startMinutes,
    endMinutes,
    subject: cleanSubject,
  };
}

function parseBooleanFilter(value) {
  if (typeof value === 'boolean') return value;
  const clean = cleanText(value).toLowerCase();
  if (clean === 'true') return true;
  if (clean === 'false') return false;
  throw new ServiceError('isActive filter must be true or false', 400);
}

export async function acquireWeekdayLocksTx(db, tx, dayOfWeeks = []) {
  const uniqueDays = [...new Set(dayOfWeeks.filter(Boolean))].sort((a, b) =>
    a.localeCompare(b)
  );
  const lockRefs = uniqueDays.map((day) =>
    db.collection(TIMETABLE_LOCK_COLLECTION).doc(day)
  );
  const lockSnaps = await Promise.all(lockRefs.map((ref) => tx.get(ref)));

  for (let i = 0; i < lockSnaps.length; i += 1) {
    if (!lockSnaps[i].exists) {
      throw new ServiceError(
        `Timetable lock document for "${uniqueDays[i]}" is missing. Run "npm run init:timetable-locks" in backend before managing timetable slots.`,
        503
      );
    }
  }

  return lockRefs;
}

export function touchWeekdayLocksTx(tx, lockRefs = []) {
  for (const ref of lockRefs) {
    tx.update(ref, {
      updatedAt: FieldValue.serverTimestamp(),
    });
  }
}

export function createTimetableService({ db } = {}) {
  function ensureDb() {
    if (!db) {
      throw new ServiceError('Firestore service is not configured', 503);
    }
  }

  async function acquireLocks(tx, dayOfWeeks = []) {
    return acquireWeekdayLocksTx(db, tx, dayOfWeeks);
  }

  async function verifyEligibilityAndConflictsTx(
    tx,
    { classId, teacherUid, dayOfWeek, startMinutes, endMinutes },
    excludeSlotId = ''
  ) {
    const assignmentId = `${teacherUid}_${classId}`;
    const classRef = db.collection('classes').doc(classId);
    const teacherRef = db.collection('users').doc(teacherUid);
    const assignRef = db.collection('teacherAssignments').doc(assignmentId);
    const activeSlotsQuery = db
      .collection('timetableSlots')
      .where('dayOfWeek', '==', dayOfWeek)
      .where('isActive', '==', true);

    const [classSnap, teacherSnap, assignSnap, activeSlotsSnap] =
      await Promise.all([
        tx.get(classRef),
        tx.get(teacherRef),
        tx.get(assignRef),
        tx.get(activeSlotsQuery),
      ]);

    if (!classSnap.exists) {
      throw new ServiceError('Selected class not found', 404);
    }
    const classData = classSnap.data() || {};
    if (classData.isActive !== true) {
      throw new ServiceError('Selected class is inactive', 400);
    }

    if (!teacherSnap.exists) {
      throw new ServiceError('Selected teacher not found', 404);
    }
    const teacherData = teacherSnap.data() || {};
    if (teacherData.role !== 'teacher') {
      throw new ServiceError('Selected user is not a teacher', 400);
    }
    if (teacherData.isActive !== true) {
      throw new ServiceError('Selected teacher is inactive', 400);
    }

    if (!assignSnap.exists || assignSnap.data()?.isActive !== true) {
      throw new ServiceError(
        'Selected teacher is not actively assigned to this class',
        400
      );
    }

    for (const doc of activeSlotsSnap.docs) {
      if (excludeSlotId && doc.id === excludeSlotId) {
        continue;
      }
      const slot = doc.data() || {};
      if (!intervalsOverlap(startMinutes, endMinutes, slot.startMinutes, slot.endMinutes)) {
        continue;
      }

      if (slot.classId === classId) {
        throw new ServiceError(
          'This class already has an overlapping active timetable slot at this time',
          409
        );
      }

      if (slot.teacherUid === teacherUid) {
        throw new ServiceError(
          'This teacher is already scheduled in an overlapping active timetable slot at this time',
          409
        );
      }
    }

    return { classData, teacherData };
  }

  async function buildEnrichedMaps(docs) {
    const classIds = [
      ...new Set(docs.map((d) => d.data()?.classId).filter(Boolean)),
    ];
    const teacherUids = [
      ...new Set(docs.map((d) => d.data()?.teacherUid).filter(Boolean)),
    ];

    const [classDocs, teacherDocs] = await Promise.all([
      Promise.all(classIds.map((id) => db.collection('classes').doc(id).get())),
      Promise.all(teacherUids.map((uid) => db.collection('users').doc(uid).get())),
    ]);

    const classMap = new Map();
    for (const doc of classDocs) {
      if (doc.exists) {
        classMap.set(doc.id, doc.data() || {});
      }
    }

    const teacherMap = new Map();
    for (const doc of teacherDocs) {
      if (doc.exists) {
        teacherMap.set(doc.id, doc.data() || {});
      }
    }

    return { classMap, teacherMap };
  }

  function formatSlot(id, data, classData = {}, teacherData = {}) {
    return {
      id: data.id || id,
      classId: data.classId || '',
      className: classData.name || '',
      classSection: classData.section || '',
      academicYear: classData.academicYear || '',
      teacherUid: data.teacherUid || '',
      teacherName: teacherData.displayName || '',
      teacherEmail: teacherData.email || '',
      dayOfWeek: data.dayOfWeek || '',
      startTime: data.startTime || '',
      endTime: data.endTime || '',
      startMinutes: Number(data.startMinutes) || 0,
      endMinutes: Number(data.endMinutes) || 0,
      subject: data.subject || '',
      isActive: Boolean(data.isActive),
      createdByUid: data.createdByUid || '',
      updatedByUid: data.updatedByUid || '',
      createdAt: toIsoTimestamp(data.createdAt),
      updatedAt: toIsoTimestamp(data.updatedAt),
    };
  }

  async function listTimetableSlots({
    classId = '',
    teacherUid = '',
    dayOfWeek = '',
    isActive,
  } = {}) {
    ensureDb();

    const cleanClassId = cleanText(classId);
    const cleanTeacherUid = cleanText(teacherUid);
    const cleanDay = dayOfWeek ? validateWeekday(dayOfWeek) : '';
    const hasIsActive =
      isActive !== undefined && isActive !== '' && isActive !== null;
    const parsedIsActive = hasIsActive ? parseBooleanFilter(isActive) : null;

    let query = db.collection('timetableSlots');
    if (cleanClassId) query = query.where('classId', '==', cleanClassId);
    if (cleanTeacherUid) query = query.where('teacherUid', '==', cleanTeacherUid);
    if (cleanDay) query = query.where('dayOfWeek', '==', cleanDay);
    if (hasIsActive) query = query.where('isActive', '==', parsedIsActive);

    const snapshot = await query.get();
    const { classMap, teacherMap } = await buildEnrichedMaps(snapshot.docs);

    const slots = snapshot.docs
      .map((doc) => {
        const d = doc.data() || {};
        return formatSlot(
          doc.id,
          d,
          classMap.get(d.classId) || {},
          teacherMap.get(d.teacherUid) || {}
        );
      })
      .sort((a, b) => {
        const dayDiff =
          (WEEKDAY_ORDER.get(a.dayOfWeek) ?? 99) -
          (WEEKDAY_ORDER.get(b.dayOfWeek) ?? 99);
        if (dayDiff !== 0) return dayDiff;
        if (a.startMinutes !== b.startMinutes) {
          return a.startMinutes - b.startMinutes;
        }
        return a.className.localeCompare(b.className);
      });

    return slots;
  }

  async function listTeacherTimetableSlots(teacherUid) {
    ensureDb();
    const cleanTeacherUid = cleanText(teacherUid);
    if (!cleanTeacherUid) {
      throw new ServiceError('Authenticated teacher UID is required', 401);
    }

    const teacherSnap = await db.collection('users').doc(cleanTeacherUid).get();
    if (
      !teacherSnap.exists ||
      teacherSnap.data()?.role !== 'teacher' ||
      teacherSnap.data()?.isActive !== true
    ) {
      throw new ServiceError('Active teacher account required', 403);
    }

    const slots = await listTimetableSlots({
      teacherUid: cleanTeacherUid,
      isActive: true,
    });

    return slots.map((slot) => ({
      id: slot.id,
      classId: slot.classId,
      className: slot.className,
      classSection: slot.classSection,
      academicYear: slot.academicYear,
      dayOfWeek: slot.dayOfWeek,
      startTime: slot.startTime,
      endTime: slot.endTime,
      startMinutes: slot.startMinutes,
      endMinutes: slot.endMinutes,
      subject: slot.subject,
    }));
  }

  async function createTimetableSlot(data = {}, adminUid = '') {
    ensureDb();
    const cleanAdminUid = cleanText(adminUid);
    if (!cleanAdminUid) {
      throw new ServiceError('Authenticated admin UID is required', 401);
    }

    const validated = validateSlotPayload(data);

    return db.runTransaction(async (tx) => {
      const lockRefs = await acquireLocks(tx, [validated.dayOfWeek]);
      const { classData, teacherData } = await verifyEligibilityAndConflictsTx(
        tx,
        validated
      );

      const slotRef = db.collection('timetableSlots').doc();
      const docPayload = {
        id: slotRef.id,
        ...validated,
        isActive: true,
        createdByUid: cleanAdminUid,
        updatedByUid: cleanAdminUid,
        createdAt: FieldValue.serverTimestamp(),
        updatedAt: FieldValue.serverTimestamp(),
      };

      tx.set(slotRef, docPayload);
      touchWeekdayLocksTx(tx, lockRefs);

      const nowIso = new Date().toISOString();
      return {
        ...formatSlot(slotRef.id, docPayload, classData, teacherData),
        createdAt: nowIso,
        updatedAt: nowIso,
      };
    });
  }

  async function updateTimetableSlot(slotId, data = {}, adminUid = '') {
    ensureDb();
    const cleanSlotId = cleanText(slotId);
    const cleanAdminUid = cleanText(adminUid);

    if (!cleanSlotId) {
      throw new ServiceError('Slot ID is required', 400);
    }
    if (!cleanAdminUid) {
      throw new ServiceError('Authenticated admin UID is required', 401);
    }

    return db.runTransaction(async (tx) => {
      const slotRef = db.collection('timetableSlots').doc(cleanSlotId);
      const existingSnap = await tx.get(slotRef);
      if (!existingSnap.exists) {
        throw new ServiceError('Timetable slot not found', 404);
      }

      const existing = existingSnap.data() || {};
      const mergedInput = {
        classId: data.classId !== undefined ? data.classId : existing.classId,
        teacherUid:
          data.teacherUid !== undefined ? data.teacherUid : existing.teacherUid,
        dayOfWeek:
          data.dayOfWeek !== undefined ? data.dayOfWeek : existing.dayOfWeek,
        startTime:
          data.startTime !== undefined ? data.startTime : existing.startTime,
        endTime: data.endTime !== undefined ? data.endTime : existing.endTime,
        subject: data.subject !== undefined ? data.subject : existing.subject,
      };

      const validated = validateSlotPayload(mergedInput);
      const lockDays = [validated.dayOfWeek];
      const existingCleanDay = cleanText(existing.dayOfWeek).toLowerCase();
      if (WEEKDAY_ORDER.has(existingCleanDay)) {
        lockDays.push(existingCleanDay);
      }
      const lockRefs = await acquireLocks(tx, lockDays);

      let classData = {};
      let teacherData = {};

      if (existing.isActive === true) {
        const verified = await verifyEligibilityAndConflictsTx(
          tx,
          validated,
          cleanSlotId
        );
        classData = verified.classData;
        teacherData = verified.teacherData;
      } else {
        const assignmentId = `${validated.teacherUid}_${validated.classId}`;
        const [classSnap, teacherSnap, assignSnap] = await Promise.all([
          tx.get(db.collection('classes').doc(validated.classId)),
          tx.get(db.collection('users').doc(validated.teacherUid)),
          tx.get(db.collection('teacherAssignments').doc(assignmentId)),
        ]);

        if (!classSnap.exists || classSnap.data()?.isActive !== true) {
          throw new ServiceError('Selected class must exist and be active', 400);
        }
        if (
          !teacherSnap.exists ||
          teacherSnap.data()?.role !== 'teacher' ||
          teacherSnap.data()?.isActive !== true
        ) {
          throw new ServiceError(
            'Selected teacher must exist and be active',
            400
          );
        }
        if (!assignSnap.exists || assignSnap.data()?.isActive !== true) {
          throw new ServiceError(
            'Selected teacher is not actively assigned to this class',
            400
          );
        }
        classData = classSnap.data() || {};
        teacherData = teacherSnap.data() || {};
      }

      const updateFields = {
        ...validated,
        updatedByUid: cleanAdminUid,
        updatedAt: FieldValue.serverTimestamp(),
      };

      tx.update(slotRef, updateFields);
      touchWeekdayLocksTx(tx, lockRefs);

      return {
        ...formatSlot(
          cleanSlotId,
          { ...existing, ...updateFields },
          classData,
          teacherData
        ),
        createdAt: toIsoTimestamp(existing.createdAt),
        updatedAt: new Date().toISOString(),
      };
    });
  }

  async function updateTimetableSlotStatus(slotId, isActive, adminUid = '') {
    ensureDb();
    const cleanSlotId = cleanText(slotId);
    const cleanAdminUid = cleanText(adminUid);

    if (!cleanSlotId) {
      throw new ServiceError('Slot ID is required', 400);
    }
    if (typeof isActive !== 'boolean') {
      throw new ServiceError('isActive must be a boolean', 400);
    }
    if (!cleanAdminUid) {
      throw new ServiceError('Authenticated admin UID is required', 401);
    }

    return db.runTransaction(async (tx) => {
      const slotRef = db.collection('timetableSlots').doc(cleanSlotId);
      const existingSnap = await tx.get(slotRef);
      if (!existingSnap.exists) {
        throw new ServiceError('Timetable slot not found', 404);
      }

      const existing = existingSnap.data() || {};
      let classData = {};
      let teacherData = {};
      let lockRefs = [];

      if (isActive === true) {
        const cleanDay = validateWeekday(existing.dayOfWeek);
        const parsedStart = parseTimeToMinutes(existing.startTime, 'startTime');
        const parsedEnd = parseTimeToMinutes(existing.endTime, 'endTime');

        if (parsedEnd <= parsedStart) {
          throw new ServiceError('endTime must be later than startTime', 400);
        }
        if (
          existing.startMinutes !== parsedStart ||
          existing.endMinutes !== parsedEnd
        ) {
          throw new ServiceError(
            'Stored timetable slot minute values do not match startTime and endTime',
            400
          );
        }

        lockRefs = await acquireLocks(tx, [cleanDay]);

        const verified = await verifyEligibilityAndConflictsTx(
          tx,
          {
            classId: existing.classId,
            teacherUid: existing.teacherUid,
            dayOfWeek: cleanDay,
            startMinutes: parsedStart,
            endMinutes: parsedEnd,
          },
          cleanSlotId
        );
        classData = verified.classData;
        teacherData = verified.teacherData;
      } else {
        const existingCleanDay = cleanText(existing.dayOfWeek).toLowerCase();
        if (WEEKDAY_ORDER.has(existingCleanDay)) {
          lockRefs = await acquireLocks(tx, [existingCleanDay]);
        }
      }

      const updateFields = {
        isActive,
        updatedByUid: cleanAdminUid,
        updatedAt: FieldValue.serverTimestamp(),
      };

      tx.update(slotRef, updateFields);
      touchWeekdayLocksTx(tx, lockRefs);

      return {
        ...formatSlot(
          cleanSlotId,
          { ...existing, ...updateFields },
          classData,
          teacherData
        ),
        createdAt: toIsoTimestamp(existing.createdAt),
        updatedAt: new Date().toISOString(),
      };
    });
  }

  return {
    listTimetableSlots,
    listTeacherTimetableSlots,
    createTimetableSlot,
    updateTimetableSlot,
    updateTimetableSlotStatus,
  };
}

const timetableService = createTimetableService({ db: adminDb });
export default timetableService;
