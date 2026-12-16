import { FieldValue } from 'firebase-admin/firestore';
import { adminDb } from '../config/firebaseAdmin.js';
import { ServiceError } from './teacherService.js';
import {
  ALLOWED_WEEKDAYS,
  acquireWeekdayLocksTx,
  intervalsOverlap,
  touchWeekdayLocksTx,
} from './timetableService.js';

const DATE_REGEX = /^\d{4}-\d{2}-\d{2}$/;
const UTC_DAY_TO_WEEKDAY = [
  'sunday',
  'monday',
  'tuesday',
  'wednesday',
  'thursday',
  'friday',
  'saturday',
];
const ALLOWED_ABSENCE_TYPES = new Set([
  'full_day',
  'half_day',
  'period_specific',
]);
const ALLOWED_ABSENCE_STATUSES = new Set(['active', 'cancelled']);
const ALLOWED_SUB_STATUSES = new Set(['confirmed', 'cancelled']);
const MAX_CASCADE_SUBSTITUTES = 450;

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

export function validateAbsenceDate(dateStr) {
  const clean = cleanText(dateStr);
  if (!DATE_REGEX.test(clean)) {
    throw new ServiceError('absenceDate must be in YYYY-MM-DD format', 400);
  }

  const [y, m, d] = clean.split('-').map(Number);
  const utcDate = new Date(Date.UTC(y, m - 1, d));
  if (
    utcDate.getUTCFullYear() !== y ||
    utcDate.getUTCMonth() !== m - 1 ||
    utcDate.getUTCDate() !== d
  ) {
    throw new ServiceError('absenceDate is not a valid calendar date', 400);
  }

  const weekday = UTC_DAY_TO_WEEKDAY[utcDate.getUTCDay()];
  if (!ALLOWED_WEEKDAYS.includes(weekday)) {
    throw new ServiceError('Sundays are not working school days', 400);
  }

  return { absenceDate: clean, dayOfWeek: weekday };
}

function doesAbsenceCoverSlot(absence, slot) {
  if (!absence || absence.status !== 'active') return false;
  if (absence.absenceType === 'full_day') return true;
  if (
    Array.isArray(absence.slotIds) &&
    absence.slotIds.includes(slot.id)
  ) {
    return true;
  }
  if (Array.isArray(absence.coveredRanges)) {
    return absence.coveredRanges.some((range) =>
      intervalsOverlap(
        slot.startMinutes,
        slot.endMinutes,
        range.startMinutes,
        range.endMinutes
      )
    );
  }
  return false;
}

export function createSubstituteService({ db } = {}) {
  function ensureDb() {
    if (!db) {
      throw new ServiceError('Firestore service is not configured', 503);
    }
  }

  async function buildClassMap(classIds = []) {
    const unique = [...new Set(classIds.filter(Boolean))];
    const docs = await Promise.all(
      unique.map((id) => db.collection('classes').doc(id).get())
    );
    const map = new Map();
    for (const doc of docs) {
      if (doc.exists) map.set(doc.id, doc.data() || {});
    }
    return map;
  }

  async function buildUserMap(uids = []) {
    const unique = [...new Set(uids.filter(Boolean))];
    const docs = await Promise.all(
      unique.map((uid) => db.collection('users').doc(uid).get())
    );
    const map = new Map();
    for (const doc of docs) {
      if (doc.exists) map.set(doc.id, doc.data() || {});
    }
    return map;
  }

  function formatAbsence(id, data, teacherData = {}) {
    return {
      id: data.id || id,
      teacherUid: data.teacherUid || '',
      teacherName: teacherData.displayName || '',
      teacherEmail: teacherData.email || '',
      absenceDate: data.absenceDate || '',
      dayOfWeek: data.dayOfWeek || '',
      absenceType: data.absenceType || '',
      slotIds: Array.isArray(data.slotIds) ? data.slotIds : [],
      coveredRanges: Array.isArray(data.coveredRanges) ? data.coveredRanges : [],
      reason: data.reason || '',
      status: data.status || 'active',
      createdByUid: data.createdByUid || '',
      updatedByUid: data.updatedByUid || '',
      cancelledByUid: data.cancelledByUid || null,
      cancelledAt: toIsoTimestamp(data.cancelledAt),
      createdAt: toIsoTimestamp(data.createdAt),
      updatedAt: toIsoTimestamp(data.updatedAt),
    };
  }

  function formatSubstitute(id, data, classData = {}, userMap = new Map()) {
    const orig = userMap.get(data.originalTeacherUid) || {};
    const sub = userMap.get(data.substituteTeacherUid) || {};
    return {
      id: data.id || id,
      absenceId: data.absenceId || '',
      absenceDate: data.absenceDate || '',
      dayOfWeek: data.dayOfWeek || '',
      slotId: data.slotId || '',
      classId: data.classId || '',
      className: classData.name || '',
      classSection: classData.section || '',
      academicYear: classData.academicYear || '',
      originalTeacherUid: data.originalTeacherUid || '',
      originalTeacherName: orig.displayName || '',
      substituteTeacherUid: data.substituteTeacherUid || '',
      substituteTeacherName: sub.displayName || '',
      startTime: data.startTime || '',
      endTime: data.endTime || '',
      startMinutes: Number(data.startMinutes) || 0,
      endMinutes: Number(data.endMinutes) || 0,
      subject: data.subject || '',
      status: data.status || 'confirmed',
      confirmedByUid: data.confirmedByUid || '',
      updatedByUid: data.updatedByUid || '',
      cancelledByUid: data.cancelledByUid || null,
      cancelledAt: toIsoTimestamp(data.cancelledAt),
      createdAt: toIsoTimestamp(data.createdAt),
      updatedAt: toIsoTimestamp(data.updatedAt),
    };
  }

  async function createAbsence(data = {}, adminUid = '') {
    ensureDb();
    const cleanAdminUid = cleanText(adminUid);
    if (!cleanAdminUid) {
      throw new ServiceError('Authenticated admin UID is required', 401);
    }

    const cleanTeacherUid = cleanText(data.teacherUid);
    if (!cleanTeacherUid) {
      throw new ServiceError('teacherUid is required', 400);
    }

    const { absenceDate, dayOfWeek } = validateAbsenceDate(data.absenceDate);
    const cleanType = cleanText(data.absenceType).toLowerCase();
    if (!ALLOWED_ABSENCE_TYPES.has(cleanType)) {
      throw new ServiceError(
        'absenceType must be full_day, half_day, or period_specific',
        400
      );
    }

    const cleanReason = cleanText(data.reason);
    let requestedSlotIds = [];
    if (cleanType === 'half_day' || cleanType === 'period_specific') {
      if (!Array.isArray(data.slotIds) || data.slotIds.length === 0) {
        throw new ServiceError(
          `slotIds must be a non-empty array for ${cleanType} absence`,
          400
        );
      }
      requestedSlotIds = data.slotIds.map((id) => cleanText(id));
      if (requestedSlotIds.some((id) => !id)) {
        throw new ServiceError('slotIds cannot contain empty values', 400);
      }
      if (new Set(requestedSlotIds).size !== requestedSlotIds.length) {
        throw new ServiceError('slotIds cannot contain duplicate values', 400);
      }
    }

    return db.runTransaction(async (tx) => {
      const lockRefs = await acquireWeekdayLocksTx(db, tx, [dayOfWeek]);

      const teacherRef = db.collection('users').doc(cleanTeacherUid);
      const existingAbsencesQuery = db
        .collection('teacherAbsences')
        .where('teacherUid', '==', cleanTeacherUid)
        .where('absenceDate', '==', absenceDate)
        .where('status', '==', 'active');

      const reads = [tx.get(teacherRef), tx.get(existingAbsencesQuery)];

      if (cleanType === 'full_day') {
        const teacherSlotsQuery = db
          .collection('timetableSlots')
          .where('teacherUid', '==', cleanTeacherUid)
          .where('dayOfWeek', '==', dayOfWeek)
          .where('isActive', '==', true);
        reads.push(tx.get(teacherSlotsQuery));
      } else {
        for (const sId of requestedSlotIds) {
          reads.push(tx.get(db.collection('timetableSlots').doc(sId)));
        }
      }

      const [teacherSnap, existingAbsSnap, ...slotResults] =
        await Promise.all(reads);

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

      let affectedSlots = [];
      if (cleanType === 'full_day') {
        affectedSlots = slotResults[0].docs.map((doc) => ({
          id: doc.id,
          ...(doc.data() || {}),
        }));
      } else {
        for (const sSnap of slotResults) {
          if (!sSnap.exists) {
            throw new ServiceError(
              `Timetable slot "${sSnap.id}" not found`,
              404
            );
          }
          const sData = sSnap.data() || {};
          if (sData.isActive !== true) {
            throw new ServiceError(
              `Timetable slot "${sSnap.id}" is inactive`,
              400
            );
          }
          if (sData.teacherUid !== cleanTeacherUid) {
            throw new ServiceError(
              `Timetable slot "${sSnap.id}" does not belong to the selected teacher`,
              400
            );
          }
          if (sData.dayOfWeek !== dayOfWeek) {
            throw new ServiceError(
              `Timetable slot "${sSnap.id}" does not match ${dayOfWeek}`,
              400
            );
          }
          affectedSlots.push({ id: sSnap.id, ...sData });
        }
      }

      affectedSlots.sort(
        (a, b) => (Number(a.startMinutes) || 0) - (Number(b.startMinutes) || 0)
      );

      const finalSlotIds = affectedSlots.map((s) => s.id);
      const coveredRanges = affectedSlots.map((s) => ({
        slotId: s.id,
        startMinutes: Number(s.startMinutes) || 0,
        endMinutes: Number(s.endMinutes) || 0,
      }));

      for (const doc of existingAbsSnap.docs) {
        const existing = doc.data() || {};
        if (existing.absenceType === 'full_day' || cleanType === 'full_day') {
          throw new ServiceError(
            'This teacher already has an overlapping active absence on this date',
            409
          );
        }

        const existingSlotIds = Array.isArray(existing.slotIds)
          ? existing.slotIds
          : [];
        const sharesSlot = finalSlotIds.some((id) =>
          existingSlotIds.includes(id)
        );
        if (sharesSlot) {
          throw new ServiceError(
            'This teacher already has an active absence covering one or more selected periods',
            409
          );
        }

        const existingRanges = Array.isArray(existing.coveredRanges)
          ? existing.coveredRanges
          : [];
        const timeOverlap = coveredRanges.some((r1) =>
          existingRanges.some((r2) =>
            intervalsOverlap(
              r1.startMinutes,
              r1.endMinutes,
              r2.startMinutes,
              r2.endMinutes
            )
          )
        );
        if (timeOverlap) {
          throw new ServiceError(
            'This teacher already has an overlapping active absence on this date',
            409
          );
        }
      }

      const absenceRef = db.collection('teacherAbsences').doc();
      const docPayload = {
        id: absenceRef.id,
        teacherUid: cleanTeacherUid,
        absenceDate,
        dayOfWeek,
        absenceType: cleanType,
        slotIds: finalSlotIds,
        coveredRanges,
        reason: cleanReason,
        status: 'active',
        createdByUid: cleanAdminUid,
        updatedByUid: cleanAdminUid,
        cancelledByUid: null,
        cancelledAt: null,
        createdAt: FieldValue.serverTimestamp(),
        updatedAt: FieldValue.serverTimestamp(),
      };

      tx.set(absenceRef, docPayload);
      touchWeekdayLocksTx(tx, lockRefs);

      const nowIso = new Date().toISOString();
      return {
        ...formatAbsence(absenceRef.id, docPayload, teacherData),
        createdAt: nowIso,
        updatedAt: nowIso,
      };
    });
  }

  async function listAbsences({
    date = '',
    teacherUid = '',
    status = '',
  } = {}) {
    ensureDb();
    const cleanDate = date ? validateAbsenceDate(date).absenceDate : '';
    const cleanTeacherUid = cleanText(teacherUid);
    const cleanStatus = cleanText(status).toLowerCase();

    if (cleanStatus && !ALLOWED_ABSENCE_STATUSES.has(cleanStatus)) {
      throw new ServiceError('Invalid absence status filter', 400);
    }

    let query = db.collection('teacherAbsences');
    if (cleanDate) query = query.where('absenceDate', '==', cleanDate);
    if (cleanTeacherUid) query = query.where('teacherUid', '==', cleanTeacherUid);
    if (cleanStatus) query = query.where('status', '==', cleanStatus);

    const snap = await query.get();
    const userMap = await buildUserMap(
      snap.docs.map((d) => d.data()?.teacherUid)
    );

    return snap.docs
      .map((doc) => {
        const d = doc.data() || {};
        return formatAbsence(doc.id, d, userMap.get(d.teacherUid) || {});
      })
      .sort((a, b) => {
        const dateCmp = b.absenceDate.localeCompare(a.absenceDate);
        if (dateCmp !== 0) return dateCmp;
        return (b.createdAt || '').localeCompare(a.createdAt || '');
      });
  }

  async function getAbsenceById(absenceId) {
    ensureDb();
    const cleanId = cleanText(absenceId);
    if (!cleanId) {
      throw new ServiceError('Absence ID is required', 400);
    }

    const absSnap = await db.collection('teacherAbsences').doc(cleanId).get();
    if (!absSnap.exists) {
      throw new ServiceError('Absence record not found', 404);
    }

    const absData = absSnap.data() || {};
    const slotIds = Array.isArray(absData.slotIds) ? absData.slotIds : [];

    const [slotDocs, subsSnap] = await Promise.all([
      Promise.all(
        slotIds.map((sId) => db.collection('timetableSlots').doc(sId).get())
      ),
      db
        .collection('substituteAssignments')
        .where('absenceId', '==', cleanId)
        .get(),
    ]);

    const classIds = [
      ...slotDocs.map((d) => d.data()?.classId),
      ...subsSnap.docs.map((d) => d.data()?.classId),
    ];
    const userIds = [
      absData.teacherUid,
      ...subsSnap.docs.flatMap((d) => [
        d.data()?.originalTeacherUid,
        d.data()?.substituteTeacherUid,
      ]),
    ];

    const [classMap, userMap] = await Promise.all([
      buildClassMap(classIds),
      buildUserMap(userIds),
    ]);

    const affectedSlots = slotDocs
      .filter((d) => d.exists)
      .map((d) => {
        const sd = d.data() || {};
        const cInfo = classMap.get(sd.classId) || {};
        return {
          id: sd.id || d.id,
          classId: sd.classId || '',
          className: cInfo.name || '',
          classSection: cInfo.section || '',
          dayOfWeek: sd.dayOfWeek || '',
          startTime: sd.startTime || '',
          endTime: sd.endTime || '',
          startMinutes: Number(sd.startMinutes) || 0,
          endMinutes: Number(sd.endMinutes) || 0,
          subject: sd.subject || '',
          isActive: Boolean(sd.isActive),
        };
      })
      .sort((a, b) => a.startMinutes - b.startMinutes);

    const substitutes = subsSnap.docs
      .map((doc) => {
        const d = doc.data() || {};
        return formatSubstitute(
          doc.id,
          d,
          classMap.get(d.classId) || {},
          userMap
        );
      })
      .sort((a, b) => a.startMinutes - b.startMinutes);

    return {
      absence: formatAbsence(
        absSnap.id,
        absData,
        userMap.get(absData.teacherUid) || {}
      ),
      affectedSlots,
      substitutes,
    };
  }

  async function getSubstituteSuggestions(absenceId) {
    ensureDb();
    const cleanId = cleanText(absenceId);
    if (!cleanId) {
      throw new ServiceError('Absence ID is required', 400);
    }

    const absSnap = await db.collection('teacherAbsences').doc(cleanId).get();
    if (!absSnap.exists) {
      throw new ServiceError('Absence record not found', 404);
    }

    const absence = absSnap.data() || {};
    if (absence.status !== 'active') {
      throw new ServiceError(
        'Suggestions are only available for active absences',
        409
      );
    }

    const slotIds = Array.isArray(absence.slotIds) ? absence.slotIds : [];
    if (slotIds.length === 0) {
      return {
        absenceId: cleanId,
        absenceDate: absence.absenceDate,
        dayOfWeek: absence.dayOfWeek,
        slots: [],
        allPeriodsEligibleTeachers: [],
      };
    }

    const slotDocs = await Promise.all(
      slotIds.map((sId) => db.collection('timetableSlots').doc(sId).get())
    );
    const affectedSlots = slotDocs
      .filter((d) => d.exists && d.data()?.isActive === true)
      .map((d) => ({ id: d.id, ...(d.data() || {}) }))
      .sort(
        (a, b) => (Number(a.startMinutes) || 0) - (Number(b.startMinutes) || 0)
      );

    if (affectedSlots.length === 0) {
      return {
        absenceId: cleanId,
        absenceDate: absence.absenceDate,
        dayOfWeek: absence.dayOfWeek,
        slots: [],
        allPeriodsEligibleTeachers: [],
      };
    }

    const classIds = [...new Set(affectedSlots.map((s) => s.classId))];

    const [
      teachersSnap,
      daySlotsSnap,
      dayAbsencesSnap,
      daySubsSnap,
      classMap,
      ...assignSnaps
    ] = await Promise.all([
      db
        .collection('users')
        .where('role', '==', 'teacher')
        .where('isActive', '==', true)
        .get(),
      db
        .collection('timetableSlots')
        .where('dayOfWeek', '==', absence.dayOfWeek)
        .where('isActive', '==', true)
        .get(),
      db
        .collection('teacherAbsences')
        .where('absenceDate', '==', absence.absenceDate)
        .where('status', '==', 'active')
        .get(),
      db
        .collection('substituteAssignments')
        .where('absenceDate', '==', absence.absenceDate)
        .where('status', '==', 'confirmed')
        .get(),
      buildClassMap(classIds),
      ...classIds.map((cId) =>
        db
          .collection('teacherAssignments')
          .where('classId', '==', cId)
          .where('isActive', '==', true)
          .get()
      ),
    ]);

    const activeTeachers = teachersSnap.docs.map((doc) => ({
      uid: doc.id,
      displayName: doc.data()?.displayName || '',
      email: doc.data()?.email || '',
    }));

    // classId -> Set<teacherUid>
    const classAssignedSet = new Map();
    for (let i = 0; i < classIds.length; i += 1) {
      const cId = classIds[i];
      const uids = new Set(
        assignSnaps[i].docs.map((d) => d.data()?.teacherUid).filter(Boolean)
      );
      classAssignedSet.set(cId, uids);
    }

    const daySlotsByTeacher = new Map();
    for (const doc of daySlotsSnap.docs) {
      const s = doc.data() || {};
      if (!daySlotsByTeacher.has(s.teacherUid)) {
        daySlotsByTeacher.set(s.teacherUid, []);
      }
      daySlotsByTeacher.get(s.teacherUid).push({ id: doc.id, ...s });
    }

    const absencesByTeacher = new Map();
    for (const doc of dayAbsencesSnap.docs) {
      const a = doc.data() || {};
      if (!absencesByTeacher.has(a.teacherUid)) {
        absencesByTeacher.set(a.teacherUid, []);
      }
      absencesByTeacher.get(a.teacherUid).push(a);
    }

    const subsByTeacher = new Map();
    const confirmedBySlotId = new Map();
    for (const doc of daySubsSnap.docs) {
      const sub = doc.data() || {};
      confirmedBySlotId.set(sub.slotId, { id: doc.id, ...sub });
      if (!subsByTeacher.has(sub.substituteTeacherUid)) {
        subsByTeacher.set(sub.substituteTeacherUid, []);
      }
      subsByTeacher.get(sub.substituteTeacherUid).push(sub);
    }

    function isCandidateEligibleForSlot(candidateUid, slot) {
      if (candidateUid === absence.teacherUid) return false;
      const assigned = classAssignedSet.get(slot.classId);
      if (!assigned || !assigned.has(candidateUid)) return false;

      const candAbsences = absencesByTeacher.get(candidateUid) || [];
      if (candAbsences.some((a) => doesAbsenceCoverSlot(a, slot))) {
        return false;
      }

      const candSlots = daySlotsByTeacher.get(candidateUid) || [];
      if (
        candSlots.some((cs) =>
          intervalsOverlap(
            slot.startMinutes,
            slot.endMinutes,
            cs.startMinutes,
            cs.endMinutes
          )
        )
      ) {
        return false;
      }

      const candSubs = subsByTeacher.get(candidateUid) || [];
      if (
        candSubs.some((sub) =>
          intervalsOverlap(
            slot.startMinutes,
            slot.endMinutes,
            sub.startMinutes,
            sub.endMinutes
          )
        )
      ) {
        return false;
      }

      return true;
    }

    const slotResults = affectedSlots.map((slot) => {
      const cInfo = classMap.get(slot.classId) || {};
      const existingConfirmed = confirmedBySlotId.get(slot.id) || null;
      const eligibleCandidates = activeTeachers
        .filter((t) => isCandidateEligibleForSlot(t.uid, slot))
        .sort((a, b) => a.displayName.localeCompare(b.displayName));

      return {
        slotId: slot.id,
        classId: slot.classId,
        className: cInfo.name || '',
        classSection: cInfo.section || '',
        startTime: slot.startTime,
        endTime: slot.endTime,
        subject: slot.subject,
        alreadyCovered: Boolean(existingConfirmed),
        eligibleCandidates,
      };
    });

    // Multi-period intersection: eligible for EVERY requested slot
    const allPeriodsEligibleTeachers = activeTeachers
      .filter((t) =>
        affectedSlots.every((slot) => isCandidateEligibleForSlot(t.uid, slot))
      )
      .sort((a, b) => a.displayName.localeCompare(b.displayName));

    return {
      absenceId: cleanId,
      absenceDate: absence.absenceDate,
      dayOfWeek: absence.dayOfWeek,
      slots: slotResults,
      allPeriodsEligibleTeachers,
    };
  }

  async function confirmSubstitute(
    { absenceId, slotId, substituteTeacherUid } = {},
    adminUid = ''
  ) {
    ensureDb();
    const cleanAdminUid = cleanText(adminUid);
    const cleanAbsenceId = cleanText(absenceId);
    const cleanSlotId = cleanText(slotId);
    const cleanSubUid = cleanText(substituteTeacherUid);

    if (!cleanAdminUid) {
      throw new ServiceError('Authenticated admin UID is required', 401);
    }
    if (!cleanAbsenceId || !cleanSlotId || !cleanSubUid) {
      throw new ServiceError(
        'absenceId, slotId, and substituteTeacherUid are required',
        400
      );
    }

    return db.runTransaction(async (tx) => {
      // Read absence first to determine weekday lock
      const absenceRef = db.collection('teacherAbsences').doc(cleanAbsenceId);
      const absenceSnap = await tx.get(absenceRef);
      if (!absenceSnap.exists) {
        throw new ServiceError('Absence record not found', 404);
      }

      const absence = absenceSnap.data() || {};
      if (absence.status !== 'active') {
        throw new ServiceError(
          'Cannot confirm substitute for a cancelled absence',
          409
        );
      }

      const lockRefs = await acquireWeekdayLocksTx(db, tx, [absence.dayOfWeek]);

      const absenceSlotIds = Array.isArray(absence.slotIds)
        ? absence.slotIds
        : [];
      if (!absenceSlotIds.includes(cleanSlotId)) {
        throw new ServiceError(
          'Requested timetable slot is not covered by this absence',
          400
        );
      }

      if (cleanSubUid === absence.teacherUid) {
        throw new ServiceError(
          'The absent teacher cannot be assigned as their own substitute',
          400
        );
      }

      // Read slot, substitute user, and conflict queries before any writes
      const slotRef = db.collection('timetableSlots').doc(cleanSlotId);
      const subUserRef = db.collection('users').doc(cleanSubUid);
      const daySubsQuery = db
        .collection('substituteAssignments')
        .where('absenceDate', '==', absence.absenceDate)
        .where('status', '==', 'confirmed');
      const subAbsencesQuery = db
        .collection('teacherAbsences')
        .where('teacherUid', '==', cleanSubUid)
        .where('absenceDate', '==', absence.absenceDate)
        .where('status', '==', 'active');
      const subDaySlotsQuery = db
        .collection('timetableSlots')
        .where('teacherUid', '==', cleanSubUid)
        .where('dayOfWeek', '==', absence.dayOfWeek)
        .where('isActive', '==', true);

      const [
        slotSnap,
        subUserSnap,
        daySubsSnap,
        subAbsencesSnap,
        subDaySlotsSnap,
      ] = await Promise.all([
        tx.get(slotRef),
        tx.get(subUserRef),
        tx.get(daySubsQuery),
        tx.get(subAbsencesQuery),
        tx.get(subDaySlotsQuery),
      ]);

      if (!slotSnap.exists) {
        throw new ServiceError('Timetable slot not found', 404);
      }
      const slot = slotSnap.data() || {};
      if (slot.isActive !== true) {
        throw new ServiceError('Timetable slot is inactive', 409);
      }
      if (
        slot.teacherUid !== absence.teacherUid ||
        slot.dayOfWeek !== absence.dayOfWeek
      ) {
        throw new ServiceError(
          'Timetable slot ownership or weekday no longer matches the absence record',
          409
        );
      }

      const recordedRange = (absence.coveredRanges || []).find(
        (r) => r.slotId === cleanSlotId
      );
      if (
        !recordedRange ||
        recordedRange.startMinutes !== slot.startMinutes ||
        recordedRange.endMinutes !== slot.endMinutes
      ) {
        throw new ServiceError(
          'Timetable slot timing has changed since the absence was recorded',
          409
        );
      }

      if (!subUserSnap.exists) {
        throw new ServiceError('Substitute teacher not found', 404);
      }
      const subUserData = subUserSnap.data() || {};
      if (subUserData.role !== 'teacher') {
        throw new ServiceError('Selected substitute is not a teacher', 400);
      }
      if (subUserData.isActive !== true) {
        throw new ServiceError('Selected substitute teacher is inactive', 400);
      }

      // Read class, original teacher, and active teacher assignment before writes
      const assignId = `${cleanSubUid}_${slot.classId}`;
      const [assignSnap, classSnap, origUserSnap] = await Promise.all([
        tx.get(db.collection('teacherAssignments').doc(assignId)),
        tx.get(db.collection('classes').doc(slot.classId)),
        tx.get(db.collection('users').doc(absence.teacherUid)),
      ]);

      if (!assignSnap.exists || assignSnap.data()?.isActive !== true) {
        throw new ServiceError(
          'Selected substitute teacher is not actively assigned to this class',
          400
        );
      }

      // Check existing confirmed substitute for same slot + date AND candidate overlap
      for (const doc of daySubsSnap.docs) {
        const existingSub = doc.data() || {};
        if (existingSub.slotId === cleanSlotId) {
          throw new ServiceError(
            'A substitute is already confirmed for this period and date',
            409
          );
        }
        if (
          existingSub.substituteTeacherUid === cleanSubUid &&
          intervalsOverlap(
            slot.startMinutes,
            slot.endMinutes,
            existingSub.startMinutes,
            existingSub.endMinutes
          )
        ) {
          throw new ServiceError(
            'Selected substitute is already covering an overlapping period on this date',
            409
          );
        }
      }

      // Check candidate absences
      for (const doc of subAbsencesSnap.docs) {
        if (doesAbsenceCoverSlot(doc.data() || {}, { id: cleanSlotId, ...slot })) {
          throw new ServiceError(
            'Selected substitute teacher has an active absence during this period',
            409
          );
        }
      }

      // Check candidate permanent timetable conflicts
      for (const doc of subDaySlotsSnap.docs) {
        const cs = doc.data() || {};
        if (
          intervalsOverlap(
            slot.startMinutes,
            slot.endMinutes,
            cs.startMinutes,
            cs.endMinutes
          )
        ) {
          throw new ServiceError(
            'Selected substitute teacher has an overlapping scheduled class period',
            409
          );
        }
      }

      const subRef = db.collection('substituteAssignments').doc();
      const docPayload = {
        id: subRef.id,
        absenceId: cleanAbsenceId,
        absenceDate: absence.absenceDate,
        dayOfWeek: absence.dayOfWeek,
        slotId: cleanSlotId,
        classId: slot.classId,
        originalTeacherUid: absence.teacherUid,
        substituteTeacherUid: cleanSubUid,
        startTime: slot.startTime,
        endTime: slot.endTime,
        startMinutes: Number(slot.startMinutes) || 0,
        endMinutes: Number(slot.endMinutes) || 0,
        subject: slot.subject || '',
        status: 'confirmed',
        confirmedByUid: cleanAdminUid,
        updatedByUid: cleanAdminUid,
        cancelledByUid: null,
        cancelledAt: null,
        createdAt: FieldValue.serverTimestamp(),
        updatedAt: FieldValue.serverTimestamp(),
      };

      tx.set(subRef, docPayload);
      touchWeekdayLocksTx(tx, lockRefs);

      const userMap = new Map([
        [cleanSubUid, subUserData],
        [absence.teacherUid, origUserSnap.exists ? origUserSnap.data() || {} : {}],
      ]);
      const classData = classSnap.exists ? classSnap.data() || {} : {};
      const nowIso = new Date().toISOString();

      return {
        ...formatSubstitute(subRef.id, docPayload, classData, userMap),
        createdAt: nowIso,
        updatedAt: nowIso,
      };
    });
  }

  async function cancelAbsence(absenceId, adminUid = '') {
    ensureDb();
    const cleanAbsenceId = cleanText(absenceId);
    const cleanAdminUid = cleanText(adminUid);

    if (!cleanAbsenceId) {
      throw new ServiceError('Absence ID is required', 400);
    }
    if (!cleanAdminUid) {
      throw new ServiceError('Authenticated admin UID is required', 401);
    }

    return db.runTransaction(async (tx) => {
      const absenceRef = db.collection('teacherAbsences').doc(cleanAbsenceId);
      const absenceSnap = await tx.get(absenceRef);
      if (!absenceSnap.exists) {
        throw new ServiceError('Absence record not found', 404);
      }

      const absence = absenceSnap.data() || {};
      if (absence.status === 'cancelled') {
        throw new ServiceError('Absence record is already cancelled', 409);
      }

      const lockRefs = await acquireWeekdayLocksTx(db, tx, [absence.dayOfWeek]);

      const linkedSubsQuery = db
        .collection('substituteAssignments')
        .where('absenceId', '==', cleanAbsenceId)
        .where('status', '==', 'confirmed')
        .limit(MAX_CASCADE_SUBSTITUTES + 1);

      const linkedSubsSnap = await tx.get(linkedSubsQuery);
      if (linkedSubsSnap.docs.length > MAX_CASCADE_SUBSTITUTES) {
        throw new ServiceError(
          `Cannot cancel absence with more than ${MAX_CASCADE_SUBSTITUTES} linked confirmed substitute assignments in one transaction`,
          400
        );
      }

      const cancelUpdate = {
        status: 'cancelled',
        cancelledByUid: cleanAdminUid,
        cancelledAt: FieldValue.serverTimestamp(),
        updatedByUid: cleanAdminUid,
        updatedAt: FieldValue.serverTimestamp(),
      };

      tx.update(absenceRef, cancelUpdate);
      for (const subDoc of linkedSubsSnap.docs) {
        tx.update(
          db.collection('substituteAssignments').doc(subDoc.id),
          cancelUpdate
        );
      }
      touchWeekdayLocksTx(tx, lockRefs);

      const nowIso = new Date().toISOString();
      return {
        absence: {
          ...formatAbsence(cleanAbsenceId, { ...absence, ...cancelUpdate }),
          cancelledAt: nowIso,
          updatedAt: nowIso,
        },
        cancelledSubstitutesCount: linkedSubsSnap.docs.length,
      };
    });
  }

  async function cancelSubstitute(subId, adminUid = '') {
    ensureDb();
    const cleanSubId = cleanText(subId);
    const cleanAdminUid = cleanText(adminUid);

    if (!cleanSubId) {
      throw new ServiceError('Substitute assignment ID is required', 400);
    }
    if (!cleanAdminUid) {
      throw new ServiceError('Authenticated admin UID is required', 401);
    }

    return db.runTransaction(async (tx) => {
      const subRef = db.collection('substituteAssignments').doc(cleanSubId);
      const subSnap = await tx.get(subRef);
      if (!subSnap.exists) {
        throw new ServiceError('Substitute assignment not found', 404);
      }

      const existing = subSnap.data() || {};
      if (existing.status === 'cancelled') {
        throw new ServiceError(
          'Substitute assignment is already cancelled',
          409
        );
      }

      const lockRefs = await acquireWeekdayLocksTx(db, tx, [existing.dayOfWeek]);

      const cancelUpdate = {
        status: 'cancelled',
        cancelledByUid: cleanAdminUid,
        cancelledAt: FieldValue.serverTimestamp(),
        updatedByUid: cleanAdminUid,
        updatedAt: FieldValue.serverTimestamp(),
      };

      tx.update(subRef, cancelUpdate);
      touchWeekdayLocksTx(tx, lockRefs);

      const nowIso = new Date().toISOString();
      return {
        ...formatSubstitute(cleanSubId, { ...existing, ...cancelUpdate }),
        cancelledAt: nowIso,
        updatedAt: nowIso,
      };
    });
  }

  async function listSubstitutes({
    date = '',
    absenceId = '',
    substituteTeacherUid = '',
    status = '',
  } = {}) {
    ensureDb();
    const cleanDate = date ? validateAbsenceDate(date).absenceDate : '';
    const cleanAbsenceId = cleanText(absenceId);
    const cleanSubUid = cleanText(substituteTeacherUid);
    const cleanStatus = cleanText(status).toLowerCase();

    if (cleanStatus && !ALLOWED_SUB_STATUSES.has(cleanStatus)) {
      throw new ServiceError('Invalid substitute status filter', 400);
    }

    let query = db.collection('substituteAssignments');
    if (cleanDate) query = query.where('absenceDate', '==', cleanDate);
    if (cleanAbsenceId) query = query.where('absenceId', '==', cleanAbsenceId);
    if (cleanSubUid) {
      query = query.where('substituteTeacherUid', '==', cleanSubUid);
    }
    if (cleanStatus) query = query.where('status', '==', cleanStatus);

    const snap = await query.get();
    const [classMap, userMap] = await Promise.all([
      buildClassMap(snap.docs.map((d) => d.data()?.classId)),
      buildUserMap(
        snap.docs.flatMap((d) => [
          d.data()?.originalTeacherUid,
          d.data()?.substituteTeacherUid,
        ])
      ),
    ]);

    return snap.docs
      .map((doc) => {
        const d = doc.data() || {};
        return formatSubstitute(
          doc.id,
          d,
          classMap.get(d.classId) || {},
          userMap
        );
      })
      .sort((a, b) => {
        const dateCmp = b.absenceDate.localeCompare(a.absenceDate);
        if (dateCmp !== 0) return dateCmp;
        return a.startMinutes - b.startMinutes;
      });
  }

  async function getTeacherSubstitutes(teacherUid, { date = '' } = {}) {
    ensureDb();
    const cleanTeacherUid = cleanText(teacherUid);
    if (!cleanTeacherUid) {
      throw new ServiceError('Authenticated teacher UID is required', 401);
    }

    const cleanDate = date ? validateAbsenceDate(date).absenceDate : '';

    const teacherSnap = await db.collection('users').doc(cleanTeacherUid).get();
    if (
      !teacherSnap.exists ||
      teacherSnap.data()?.role !== 'teacher' ||
      teacherSnap.data()?.isActive !== true
    ) {
      throw new ServiceError('Active teacher account required', 403);
    }

    let coveringQuery = db
      .collection('substituteAssignments')
      .where('substituteTeacherUid', '==', cleanTeacherUid)
      .where('status', '==', 'confirmed');
    let coveredQuery = db
      .collection('substituteAssignments')
      .where('originalTeacherUid', '==', cleanTeacherUid)
      .where('status', '==', 'confirmed');

    if (cleanDate) {
      coveringQuery = coveringQuery.where('absenceDate', '==', cleanDate);
      coveredQuery = coveredQuery.where('absenceDate', '==', cleanDate);
    }

    const [coveringSnap, coveredSnap] = await Promise.all([
      coveringQuery.get(),
      coveredQuery.get(),
    ]);

    const allDocs = [...coveringSnap.docs, ...coveredSnap.docs];
    const [classMap, userMap] = await Promise.all([
      buildClassMap(allDocs.map((d) => d.data()?.classId)),
      buildUserMap(
        allDocs.flatMap((d) => [
          d.data()?.originalTeacherUid,
          d.data()?.substituteTeacherUid,
        ])
      ),
    ]);

    const sortItems = (a, b) => {
      const dateCmp = a.absenceDate.localeCompare(b.absenceDate);
      if (dateCmp !== 0) return dateCmp;
      return a.startMinutes - b.startMinutes;
    };

    const coveringDuties = coveringSnap.docs
      .map((doc) => {
        const d = doc.data() || {};
        const cInfo = classMap.get(d.classId) || {};
        const orig = userMap.get(d.originalTeacherUid) || {};
        return {
          id: d.id || doc.id,
          classId: d.classId || '',
          className: cInfo.name || '',
          classSection: cInfo.section || '',
          subject: d.subject || '',
          absenceDate: d.absenceDate || '',
          dayOfWeek: d.dayOfWeek || '',
          startTime: d.startTime || '',
          endTime: d.endTime || '',
          startMinutes: Number(d.startMinutes) || 0,
          endMinutes: Number(d.endMinutes) || 0,
          originalTeacherName: orig.displayName || '',
        };
      })
      .sort(sortItems);

    const coveredClasses = coveredSnap.docs
      .map((doc) => {
        const d = doc.data() || {};
        const cInfo = classMap.get(d.classId) || {};
        const sub = userMap.get(d.substituteTeacherUid) || {};
        return {
          id: d.id || doc.id,
          classId: d.classId || '',
          className: cInfo.name || '',
          classSection: cInfo.section || '',
          subject: d.subject || '',
          absenceDate: d.absenceDate || '',
          dayOfWeek: d.dayOfWeek || '',
          startTime: d.startTime || '',
          endTime: d.endTime || '',
          startMinutes: Number(d.startMinutes) || 0,
          endMinutes: Number(d.endMinutes) || 0,
          substituteTeacherName: sub.displayName || '',
        };
      })
      .sort(sortItems);

    return {
      coveringDuties,
      coveredClasses,
    };
  }

  return {
    createAbsence,
    listAbsences,
    getAbsenceById,
    getSubstituteSuggestions,
    confirmSubstitute,
    cancelAbsence,
    cancelSubstitute,
    listSubstitutes,
    getTeacherSubstitutes,
  };
}

const substituteService = createSubstituteService({ db: adminDb });
export default substituteService;
