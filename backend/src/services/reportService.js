import { adminDb } from '../config/firebaseAdmin.js';
import { ServiceError } from './teacherService.js';

const MONTH_REGEX = /^\d{4}-(0[1-9]|1[0-2])$/;
const FINALIZED_LOG_STATUSES = new Set(['submitted', 'reviewed']);

function cleanText(value) {
  return typeof value === 'string' ? value.trim() : '';
}

export function getMonthDateRange(month) {
  const cleanMonth = cleanText(month);
  if (!MONTH_REGEX.test(cleanMonth)) {
    throw new ServiceError('month must be in YYYY-MM format', 400);
  }

  const [yearStr, monthStr] = cleanMonth.split('-');
  const year = Number(yearStr);
  const monthNum = Number(monthStr);
  const lastDay = new Date(Date.UTC(year, monthNum, 0)).getUTCDate();

  return {
    month: cleanMonth,
    startDate: `${cleanMonth}-01`,
    endDate: `${cleanMonth}-${String(lastDay).padStart(2, '0')}`,
  };
}

export function aggregateMonthlyAttendance(
  attendanceRecords = [],
  finalizedLogIds = null,
  expectedClassId = ''
) {
  const byDate = new Map();

  for (const record of attendanceRecords) {
    if (!record) continue;
    if (expectedClassId && record.classId && record.classId !== expectedClassId) {
      continue;
    }
    if (finalizedLogIds && !finalizedLogIds.has(record.dailyLogId)) {
      continue;
    }

    const date = cleanText(record.attendanceDate);
    const status = cleanText(record.status).toLowerCase();
    if (!date || (status !== 'present' && status !== 'absent')) {
      continue;
    }

    if (!byDate.has(date)) {
      byDate.set(date, new Set());
    }
    byDate.get(date).add(status);
  }

  let presentDays = 0;
  let absentDays = 0;
  const conflictDates = [];

  const sortedDates = [...byDate.keys()].sort((a, b) => a.localeCompare(b));
  for (const date of sortedDates) {
    const statuses = byDate.get(date);
    if (statuses.size > 1) {
      conflictDates.push(date);
    } else if (statuses.has('present')) {
      presentDays += 1;
    } else if (statuses.has('absent')) {
      absentDays += 1;
    }
  }

  const totalRecordedDays = presentDays + absentDays;
  const attendancePercentage =
    totalRecordedDays > 0
      ? Math.round((presentDays / totalRecordedDays) * 100)
      : null;

  return {
    totalRecordedDays,
    presentDays,
    absentDays,
    attendancePercentage,
    conflictCount: conflictDates.length,
    conflictDates,
  };
}

function deduplicateChronologicalTextEntries(logs, fieldName) {
  const seenPerDay = new Set();
  const seenGlobal = new Set();
  const items = [];

  for (const log of logs) {
    const text = cleanText(log[fieldName]);
    if (!text) continue;
    const logDate = cleanText(log.logDate);
    const norm = text.toLowerCase();
    const dayKey = `${logDate}::${norm}`;
    if (seenPerDay.has(dayKey) || seenGlobal.has(norm)) {
      continue;
    }
    seenPerDay.add(dayKey);
    seenGlobal.add(norm);
    items.push({ logDate, text });
  }

  return items;
}

export function createReportService({ db } = {}) {
  function ensureDb() {
    if (!db) {
      throw new ServiceError('Firestore service is not configured', 503);
    }
  }

  async function verifyAccess({ teacherUid, classId, studentId }) {
    const cleanTeacherUid = cleanText(teacherUid);
    const cleanClassId = cleanText(classId);
    const cleanStudentId = cleanText(studentId);

    if (!cleanTeacherUid) {
      throw new ServiceError('Authenticated teacher UID is required', 401);
    }
    if (!cleanClassId) {
      throw new ServiceError('classId is required', 400);
    }
    if (!cleanStudentId) {
      throw new ServiceError('studentId is required', 400);
    }

    const [teacherSnap, classSnap, assignSnap, studentSnap] = await Promise.all([
      db.collection('users').doc(cleanTeacherUid).get(),
      db.collection('classes').doc(cleanClassId).get(),
      db.collection('teacherAssignments').doc(`${cleanTeacherUid}_${cleanClassId}`).get(),
      db.collection('students').doc(cleanStudentId).get(),
    ]);

    if (
      !teacherSnap.exists ||
      teacherSnap.data()?.isActive !== true ||
      teacherSnap.data()?.role !== 'teacher'
    ) {
      throw new ServiceError('Active teacher account required', 403);
    }

    if (!classSnap.exists) {
      throw new ServiceError('Selected class not found', 404);
    }
    const classData = classSnap.data() || {};
    if (classData.isActive !== true) {
      throw new ServiceError('Selected class is inactive', 400);
    }

    if (!assignSnap.exists || assignSnap.data()?.isActive !== true) {
      throw new ServiceError('You are not actively assigned to this class', 403);
    }

    if (!studentSnap.exists) {
      throw new ServiceError('Selected student not found', 404);
    }
    const studentData = studentSnap.data() || {};
    if (studentData.isActive !== true) {
      throw new ServiceError('Selected student is inactive', 400);
    }
    if (studentData.classId !== cleanClassId) {
      throw new ServiceError('Selected student does not belong to this class', 403);
    }

    return {
      cleanTeacherUid,
      cleanClassId,
      cleanStudentId,
      classData,
      studentData,
    };
  }

  async function getTeacherMonthlyReport({
    teacherUid,
    classId,
    studentId,
    month,
  }) {
    ensureDb();
    const { startDate, endDate, month: cleanMonth } = getMonthDateRange(month);
    const {
      cleanClassId,
      cleanStudentId,
      classData,
      studentData,
    } = await verifyAccess({ teacherUid, classId, studentId });

    const [logsSnap, attSnap, obsSnap] = await Promise.all([
      db
        .collection('dailyLogs')
        .where('classId', '==', cleanClassId)
        .where('logDate', '>=', startDate)
        .where('logDate', '<=', endDate)
        .get(),
      db
        .collection('dailyAttendance')
        .where('studentId', '==', cleanStudentId)
        .where('attendanceDate', '>=', startDate)
        .where('attendanceDate', '<=', endDate)
        .get(),
      db
        .collection('studentObservations')
        .where('studentId', '==', cleanStudentId)
        .where('logDate', '>=', startDate)
        .where('logDate', '<=', endDate)
        .get(),
    ]);

    const finalizedLogs = logsSnap.docs
      .map((doc) => ({ id: doc.id, ...(doc.data() || {}) }))
      .filter((log) => FINALIZED_LOG_STATUSES.has(log.status))
      .sort((a, b) => {
        const dateCmp = cleanText(a.logDate).localeCompare(cleanText(b.logDate));
        if (dateCmp !== 0) return dateCmp;
        return cleanText(a.id).localeCompare(cleanText(b.id));
      });

    const finalizedLogIds = new Set(finalizedLogs.map((l) => l.id));

    const attendanceRecords = attSnap.docs.map((doc) => doc.data() || {});
    const attendance = aggregateMonthlyAttendance(
      attendanceRecords,
      finalizedLogIds,
      cleanClassId
    );

    const topicsCovered = deduplicateChronologicalTextEntries(
      finalizedLogs,
      'topicsTaught'
    );
    const activities = deduplicateChronologicalTextEntries(
      finalizedLogs,
      'activities'
    );

    const observations = obsSnap.docs
      .map((doc) => doc.data() || {})
      .filter(
        (obs) =>
          obs.studentId === cleanStudentId &&
          obs.classId === cleanClassId &&
          finalizedLogIds.has(obs.logId) &&
          cleanText(obs.observationText)
      )
      .sort((a, b) => cleanText(a.logDate).localeCompare(cleanText(b.logDate)))
      .map((obs) => ({
        logDate: cleanText(obs.logDate),
        observationText: cleanText(obs.observationText),
      }));

    return {
      student: {
        id: cleanStudentId,
        fullName: cleanText(studentData.fullName),
        rollNumber: Number(studentData.rollNumber) || 0,
      },
      classInfo: {
        id: cleanClassId,
        name: cleanText(classData.name),
        section: cleanText(classData.section),
        academicYear: cleanText(classData.academicYear),
      },
      month: cleanMonth,
      finalizedLogsCount: finalizedLogs.length,
      attendance,
      topicsCovered,
      activities,
      observations,
    };
  }

  return {
    getTeacherMonthlyReport,
  };
}

const reportService = createReportService({ db: adminDb });
export default reportService;
