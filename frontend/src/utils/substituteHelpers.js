const DATE_REGEX = /^\d{4}-\d{2}-\d{2}$/;
const UTC_WEEKDAYS = [
  'sunday',
  'monday',
  'tuesday',
  'wednesday',
  'thursday',
  'friday',
  'saturday',
];

export const WEEKDAY_LABELS = {
  monday: 'Monday',
  tuesday: 'Tuesday',
  wednesday: 'Wednesday',
  thursday: 'Thursday',
  friday: 'Friday',
  saturday: 'Saturday',
};

export const ABSENCE_TYPE_LABELS = {
  full_day: 'Full Day',
  half_day: 'Half Day',
  period_specific: 'Period Specific',
};

function cleanText(value) {
  return typeof value === 'string' ? value.trim() : '';
}

export function deriveUtcWeekday(dateStr) {
  const clean = cleanText(dateStr);
  if (!DATE_REGEX.test(clean)) {
    return {
      valid: false,
      isSunday: false,
      date: '',
      dayOfWeek: '',
      error: 'Please enter a valid date in YYYY-MM-DD format.',
    };
  }

  const [y, m, d] = clean.split('-').map(Number);
  const utcDate = new Date(Date.UTC(y, m - 1, d));
  if (
    utcDate.getUTCFullYear() !== y ||
    utcDate.getUTCMonth() !== m - 1 ||
    utcDate.getUTCDate() !== d
  ) {
    return {
      valid: false,
      isSunday: false,
      date: '',
      dayOfWeek: '',
      error: 'Please enter a valid calendar date.',
    };
  }

  const dayOfWeek = UTC_WEEKDAYS[utcDate.getUTCDay()];
  if (dayOfWeek === 'sunday') {
    return {
      valid: false,
      isSunday: true,
      date: clean,
      dayOfWeek: 'sunday',
      error: 'Sundays are not working school days. Please select Monday–Saturday.',
    };
  }

  return {
    valid: true,
    isSunday: false,
    date: clean,
    dayOfWeek,
    error: '',
  };
}

export function formatWeekdayLabel(dayOfWeek) {
  const key = cleanText(dayOfWeek).toLowerCase();
  return WEEKDAY_LABELS[key] || cleanText(dayOfWeek);
}

export function formatAbsenceTypeLabel(absenceType) {
  const key = cleanText(absenceType).toLowerCase();
  return ABSENCE_TYPE_LABELS[key] || cleanText(absenceType);
}

export function formatClassLabel(name, section) {
  const cleanName = cleanText(name);
  const cleanSection = cleanText(section);
  return cleanSection ? `${cleanName} - ${cleanSection}` : cleanName;
}

export function validateAbsenceForm({
  teacherUid = '',
  absenceDate = '',
  absenceType = '',
  slotIds = [],
} = {}) {
  const errors = {};
  const cleanTeacher = cleanText(teacherUid);
  if (!cleanTeacher) {
    errors.teacherUid = 'Please select an active teacher.';
  }

  const dateCheck = deriveUtcWeekday(absenceDate);
  if (!dateCheck.valid) {
    errors.absenceDate = dateCheck.error;
  }

  const cleanType = cleanText(absenceType).toLowerCase();
  if (!ABSENCE_TYPE_LABELS[cleanType]) {
    errors.absenceType = 'Please select a valid absence type.';
  }

  if (cleanType === 'half_day' || cleanType === 'period_specific') {
    if (!Array.isArray(slotIds) || slotIds.length === 0) {
      errors.slotIds = `Please select at least one timetable period for ${formatAbsenceTypeLabel(cleanType)} absence.`;
    } else {
      const cleaned = slotIds.map((id) => cleanText(id));
      if (cleaned.some((id) => !id)) {
        errors.slotIds = 'Selected periods contain an invalid slot.';
      } else if (new Set(cleaned).size !== cleaned.length) {
        errors.slotIds = 'Duplicate timetable periods cannot be selected.';
      }
    }
  }

  return {
    valid: Object.keys(errors).length === 0,
    errors,
    dayOfWeek: dateCheck.valid ? dateCheck.dayOfWeek : '',
  };
}
