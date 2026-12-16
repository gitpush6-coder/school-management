import { formatClassLabel } from './parentMessageTemplates.js';

export const PREFILL_SUPPORTED_CATEGORIES = new Set([
  'homework',
  'activities',
  'attendance',
]);

function cleanText(value) {
  return typeof value === 'string' ? value.trim() : '';
}

export function isPrefillSupportedCategory(category) {
  return PREFILL_SUPPORTED_CATEGORIES.has(category);
}

export function formatDailyLogOptionLabel(log) {
  if (!log) return '';
  const classLabel = formatClassLabel({
    name: log.className,
    section: log.classSection,
  });
  const date = cleanText(log.logDate) || 'Unknown date';
  const status = cleanText(log.status) || 'draft';
  return classLabel ? `${date} — ${classLabel} (${status})` : `${date} (${status})`;
}

export function getStudentAttendanceFromLog(
  log,
  studentId,
  classStudents = null
) {
  const cleanStudentId = cleanText(studentId);
  if (!log || !cleanStudentId) {
    return { found: false, status: null, error: '' };
  }

  if (Array.isArray(classStudents)) {
    const belongsToClass = classStudents.some(
      (s) => s.id === cleanStudentId && (!s.classId || s.classId === log.classId)
    );
    if (!belongsToClass) {
      return {
        found: false,
        status: null,
        error: 'Selected student does not belong to this daily log’s class.',
      };
    }
  }

  const attendanceList = Array.isArray(log.attendance) ? log.attendance : [];
  const match = attendanceList.find((a) => a.studentId === cleanStudentId);
  if (!match) {
    return {
      found: false,
      status: null,
      error: 'Selected student was not found in this daily log’s attendance record.',
    };
  }

  const status = match.status === 'absent' ? 'absent' : 'present';
  return { found: true, status, error: '' };
}

export function extractDailyLogPrefill({
  category,
  log,
  currentTeacherUid = '',
  selectedStudentId = '',
  classStudents = null,
} = {}) {
  if (!isPrefillSupportedCategory(category)) {
    return {
      ok: false,
      error:
        'Daily Log prefill is only supported for Homework Reminder, Classroom Activities Update, and Attendance / Absence Update.',
    };
  }

  if (!log || !log.id) {
    return { ok: false, error: 'Please select a valid daily log.' };
  }

  if (
    currentTeacherUid &&
    log.teacherUid &&
    log.teacherUid !== currentTeacherUid
  ) {
    return {
      ok: false,
      error: 'Access denied: you can only prefill from your own daily logs.',
    };
  }

  const classId = cleanText(log.classId);
  const date = cleanText(log.logDate);

  if (category === 'homework') {
    return {
      ok: true,
      error: '',
      classId,
      date,
      studentId: '',
      fieldPatch: {
        homeworkDetails: cleanText(log.homework),
        topicsCovered: cleanText(log.topicsTaught),
      },
    };
  }

  if (category === 'activities') {
    return {
      ok: true,
      error: '',
      classId,
      date,
      studentId: '',
      fieldPatch: {
        activitiesSummary: cleanText(log.activities),
        topicsCovered: cleanText(log.topicsTaught),
      },
    };
  }

  // category === 'attendance'
  const cleanStudentId = cleanText(selectedStudentId);
  if (!cleanStudentId) {
    return {
      ok: true,
      error: '',
      classId,
      date,
      studentId: '',
      fieldPatch: {},
    };
  }

  const attCheck = getStudentAttendanceFromLog(log, cleanStudentId, classStudents);
  if (!attCheck.found) {
    return {
      ok: false,
      error: attCheck.error,
    };
  }

  return {
    ok: true,
    error: '',
    classId,
    date,
    studentId: cleanStudentId,
    fieldPatch: {
      attendanceStatus: attCheck.status,
    },
  };
}
