export const MESSAGE_LANGUAGES = [
  { code: 'en-IN', label: 'English (India)' },
  { code: 'mr-IN', label: 'Marathi (India)' },
];

export const MESSAGE_CATEGORIES = [
  {
    id: 'homework',
    label: 'Homework Reminder',
    description: 'Share daily homework instructions and optional submission reminders.',
    classMode: 'required',
    studentMode: 'none',
    dateMode: 'required',
  },
  {
    id: 'attendance',
    label: 'Attendance / Absence Update',
    description: 'Share an individual student attendance or absence update.',
    classMode: 'required',
    studentMode: 'required',
    dateMode: 'required',
  },
  {
    id: 'activities',
    label: 'Classroom Activities Update',
    description: 'Share a summary of classroom activities and topics covered.',
    classMode: 'required',
    studentMode: 'none',
    dateMode: 'required',
  },
  {
    id: 'announcement',
    label: 'General Parent Announcement',
    description: 'Prepare a general or class-specific announcement for parents.',
    classMode: 'optional',
    studentMode: 'none',
    dateMode: 'optional',
  },
  {
    id: 'student_update',
    label: 'Individual Student Update',
    description: 'Share a teacher-written update for one selected student.',
    classMode: 'required',
    studentMode: 'required',
    dateMode: 'optional',
  },
];

const SUPPORTED_CATEGORY_IDS = new Set(MESSAGE_CATEGORIES.map((c) => c.id));
const SUPPORTED_LANGUAGE_CODES = new Set(MESSAGE_LANGUAGES.map((l) => l.code));

function cleanText(value) {
  return typeof value === 'string' ? value.trim() : '';
}

export function formatClassLabel(classItem) {
  if (!classItem) return '';
  const name = cleanText(classItem.name);
  if (!name) return '';
  const section = cleanText(classItem.section);
  return section ? `${name} - ${section}` : name;
}

export function validateParentMessageInput({
  category,
  language = 'en-IN',
  classLabel = '',
  studentName = '',
  date = '',
  fields = {},
} = {}) {
  const errors = {};

  if (!SUPPORTED_CATEGORY_IDS.has(category)) {
    errors.category = 'Please select a valid message category.';
  }

  if (!SUPPORTED_LANGUAGE_CODES.has(language)) {
    errors.language = 'Please select English or Marathi.';
  }

  const cleanClass = cleanText(classLabel);
  const cleanStudent = cleanText(studentName);
  const cleanDate = cleanText(date);

  if (category === 'homework') {
    if (!cleanClass) errors.classId = 'Please select a class.';
    if (!cleanDate) errors.date = 'Please select a date.';
    if (!cleanText(fields.homeworkDetails)) {
      errors.homeworkDetails = 'Please enter the homework details.';
    }
  } else if (category === 'attendance') {
    if (!cleanClass) errors.classId = 'Please select a class.';
    if (!cleanStudent) errors.studentId = 'Please select a student.';
    if (!cleanDate) errors.date = 'Please select a date.';
    if (
      fields.attendanceStatus !== 'present' &&
      fields.attendanceStatus !== 'absent'
    ) {
      errors.attendanceStatus = 'Please select Present or Absent.';
    }
  } else if (category === 'activities') {
    if (!cleanClass) errors.classId = 'Please select a class.';
    if (!cleanDate) errors.date = 'Please select a date.';
    if (!cleanText(fields.activitiesSummary)) {
      errors.activitiesSummary = 'Please enter the classroom activities summary.';
    }
  } else if (category === 'announcement') {
    if (!cleanText(fields.announcementTitle)) {
      errors.announcementTitle = 'Please enter an announcement subject.';
    }
    if (!cleanText(fields.announcementBody)) {
      errors.announcementBody = 'Please enter the announcement message.';
    }
  } else if (category === 'student_update') {
    if (!cleanClass) errors.classId = 'Please select a class.';
    if (!cleanStudent) errors.studentId = 'Please select a student.';
    if (!cleanText(fields.studentUpdate)) {
      errors.studentUpdate = 'Please enter the update message for the student.';
    }
  }

  return {
    valid: Object.keys(errors).length === 0,
    errors,
  };
}

const ENGLISH_TEMPLATES = {
  homework({ classLabel, date, fields }) {
    const topics = cleanText(fields.topicsCovered);
    const homework = cleanText(fields.homeworkDetails);
    const dueNote = cleanText(fields.dueNote);

    const lines = [
      'Dear Parents,',
      '',
      `This is a homework reminder for ${classLabel} (${date}).`,
    ];

    if (topics) {
      lines.push('', `Topics Covered: ${topics}`);
    }

    lines.push('', `Homework: ${homework}`);

    if (dueNote) {
      lines.push(`Submission Reminder: ${dueNote}`);
    }

    lines.push('', 'Regards,', '');
    return lines.join('\n');
  },

  attendance({ classLabel, studentName, date, fields }) {
    const status = fields.attendanceStatus === 'absent' ? 'absent' : 'present';
    const followUp = cleanText(fields.followUpNote);

    const lines = [
      'Dear Parent,',
      '',
      status === 'absent'
        ? `Please note that ${studentName} (${classLabel}) was marked absent on ${date}.`
        : `This is to inform you that ${studentName} (${classLabel}) was present in class on ${date}.`,
    ];

    if (followUp) {
      lines.push('', followUp);
    }

    lines.push('', 'Regards,', '');
    return lines.join('\n');
  },

  activities({ classLabel, date, fields }) {
    const activities = cleanText(fields.activitiesSummary);
    const topics = cleanText(fields.topicsCovered);

    const lines = [
      'Dear Parents,',
      '',
      `Here is a classroom update for ${classLabel} on ${date}.`,
    ];

    if (topics) {
      lines.push('', `Topics Covered: ${topics}`);
    }

    lines.push('', `Activities: ${activities}`);
    lines.push('', 'Regards,', '');
    return lines.join('\n');
  },

  announcement({ classLabel, date, fields }) {
    const title = cleanText(fields.announcementTitle);
    const body = cleanText(fields.announcementBody);
    const eventTime = cleanText(fields.eventTime);

    const lines = ['Dear Parents,', '', `Subject: ${title}`];

    if (classLabel) {
      lines.push(`Class: ${classLabel}`);
    }
    if (date) {
      lines.push(`Date: ${date}`);
    }
    if (eventTime) {
      lines.push(`Time: ${eventTime}`);
    }

    lines.push('', body, '', 'Regards,', '');
    return lines.join('\n');
  },

  student_update({ classLabel, studentName, date, fields }) {
    const update = cleanText(fields.studentUpdate);
    const dateSuffix = date ? ` (${date})` : '';

    const lines = [
      'Dear Parent,',
      '',
      `Update for ${studentName} (${classLabel})${dateSuffix}:`,
      '',
      update,
      '',
      'Regards,',
      '',
    ];
    return lines.join('\n');
  },
};

const MARATHI_TEMPLATES = {
  homework({ classLabel, date, fields }) {
    const topics = cleanText(fields.topicsCovered);
    const homework = cleanText(fields.homeworkDetails);
    const dueNote = cleanText(fields.dueNote);

    const lines = [
      'प्रिय पालक,',
      '',
      `${classLabel} (${date}) साठी गृहपाठाची माहिती खालीलप्रमाणे आहे.`,
    ];

    if (topics) {
      lines.push('', `शिकवलेले घटक: ${topics}`);
    }

    lines.push('', `गृहपाठ: ${homework}`);

    if (dueNote) {
      lines.push(`सूचना: ${dueNote}`);
    }

    lines.push('', 'सादर,', '');
    return lines.join('\n');
  },

  attendance({ classLabel, studentName, date, fields }) {
    const isAbsent = fields.attendanceStatus === 'absent';
    const followUp = cleanText(fields.followUpNote);

    const lines = [
      'प्रिय पालक,',
      '',
      isAbsent
        ? `आपला पाल्य ${studentName} (${classLabel}) हा/ही ${date} रोजी शाळेत अनुपस्थित होता/होती, याची कृपया नोंद घ्यावी.`
        : `आपला पाल्य ${studentName} (${classLabel}) हा/ही ${date} रोजी वर्गात उपस्थित होता/होती, ही माहिती देत आहोत.`,
    ];

    if (followUp) {
      lines.push('', followUp);
    }

    lines.push('', 'सादर,', '');
    return lines.join('\n');
  },

  activities({ classLabel, date, fields }) {
    const activities = cleanText(fields.activitiesSummary);
    const topics = cleanText(fields.topicsCovered);

    const lines = [
      'प्रिय पालक,',
      '',
      `${classLabel} मधील ${date} रोजीच्या वर्ग उपक्रमांची माहिती खालीलप्रमाणे आहे.`,
    ];

    if (topics) {
      lines.push('', `शिकवलेले घटक: ${topics}`);
    }

    lines.push('', `वर्ग उपक्रम: ${activities}`);
    lines.push('', 'सादर,', '');
    return lines.join('\n');
  },

  announcement({ classLabel, date, fields }) {
    const title = cleanText(fields.announcementTitle);
    const body = cleanText(fields.announcementBody);
    const eventTime = cleanText(fields.eventTime);

    const lines = ['प्रिय पालक,', '', `विषय: ${title}`];

    if (classLabel) {
      lines.push(`वर्ग: ${classLabel}`);
    }
    if (date) {
      lines.push(`दिनांक: ${date}`);
    }
    if (eventTime) {
      lines.push(`वेळ: ${eventTime}`);
    }

    lines.push('', body, '', 'सादर,', '');
    return lines.join('\n');
  },

  student_update({ classLabel, studentName, date, fields }) {
    const update = cleanText(fields.studentUpdate);
    const dateSuffix = date ? ` (${date})` : '';

    const lines = [
      'प्रिय पालक,',
      '',
      `${studentName} (${classLabel})${dateSuffix} यांच्याबाबतची माहिती:`,
      '',
      update,
      '',
      'सादर,',
      '',
    ];
    return lines.join('\n');
  },
};

export function generateParentMessage(params = {}) {
  const validation = validateParentMessageInput(params);
  if (!validation.valid) {
    return {
      valid: false,
      errors: validation.errors,
      message: '',
    };
  }

  const {
    category,
    language = 'en-IN',
    classLabel = '',
    studentName = '',
    date = '',
    fields = {},
  } = params;

  const builders = language === 'mr-IN' ? MARATHI_TEMPLATES : ENGLISH_TEMPLATES;
  const builder = builders[category];

  const message = builder({
    classLabel: cleanText(classLabel),
    studentName: cleanText(studentName),
    date: cleanText(date),
    fields,
  });

  return {
    valid: true,
    errors: {},
    message,
  };
}
