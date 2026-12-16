export const REPORT_LANGUAGES = [
  { code: 'en-IN', label: 'English (India)' },
  { code: 'mr-IN', label: 'Marathi (India)' },
];

export const REPORT_LABELS = {
  'en-IN': {
    reportTitle: 'Monthly Student Progress Report',
    studentInfo: 'Student Information',
    studentName: 'Student Name',
    className: 'Class',
    rollNumber: 'Roll Number',
    reportingMonth: 'Reporting Month',
    attendanceSummary: 'Attendance Summary',
    recordedDays: 'Confirmed Recorded Days',
    presentDays: 'Present Days',
    absentDays: 'Absent Days',
    attendanceRate: 'Attendance Percentage',
    notAvailable: 'N/A',
    conflictTitle: 'Attendance Conflict Notice',
    conflictBody:
      'Conflicting attendance entries were found in finalized logs on the dates below. Those dates are excluded from confirmed attendance totals until resolved:',
    topicsCovered: 'Learning Progress — Topics Covered',
    noTopics: 'No finalized topics recorded for this month.',
    activities: 'Classroom Participation & Activities',
    noActivities: 'No finalized classroom activities recorded for this month.',
    observations: 'Teacher Observations',
    noObservations: 'No student-specific observations recorded for this month.',
    monthlySummary: 'Teacher Monthly Summary',
    summaryPlaceholder:
      'Write a brief, parent-friendly monthly summary for this student (not saved to database)...',
    noSummaryPrint: 'No additional summary added.',
    teacherSignature: 'Teacher Signature',
    dateLabel: 'Date',
  },
  'mr-IN': {
    reportTitle: 'मासिक विद्यार्थी प्रगती अहवाल',
    studentInfo: 'विद्यार्थ्याची माहिती',
    studentName: 'विद्यार्थ्याचे नाव',
    className: 'वर्ग',
    rollNumber: 'हजेरी क्रमांक',
    reportingMonth: 'अहवाल महिना',
    attendanceSummary: 'उपस्थिती सारांश',
    recordedDays: 'नोंदवलेले निश्चित दिवस',
    presentDays: 'उपस्थित दिवस',
    absentDays: 'अनुपस्थित दिवस',
    attendanceRate: 'उपस्थिती टक्केवारी',
    notAvailable: 'लागू नाही',
    conflictTitle: 'उपस्थिती तफावत सूचना',
    conflictBody:
      'खालील तारखांना अंतिम नोंदींमध्ये उपस्थितीबाबत तफावत आढळली आहे. तफावत दूर होईपर्यंत या तारखा निश्चित एकूण उपस्थितीत मोजलेल्या नाहीत:',
    topicsCovered: 'अभ्यास प्रगती — शिकवलेले घटक',
    noTopics: 'या महिन्यासाठी कोणतेही अंतिम शिकवलेले घटक नोंदवलेले नाहीत.',
    activities: 'वर्ग सहभाग व उपक्रम',
    noActivities: 'या महिन्यासाठी कोणतेही अंतिम वर्ग उपक्रम नोंदवलेले नाहीत.',
    observations: 'शिक्षकांची निरीक्षणे',
    noObservations: 'या महिन्यासाठी विद्यार्थ्याची वैयक्तिक निरीक्षणे नोंदवलेली नाहीत.',
    monthlySummary: 'शिक्षकांचा मासिक सारांश',
    summaryPlaceholder:
      'या विद्यार्थ्यासाठी थोडक्यात मासिक सारांश लिहा (डेटाबेसमध्ये जतन केला जात नाही)...',
    noSummaryPrint: 'अतिरिक्त सारांश जोडलेला नाही.',
    teacherSignature: 'शिक्षकाची स्वाक्षरी',
    dateLabel: 'दिनांक',
  },
};

export function getReportLabels(language = 'en-IN') {
  return REPORT_LABELS[language] || REPORT_LABELS['en-IN'];
}

export function getCurrentMonthString() {
  const now = new Date();
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, '0');
  return `${y}-${m}`;
}

export function formatMonthLabel(month) {
  if (typeof month !== 'string' || !/^\d{4}-(0[1-9]|1[0-2])$/.test(month)) {
    return month || '';
  }
  const [y, m] = month.split('-').map(Number);
  const dt = new Date(Date.UTC(y, m - 1, 1));
  return new Intl.DateTimeFormat('en-IN', {
    month: 'long',
    year: 'numeric',
    timeZone: 'UTC',
  }).format(dt);
}

export function formatAttendancePercentage(percentage, notAvailableText = 'N/A') {
  if (percentage === null || percentage === undefined || Number.isNaN(percentage)) {
    return notAvailableText;
  }
  return `${percentage}%`;
}
