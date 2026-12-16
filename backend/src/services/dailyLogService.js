import { FieldValue } from 'firebase-admin/firestore';
import { adminDb } from '../config/firebaseAdmin.js';
import { ServiceError } from './teacherService.js';

const DATE_REGEX = /^\d{4}-\d{2}-\d{2}$/;
const ALLOWED_LOG_STATUSES = new Set(['draft', 'submitted', 'reviewed']);
const ALLOWED_ATTENDANCE_STATUSES = new Set(['present', 'absent']);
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

function validateLogDate(logDate) {
  const clean = typeof logDate === 'string' ? logDate.trim() : '';
  if (!DATE_REGEX.test(clean)) {
    throw new ServiceError('logDate must be in YYYY-MM-DD format', 400);
  }
  const parsed = new Date(`${clean}T00:00:00Z`);
  if (Number.isNaN(parsed.getTime()) || parsed.toISOString().slice(0, 10) !== clean) {
    throw new ServiceError('logDate is not a valid calendar date', 400);
  }
  return clean;
}

function validateLogContent({ topicsTaught, activities, homework, notes }) {
  const cleanTopics = typeof topicsTaught === 'string' ? topicsTaught.trim() : '';
  if (!cleanTopics) {
    throw new ServiceError('Topics taught is required', 400);
  }

  return {
    topicsTaught: cleanTopics,
    activities: typeof activities === 'string' ? activities.trim() : '',
    homework: typeof homework === 'string' ? homework.trim() : '',
    notes: typeof notes === 'string' ? notes.trim() : '',
  };
}

function parsePositiveInt(value, label) {
  const num = Number(value);
  if (!Number.isInteger(num) || num < 1) {
    throw new ServiceError(`${label} must be a positive whole number`, 400);
  }
  return num;
}

export function createDailyLogService({ db } = {}) {
  function ensureDb() {
    if (!db) {
      throw new ServiceError('Firestore service is not configured', 503);
    }
  }

  async function verifyTeacherClassAccess(tx, teacherUid, classId) {
    const teacherSnap = await tx.get(db.collection('users').doc(teacherUid));
    if (!teacherSnap.exists || teacherSnap.data()?.isActive !== true || teacherSnap.data()?.role !== 'teacher') {
      throw new ServiceError('Active teacher account required', 403);
    }

    const classSnap = await tx.get(db.collection('classes').doc(classId));
    if (!classSnap.exists) {
      throw new ServiceError('Selected class not found', 404);
    }
    const classData = classSnap.data() || {};
    if (classData.isActive !== true) {
      throw new ServiceError('Selected class is inactive', 400);
    }

    const assignmentId = `${teacherUid}_${classId}`;
    const assignSnap = await tx.get(db.collection('teacherAssignments').doc(assignmentId));
    if (!assignSnap.exists || assignSnap.data()?.isActive !== true) {
      throw new ServiceError('You are not actively assigned to this class', 403);
    }

    return classData;
  }

  function validateAttendanceAndObservations({
    activeStudentMap,
    attendance,
    observations,
  }) {
    if (!Array.isArray(attendance)) {
      throw new ServiceError('attendance must be an array', 400);
    }

    const seenAttIds = new Set();
    const cleanAttendance = [];
    for (const entry of attendance) {
      const studentId = typeof entry?.studentId === 'string' ? entry.studentId.trim() : '';
      const status = typeof entry?.status === 'string' ? entry.status.trim().toLowerCase() : '';

      if (!studentId || !activeStudentMap.has(studentId)) {
        throw new ServiceError(
          'Attendance contains a student who is not active in the selected class',
          400
        );
      }

      if (seenAttIds.has(studentId)) {
        throw new ServiceError('Duplicate student in attendance list', 400);
      }

      if (!ALLOWED_ATTENDANCE_STATUSES.has(status)) {
        throw new ServiceError('Attendance status must be "present" or "absent"', 400);
      }

      seenAttIds.add(studentId);
      cleanAttendance.push({ studentId, status });
    }

    if (activeStudentMap.size > 0 && cleanAttendance.length !== activeStudentMap.size) {
      throw new ServiceError(
        'Attendance must be recorded for every active student in the selected class',
        400
      );
    }

    const obsList = Array.isArray(observations) ? observations : [];
    const seenObsIds = new Set();
    const cleanObservations = [];

    for (const item of obsList) {
      const studentId = typeof item?.studentId === 'string' ? item.studentId.trim() : '';
      const observationText =
        typeof item?.observationText === 'string' ? item.observationText.trim() : '';

      if (!observationText) continue;

      if (!studentId || !activeStudentMap.has(studentId)) {
        throw new ServiceError(
          'Observation contains a student who is not active in the selected class',
          400
        );
      }

      if (seenObsIds.has(studentId)) {
        throw new ServiceError('Duplicate observation for the same student', 400);
      }

      seenObsIds.add(studentId);
      cleanObservations.push({ studentId, observationText });
    }

    return { cleanAttendance, cleanObservations };
  }

  function computeAttendanceSummary(attendanceList) {
    let presentCount = 0;
    let absentCount = 0;
    for (const item of attendanceList) {
      if (item.status === 'present') presentCount += 1;
      else if (item.status === 'absent') absentCount += 1;
    }
    return {
      totalStudents: attendanceList.length,
      presentCount,
      absentCount,
    };
  }

  async function buildClassMap(classIds) {
    const uniqueIds = [...new Set(classIds.filter(Boolean))];
    if (uniqueIds.length === 0) return new Map();

    const docs = await Promise.all(
      uniqueIds.map((id) => db.collection('classes').doc(id).get())
    );
    const map = new Map();
    for (const cDoc of docs) {
      if (cDoc.exists) {
        const cd = cDoc.data() || {};
        map.set(cDoc.id, {
          name: cd.name || '',
          section: cd.section || '',
          academicYear: cd.academicYear || '',
        });
      }
    }
    return map;
  }

  async function buildUserMap(userIds) {
    const uniqueIds = [...new Set(userIds.filter(Boolean))];
    if (uniqueIds.length === 0) return new Map();

    const docs = await Promise.all(
      uniqueIds.map((id) => db.collection('users').doc(id).get())
    );
    const map = new Map();
    for (const uDoc of docs) {
      if (uDoc.exists) {
        const ud = uDoc.data() || {};
        map.set(uDoc.id, {
          displayName: ud.displayName || '',
          email: ud.email || '',
        });
      }
    }
    return map;
  }

  async function queryPaginatedLogs({
    baseQuery,
    page = 1,
    pageSize = DEFAULT_PAGE_SIZE,
    includeTeacher = false,
  }) {
    const parsedPage = page === undefined || page === '' ? 1 : parsePositiveInt(page, 'page');
    const parsedPageSize =
      pageSize === undefined || pageSize === ''
        ? DEFAULT_PAGE_SIZE
        : parsePositiveInt(pageSize, 'pageSize');

    if (parsedPageSize > MAX_PAGE_SIZE) {
      throw new ServiceError(`pageSize cannot exceed ${MAX_PAGE_SIZE}`, 400);
    }

    const countSnap = await baseQuery.count().get();
    const totalItems = countSnap.data().count || 0;
    const totalPages = Math.max(1, Math.ceil(totalItems / parsedPageSize));
    const offset = (parsedPage - 1) * parsedPageSize;

    const pageSnap = await baseQuery
      .orderBy('logDate', 'desc')
      .orderBy('createdAt', 'desc')
      .offset(offset)
      .limit(parsedPageSize)
      .get();

    const classMap = await buildClassMap(
      pageSnap.docs.map((doc) => doc.data()?.classId)
    );
    const userMap = includeTeacher
      ? await buildUserMap(pageSnap.docs.map((doc) => doc.data()?.teacherUid))
      : new Map();

    const logs = pageSnap.docs.map((doc) => {
      const d = doc.data() || {};
      const cInfo = classMap.get(d.classId) || {};
      const tInfo = userMap.get(d.teacherUid) || {};
      const item = {
        id: d.id || doc.id,
        teacherUid: d.teacherUid || '',
        classId: d.classId || '',
        className: cInfo.name || '',
        classSection: cInfo.section || '',
        academicYear: cInfo.academicYear || '',
        logDate: d.logDate || '',
        topicsTaught: d.topicsTaught || '',
        activities: d.activities || '',
        homework: d.homework || '',
        notes: d.notes || '',
        status: d.status || 'draft',
        attendanceSummary: d.attendanceSummary || {
          totalStudents: 0,
          presentCount: 0,
          absentCount: 0,
        },
        reopenReason: d.reopenReason || '',
        reopenedAt: toIsoTimestamp(d.reopenedAt),
        reviewedAt: toIsoTimestamp(d.reviewedAt),
        createdAt: toIsoTimestamp(d.createdAt),
        updatedAt: toIsoTimestamp(d.updatedAt),
      };
      if (includeTeacher) {
        item.teacherName = tInfo.displayName || '';
        item.teacherEmail = tInfo.email || '';
      }
      return item;
    });

    return {
      logs,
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

  async function buildLogDetails(logSnap) {
    const cleanLogId = logSnap.id;
    const logData = logSnap.data() || {};

    const [classSnap, attSnap, obsSnap, userMap] = await Promise.all([
      db.collection('classes').doc(logData.classId).get(),
      db.collection('dailyAttendance').where('dailyLogId', '==', cleanLogId).get(),
      db.collection('studentObservations').where('logId', '==', cleanLogId).get(),
      buildUserMap([
        logData.teacherUid,
        logData.reviewedByUid,
        logData.reopenedByUid,
      ]),
    ]);

    const classData = classSnap.exists ? classSnap.data() || {} : {};
    const teacherInfo = userMap.get(logData.teacherUid) || {};
    const reviewerInfo = userMap.get(logData.reviewedByUid) || {};
    const reopenerInfo = userMap.get(logData.reopenedByUid) || {};

    const studentIds = [
      ...new Set([
        ...attSnap.docs.map((d) => d.data()?.studentId),
        ...obsSnap.docs.map((d) => d.data()?.studentId),
      ].filter(Boolean)),
    ];

    const studentDocs = await Promise.all(
      studentIds.map((id) => db.collection('students').doc(id).get())
    );
    const studentMap = new Map();
    for (const sDoc of studentDocs) {
      if (sDoc.exists) {
        const sd = sDoc.data() || {};
        studentMap.set(sDoc.id, {
          fullName: sd.fullName || '',
          admissionNumber: sd.admissionNumber || '',
          rollNumber: Number(sd.rollNumber) || 0,
        });
      }
    }

    const attendance = attSnap.docs
      .map((doc) => {
        const d = doc.data() || {};
        const s = studentMap.get(d.studentId) || {};
        return {
          id: d.id || doc.id,
          studentId: d.studentId || '',
          fullName: s.fullName || '',
          admissionNumber: s.admissionNumber || '',
          rollNumber: s.rollNumber || 0,
          status: d.status || 'present',
        };
      })
      .sort((a, b) => a.rollNumber - b.rollNumber);

    const observations = obsSnap.docs
      .map((doc) => {
        const d = doc.data() || {};
        const s = studentMap.get(d.studentId) || {};
        return {
          id: d.id || doc.id,
          studentId: d.studentId || '',
          fullName: s.fullName || '',
          rollNumber: s.rollNumber || 0,
          observationText: d.observationText || '',
        };
      })
      .sort((a, b) => a.rollNumber - b.rollNumber);

    return {
      id: logData.id || logSnap.id,
      teacherUid: logData.teacherUid,
      teacherName: teacherInfo.displayName || '',
      teacherEmail: teacherInfo.email || '',
      classId: logData.classId,
      className: classData.name || '',
      classSection: classData.section || '',
      academicYear: classData.academicYear || '',
      logDate: logData.logDate || '',
      topicsTaught: logData.topicsTaught || '',
      activities: logData.activities || '',
      homework: logData.homework || '',
      notes: logData.notes || '',
      status: logData.status || 'draft',
      attendanceSummary:
        logData.attendanceSummary || computeAttendanceSummary(attendance),
      attendance,
      observations,
      reviewedByUid: logData.reviewedByUid || null,
      reviewedByName: reviewerInfo.displayName || '',
      reviewedAt: toIsoTimestamp(logData.reviewedAt),
      reopenedByUid: logData.reopenedByUid || null,
      reopenedByName: reopenerInfo.displayName || '',
      reopenedAt: toIsoTimestamp(logData.reopenedAt),
      reopenReason: logData.reopenReason || '',
      createdAt: toIsoTimestamp(logData.createdAt),
      updatedAt: toIsoTimestamp(logData.updatedAt),
    };
  }

  async function listTeacherLogs({
    teacherUid,
    classId = '',
    logDate = '',
    status = '',
    page = 1,
    pageSize = DEFAULT_PAGE_SIZE,
  } = {}) {
    ensureDb();
    if (!teacherUid) {
      throw new ServiceError('Authenticated teacher UID is required', 401);
    }

    const cleanClassId = typeof classId === 'string' ? classId.trim() : '';
    const cleanStatus = typeof status === 'string' ? status.trim().toLowerCase() : '';
    const cleanDate = logDate ? validateLogDate(logDate) : '';

    if (cleanStatus && !ALLOWED_LOG_STATUSES.has(cleanStatus)) {
      throw new ServiceError('Invalid status filter', 400);
    }

    let query = db.collection('dailyLogs').where('teacherUid', '==', teacherUid);
    if (cleanClassId) query = query.where('classId', '==', cleanClassId);
    if (cleanDate) query = query.where('logDate', '==', cleanDate);
    if (cleanStatus) query = query.where('status', '==', cleanStatus);

    return queryPaginatedLogs({ baseQuery: query, page, pageSize });
  }

  async function listAdminLogs({
    teacherUid = '',
    classId = '',
    logDate = '',
    status = '',
    page = 1,
    pageSize = DEFAULT_PAGE_SIZE,
  } = {}) {
    ensureDb();

    const cleanTeacherUid = typeof teacherUid === 'string' ? teacherUid.trim() : '';
    const cleanClassId = typeof classId === 'string' ? classId.trim() : '';
    const cleanStatus = typeof status === 'string' ? status.trim().toLowerCase() : '';
    const cleanDate = logDate ? validateLogDate(logDate) : '';

    if (cleanStatus && !ALLOWED_LOG_STATUSES.has(cleanStatus)) {
      throw new ServiceError('Invalid status filter', 400);
    }

    let query = db.collection('dailyLogs');
    if (cleanTeacherUid) query = query.where('teacherUid', '==', cleanTeacherUid);
    if (cleanClassId) query = query.where('classId', '==', cleanClassId);
    if (cleanDate) query = query.where('logDate', '==', cleanDate);
    if (cleanStatus) query = query.where('status', '==', cleanStatus);

    return queryPaginatedLogs({
      baseQuery: query,
      page,
      pageSize,
      includeTeacher: true,
    });
  }

  async function getTeacherLogById({ teacherUid, logId }) {
    ensureDb();
    const cleanLogId = typeof logId === 'string' ? logId.trim() : '';
    if (!cleanLogId) {
      throw new ServiceError('Log ID is required', 400);
    }

    const logSnap = await db.collection('dailyLogs').doc(cleanLogId).get();
    if (!logSnap.exists) {
      throw new ServiceError('Daily log not found', 404);
    }

    const logData = logSnap.data() || {};
    if (logData.teacherUid !== teacherUid) {
      throw new ServiceError('You are not authorized to access this daily log', 403);
    }

    return buildLogDetails(logSnap);
  }

  async function getAdminLogById({ logId }) {
    ensureDb();
    const cleanLogId = typeof logId === 'string' ? logId.trim() : '';
    if (!cleanLogId) {
      throw new ServiceError('Log ID is required', 400);
    }

    const logSnap = await db.collection('dailyLogs').doc(cleanLogId).get();
    if (!logSnap.exists) {
      throw new ServiceError('Daily log not found', 404);
    }

    return buildLogDetails(logSnap);
  }

  async function createDailyLog({
    teacherUid,
    classId,
    logDate,
    topicsTaught,
    activities,
    homework,
    notes,
    status = 'draft',
    attendance = [],
    observations = [],
  }) {
    ensureDb();
    if (!teacherUid) {
      throw new ServiceError('Authenticated teacher UID is required', 401);
    }

    const cleanClassId = typeof classId === 'string' ? classId.trim() : '';
    if (!cleanClassId) {
      throw new ServiceError('Class selection is required', 400);
    }

    const cleanDate = validateLogDate(logDate);
    const content = validateLogContent({
      topicsTaught,
      activities,
      homework,
      notes,
    });

    const cleanStatus = typeof status === 'string' ? status.trim().toLowerCase() : 'draft';
    if (cleanStatus !== 'draft' && cleanStatus !== 'submitted') {
      throw new ServiceError('Initial log status must be "draft" or "submitted"', 400);
    }

    const logId = `${teacherUid}_${cleanClassId}_${cleanDate}`;

    const created = await db.runTransaction(async (tx) => {
      // 1. All reads first
      const classData = await verifyTeacherClassAccess(tx, teacherUid, cleanClassId);

      const logRef = db.collection('dailyLogs').doc(logId);
      const existingLogSnap = await tx.get(logRef);
      if (existingLogSnap.exists) {
        throw new ServiceError(
          'A daily log already exists for this class and date',
          409
        );
      }

      const studentsSnap = await tx.get(
        db.collection('students').where('classId', '==', cleanClassId)
      );
      const activeStudentMap = new Map();
      for (const sDoc of studentsSnap.docs) {
        const sd = sDoc.data() || {};
        if (sd.isActive === true) {
          activeStudentMap.set(sDoc.id, sd);
        }
      }

      const { cleanAttendance, cleanObservations } =
        validateAttendanceAndObservations({
          activeStudentMap,
          attendance,
          observations,
        });

      const attendanceRefs = cleanAttendance.map((item) => ({
        item,
        ref: db
          .collection('dailyAttendance')
          .doc(`${logId}_${item.studentId}`),
      }));

      const existingAttSnaps = await Promise.all(
        attendanceRefs.map(({ ref }) => tx.get(ref))
      );
      for (const attSnap of existingAttSnaps) {
        if (attSnap.exists) {
          throw new ServiceError(
            'Attendance has already been recorded for a student in this class and date',
            409
          );
        }
      }

      // Safety check against Firestore 500-op transaction limit
      const totalWrites = 1 + cleanAttendance.length + cleanObservations.length;
      if (totalWrites > 490) {
        throw new ServiceError(
          'Too many records in a single log transaction',
          400
        );
      }

      const attendanceSummary = computeAttendanceSummary(cleanAttendance);

      // 2. All writes
      tx.set(logRef, {
        id: logId,
        teacherUid,
        classId: cleanClassId,
        logDate: cleanDate,
        ...content,
        status: cleanStatus,
        attendanceSummary,
        reviewedByUid: null,
        reviewedAt: null,
        createdByUid: teacherUid,
        updatedByUid: teacherUid,
        createdAt: FieldValue.serverTimestamp(),
        updatedAt: FieldValue.serverTimestamp(),
      });

      for (const { item, ref } of attendanceRefs) {
        tx.set(ref, {
          id: ref.id,
          dailyLogId: logId,
          studentId: item.studentId,
          classId: cleanClassId,
          teacherUid,
          attendanceDate: cleanDate,
          status: item.status,
          createdAt: FieldValue.serverTimestamp(),
          updatedAt: FieldValue.serverTimestamp(),
        });
      }

      for (const obs of cleanObservations) {
        const obsId = `${logId}_${obs.studentId}`;
        const obsRef = db.collection('studentObservations').doc(obsId);
        tx.set(obsRef, {
          id: obsId,
          logId,
          studentId: obs.studentId,
          classId: cleanClassId,
          teacherUid,
          logDate: cleanDate,
          observationText: obs.observationText,
          createdByUid: teacherUid,
          updatedByUid: teacherUid,
          createdAt: FieldValue.serverTimestamp(),
          updatedAt: FieldValue.serverTimestamp(),
        });
      }

      return {
        id: logId,
        teacherUid,
        classId: cleanClassId,
        className: classData.name || '',
        classSection: classData.section || '',
        academicYear: classData.academicYear || '',
        logDate: cleanDate,
        ...content,
        status: cleanStatus,
        attendanceSummary,
        createdAt: new Date().toISOString(),
        updatedAt: new Date().toISOString(),
      };
    });

    return created;
  }

  async function updateDailyLog({
    teacherUid,
    logId,
    topicsTaught,
    activities,
    homework,
    notes,
    status,
    attendance = [],
    observations = [],
  }) {
    ensureDb();
    const cleanLogId = typeof logId === 'string' ? logId.trim() : '';
    if (!cleanLogId) {
      throw new ServiceError('Log ID is required', 400);
    }

    const content = validateLogContent({
      topicsTaught,
      activities,
      homework,
      notes,
    });

    const nextStatus =
      status === undefined
        ? 'draft'
        : typeof status === 'string'
          ? status.trim().toLowerCase()
          : '';
    if (nextStatus !== 'draft' && nextStatus !== 'submitted') {
      throw new ServiceError('Teachers can only save as "draft" or "submitted"', 400);
    }

    const updated = await db.runTransaction(async (tx) => {
      // 1. All reads first
      const logRef = db.collection('dailyLogs').doc(cleanLogId);
      const logSnap = await tx.get(logRef);
      if (!logSnap.exists) {
        throw new ServiceError('Daily log not found', 404);
      }

      const existingLog = logSnap.data() || {};
      if (existingLog.teacherUid !== teacherUid) {
        throw new ServiceError('You are not authorized to edit this daily log', 403);
      }

      if (existingLog.status !== 'draft') {
        throw new ServiceError(
          'Submitted or reviewed daily logs cannot be edited',
          403
        );
      }

      const classData = await verifyTeacherClassAccess(
        tx,
        teacherUid,
        existingLog.classId
      );

      const studentsSnap = await tx.get(
        db.collection('students').where('classId', '==', existingLog.classId)
      );
      const activeStudentMap = new Map();
      for (const sDoc of studentsSnap.docs) {
        const sd = sDoc.data() || {};
        if (sd.isActive === true) {
          activeStudentMap.set(sDoc.id, sd);
        }
      }

      const { cleanAttendance, cleanObservations } =
        validateAttendanceAndObservations({
          activeStudentMap,
          attendance,
          observations,
        });

      const existingAttSnap = await tx.get(
        db.collection('dailyAttendance').where('dailyLogId', '==', cleanLogId)
      );
      const existingObsSnap = await tx.get(
        db.collection('studentObservations').where('logId', '==', cleanLogId)
      );

      const targetAttRefs = cleanAttendance.map((item) => ({
        item,
        attId: `${cleanLogId}_${item.studentId}`,
        ref: db.collection('dailyAttendance').doc(`${cleanLogId}_${item.studentId}`),
      }));
      const targetAttSnaps = await Promise.all(
        targetAttRefs.map(({ ref }) => tx.get(ref))
      );

      for (const attSnap of targetAttSnaps) {
        if (attSnap.exists) {
          const attData = attSnap.data() || {};
          if (attData.dailyLogId !== cleanLogId || attData.teacherUid !== teacherUid) {
            throw new ServiceError(
              'Cannot overwrite attendance belonging to another daily log or teacher',
              403
            );
          }
        }
      }

      for (const doc of existingAttSnap.docs) {
        const attData = doc.data() || {};
        if (attData.teacherUid && attData.teacherUid !== teacherUid) {
          throw new ServiceError(
            'Cannot modify attendance belonging to another teacher',
            403
          );
        }
      }

      const attendanceSummary = computeAttendanceSummary(cleanAttendance);

      // 2. All writes
      tx.update(logRef, {
        ...content,
        status: nextStatus,
        attendanceSummary,
        updatedByUid: teacherUid,
        updatedAt: FieldValue.serverTimestamp(),
      });

      const nextAttIds = new Set();
      for (let i = 0; i < targetAttRefs.length; i += 1) {
        const { item, attId, ref } = targetAttRefs[i];
        const targetSnap = targetAttSnaps[i];
        nextAttIds.add(attId);
        const attPayload = {
          id: attId,
          dailyLogId: cleanLogId,
          studentId: item.studentId,
          classId: existingLog.classId,
          teacherUid,
          attendanceDate: existingLog.logDate,
          status: item.status,
          updatedAt: FieldValue.serverTimestamp(),
        };
        if (!targetSnap.exists) {
          attPayload.createdAt = FieldValue.serverTimestamp();
        }
        tx.set(ref, attPayload, { merge: true });
      }

      for (const doc of existingAttSnap.docs) {
        if (!nextAttIds.has(doc.id)) {
          tx.delete(doc.ref);
        }
      }

      const nextObsIds = new Set();
      for (const obs of cleanObservations) {
        const obsId = `${cleanLogId}_${obs.studentId}`;
        nextObsIds.add(obsId);
        const obsRef = db.collection('studentObservations').doc(obsId);
        const alreadyExists = existingObsSnap.docs.some((d) => d.id === obsId);
        const obsPayload = {
          id: obsId,
          logId: cleanLogId,
          studentId: obs.studentId,
          classId: existingLog.classId,
          teacherUid,
          logDate: existingLog.logDate,
          observationText: obs.observationText,
          updatedByUid: teacherUid,
          updatedAt: FieldValue.serverTimestamp(),
        };
        if (!alreadyExists) {
          obsPayload.createdByUid = teacherUid;
          obsPayload.createdAt = FieldValue.serverTimestamp();
        }
        tx.set(obsRef, obsPayload, { merge: true });
      }

      for (const doc of existingObsSnap.docs) {
        if (!nextObsIds.has(doc.id)) {
          tx.delete(doc.ref);
        }
      }

      return {
        id: cleanLogId,
        teacherUid,
        classId: existingLog.classId,
        className: classData.name || '',
        classSection: classData.section || '',
        academicYear: classData.academicYear || '',
        logDate: existingLog.logDate,
        ...content,
        status: nextStatus,
        attendanceSummary,
        createdAt: toIsoTimestamp(existingLog.createdAt),
        updatedAt: new Date().toISOString(),
      };
    });

    return updated;
  }

  async function submitDailyLog({ teacherUid, logId }) {
    ensureDb();
    const cleanLogId = typeof logId === 'string' ? logId.trim() : '';
    if (!cleanLogId) {
      throw new ServiceError('Log ID is required', 400);
    }

    const submitted = await db.runTransaction(async (tx) => {
      const logRef = db.collection('dailyLogs').doc(cleanLogId);
      const logSnap = await tx.get(logRef);
      if (!logSnap.exists) {
        throw new ServiceError('Daily log not found', 404);
      }

      const existing = logSnap.data() || {};
      if (existing.teacherUid !== teacherUid) {
        throw new ServiceError('You are not authorized to submit this daily log', 403);
      }

      if (existing.status !== 'draft') {
        throw new ServiceError(
          'Only draft daily logs can be submitted',
          409
        );
      }

      if (!String(existing.topicsTaught || '').trim()) {
        throw new ServiceError(
          'Topics taught is required before submitting',
          400
        );
      }

      await verifyTeacherClassAccess(tx, teacherUid, existing.classId);

      tx.update(logRef, {
        status: 'submitted',
        updatedByUid: teacherUid,
        updatedAt: FieldValue.serverTimestamp(),
      });

      return {
        id: cleanLogId,
        status: 'submitted',
        updatedAt: new Date().toISOString(),
      };
    });

    return submitted;
  }

  async function reviewDailyLog({ adminUid, logId }) {
    ensureDb();
    if (!adminUid) {
      throw new ServiceError('Authenticated admin UID is required', 401);
    }

    const cleanLogId = typeof logId === 'string' ? logId.trim() : '';
    if (!cleanLogId) {
      throw new ServiceError('Log ID is required', 400);
    }

    const reviewed = await db.runTransaction(async (tx) => {
      const logRef = db.collection('dailyLogs').doc(cleanLogId);
      const logSnap = await tx.get(logRef);
      if (!logSnap.exists) {
        throw new ServiceError('Daily log not found', 404);
      }

      const existing = logSnap.data() || {};
      if (existing.status === 'draft') {
        throw new ServiceError(
          'Draft daily logs must be submitted before they can be reviewed',
          409
        );
      }
      if (existing.status === 'reviewed') {
        throw new ServiceError('Daily log has already been reviewed', 409);
      }
      if (existing.status !== 'submitted') {
        throw new ServiceError('Only submitted daily logs can be reviewed', 409);
      }

      tx.update(logRef, {
        status: 'reviewed',
        reviewedByUid: adminUid,
        reviewedAt: FieldValue.serverTimestamp(),
        updatedByUid: adminUid,
        updatedAt: FieldValue.serverTimestamp(),
      });

      return {
        id: cleanLogId,
        status: 'reviewed',
        reviewedByUid: adminUid,
        reviewedAt: new Date().toISOString(),
      };
    });

    return reviewed;
  }

  async function reopenDailyLog({ adminUid, logId, reason = '' }) {
    ensureDb();
    if (!adminUid) {
      throw new ServiceError('Authenticated admin UID is required', 401);
    }

    const cleanLogId = typeof logId === 'string' ? logId.trim() : '';
    if (!cleanLogId) {
      throw new ServiceError('Log ID is required', 400);
    }

    const cleanReason = typeof reason === 'string' ? reason.trim() : '';
    if (cleanReason.length > 500) {
      throw new ServiceError('Reopen reason must be 500 characters or fewer', 400);
    }

    const reopened = await db.runTransaction(async (tx) => {
      const logRef = db.collection('dailyLogs').doc(cleanLogId);
      const logSnap = await tx.get(logRef);
      if (!logSnap.exists) {
        throw new ServiceError('Daily log not found', 404);
      }

      const existing = logSnap.data() || {};
      if (existing.status === 'draft') {
        throw new ServiceError('Draft daily logs do not need to be reopened', 409);
      }
      if (existing.status !== 'submitted' && existing.status !== 'reviewed') {
        throw new ServiceError(
          'Only submitted or reviewed daily logs can be reopened',
          409
        );
      }

      tx.update(logRef, {
        status: 'draft',
        reopenedByUid: adminUid,
        reopenedAt: FieldValue.serverTimestamp(),
        reopenReason: cleanReason,
        updatedByUid: adminUid,
        updatedAt: FieldValue.serverTimestamp(),
      });

      return {
        id: cleanLogId,
        status: 'draft',
        reopenedByUid: adminUid,
        reopenedAt: new Date().toISOString(),
        reopenReason: cleanReason,
        reviewedByUid: existing.reviewedByUid || null,
        reviewedAt: toIsoTimestamp(existing.reviewedAt),
      };
    });

    return reopened;
  }

  return {
    listTeacherLogs,
    getTeacherLogById,
    createDailyLog,
    updateDailyLog,
    submitDailyLog,
    listAdminLogs,
    getAdminLogById,
    reviewDailyLog,
    reopenDailyLog,
  };
}

const dailyLogService = createDailyLogService({ db: adminDb });
export default dailyLogService;
