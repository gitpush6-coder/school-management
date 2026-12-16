import { useCallback, useEffect, useMemo, useState } from 'react';
import {
  AlertTriangle,
  Check,
  Copy,
  Info,
  Loader2,
  RefreshCw,
  RotateCcw,
  Sparkles,
} from 'lucide-react';
import PageHeader from '../../components/PageHeader';
import { useAuth } from '../../context/AuthContext';
import { getTeacherClasses } from '../../services/classService';
import { getTeacherStudents } from '../../services/studentService';
import { getTeacherLogs, getTeacherLogById } from '../../services/dailyLogService';
import {
  MESSAGE_CATEGORIES,
  MESSAGE_LANGUAGES,
  formatClassLabel,
  generateParentMessage,
} from '../../utils/parentMessageTemplates';
import {
  isPrefillSupportedCategory,
  formatDailyLogOptionLabel,
  extractDailyLogPrefill,
  getStudentAttendanceFromLog,
} from '../../utils/dailyLogPrefill';

function getTodayDateString() {
  const now = new Date();
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, '0');
  const d = String(now.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

const INITIAL_FIELDS = {
  topicsCovered: '',
  homeworkDetails: '',
  dueNote: '',
  attendanceStatus: 'absent',
  followUpNote: '',
  activitiesSummary: '',
  announcementTitle: '',
  announcementBody: '',
  eventTime: '',
  studentUpdate: '',
};

async function copyTextToClipboard(text) {
  if (
    typeof navigator !== 'undefined' &&
    navigator.clipboard &&
    typeof navigator.clipboard.writeText === 'function'
  ) {
    try {
      await navigator.clipboard.writeText(text);
      return true;
    } catch {
      // Fall through to legacy execCommand fallback
    }
  }

  if (typeof document !== 'undefined') {
    const textarea = document.createElement('textarea');
    textarea.value = text;
    textarea.setAttribute('readonly', '');
    textarea.style.position = 'fixed';
    textarea.style.left = '-9999px';
    document.body.appendChild(textarea);
    textarea.select();
    try {
      const ok = document.execCommand('copy');
      document.body.removeChild(textarea);
      return Boolean(ok);
    } catch {
      document.body.removeChild(textarea);
      return false;
    }
  }

  return false;
}

export default function TeacherMessagesPage() {
  const { user } = useAuth();
  const [category, setCategory] = useState('homework');
  const [language, setLanguage] = useState('en-IN');

  const [classes, setClasses] = useState([]);
  const [loadingClasses, setLoadingClasses] = useState(true);
  const [classesError, setClassesError] = useState('');

  const [logs, setLogs] = useState([]);
  const [loadingLogs, setLoadingLogs] = useState(true);
  const [logsError, setLogsError] = useState('');
  const [selectedLogId, setSelectedLogId] = useState('');
  const [activeLogDetails, setActiveLogDetails] = useState(null);
  const [loadingLogDetails, setLoadingLogDetails] = useState(false);
  const [prefillNotice, setPrefillNotice] = useState('');
  const [prefillError, setPrefillError] = useState('');
  const [pendingPrefillLogId, setPendingPrefillLogId] = useState('');

  const [classId, setClassId] = useState('');
  const [students, setStudents] = useState([]);
  const [loadingStudents, setLoadingStudents] = useState(false);
  const [studentsError, setStudentsError] = useState('');

  const [studentId, setStudentId] = useState('');
  const [date, setDate] = useState(getTodayDateString);
  const [fields, setFields] = useState(INITIAL_FIELDS);
  const [fieldErrors, setFieldErrors] = useState({});

  const [messageText, setMessageText] = useState('');
  const [hasManualEdits, setHasManualEdits] = useState(false);
  const [pendingConfirm, setPendingConfirm] = useState(null); // 'regenerate' | 'clear' | 'prefill' | null
  const [copyFeedback, setCopyFeedback] = useState(null); // { type: 'success' | 'error', text: string }

  const activeCategory = useMemo(
    () => MESSAGE_CATEGORIES.find((c) => c.id === category) || MESSAGE_CATEGORIES[0],
    [category]
  );

  const selectedClass = useMemo(
    () => classes.find((c) => c.id === classId) || null,
    [classes, classId]
  );

  const selectedStudent = useMemo(
    () => students.find((s) => s.id === studentId) || null,
    [students, studentId]
  );

  const loadClasses = useCallback(async () => {
    setLoadingClasses(true);
    setClassesError('');
    try {
      const list = await getTeacherClasses();
      const activeList = (list || []).filter((c) => c.isActive !== false);
      setClasses(activeList);
    } catch (err) {
      setClassesError(err?.message || 'Unable to load your assigned classes.');
    } finally {
      setLoadingClasses(false);
    }
  }, []);

  const loadLogs = useCallback(async () => {
    setLoadingLogs(true);
    setLogsError('');
    try {
      const result = await getTeacherLogs({ page: 1, pageSize: 20 });
      setLogs(result?.logs || []);
    } catch (err) {
      setLogsError(err?.message || 'Unable to load your daily logs.');
    } finally {
      setLoadingLogs(false);
    }
  }, []);

  useEffect(() => {
    loadClasses();
    loadLogs();
  }, [loadClasses, loadLogs]);

  useEffect(() => {
    if (activeCategory.studentMode !== 'required' || !classId) {
      setStudents([]);
      setStudentsError('');
      setLoadingStudents(false);
      return;
    }

    let cancelled = false;
    async function loadStudents() {
      setLoadingStudents(true);
      setStudentsError('');
      try {
        const list = await getTeacherStudents(classId);
        if (!cancelled) {
          setStudents((list || []).filter((s) => s.isActive !== false));
        }
      } catch (err) {
        if (!cancelled) {
          setStudents([]);
          setStudentsError(
            err?.message || 'Unable to load students for the selected class.'
          );
        }
      } finally {
        if (!cancelled) {
          setLoadingStudents(false);
        }
      }
    }

    loadStudents();
    return () => {
      cancelled = true;
    };
  }, [classId, activeCategory.studentMode]);

  function updateField(key, value) {
    setFields((prev) => ({ ...prev, [key]: value }));
    if (fieldErrors[key]) {
      setFieldErrors((prev) => ({ ...prev, [key]: '' }));
    }
  }

  function handleCategoryChange(nextCategory) {
    setCategory(nextCategory);
    setFieldErrors({});
    setPendingConfirm(null);
    setCopyFeedback(null);
    setSelectedLogId('');
    setActiveLogDetails(null);
    setPrefillNotice('');
    setPrefillError('');
    setPendingPrefillLogId('');

    const nextMeta = MESSAGE_CATEGORIES.find((c) => c.id === nextCategory);
    if (nextMeta?.studentMode !== 'required') {
      setStudentId('');
    }
  }

  function handleClassChange(nextClassId) {
    setClassId(nextClassId);
    setStudentId('');
    setPrefillError('');
    setFieldErrors((prev) => ({ ...prev, classId: '', studentId: '' }));
  }

  function handleStudentChange(nextStudentId) {
    setStudentId(nextStudentId);
    setPrefillError('');
    if (fieldErrors.studentId) {
      setFieldErrors((prev) => ({ ...prev, studentId: '' }));
    }

    if (
      category === 'attendance' &&
      activeLogDetails &&
      nextStudentId
    ) {
      const attCheck = getStudentAttendanceFromLog(
        activeLogDetails,
        nextStudentId,
        students
      );
      if (attCheck.found) {
        updateField('attendanceStatus', attCheck.status);
        setPrefillNotice(
          `Loaded attendance status (${attCheck.status}) from the selected daily log.`
        );
      } else if (attCheck.error) {
        setPrefillError(attCheck.error);
      }
    }
  }

  async function applyLogPrefill(logIdToLoad, regenerateAfter = false) {
    if (!logIdToLoad) return;
    setLoadingLogDetails(true);
    setPrefillError('');
    setPrefillNotice('');
    setPendingConfirm(null);
    setPendingPrefillLogId('');

    try {
      const details = await getTeacherLogById(logIdToLoad);
      const keepStudentId =
        category === 'attendance' && details?.classId === classId
          ? studentId
          : '';

      const extracted = extractDailyLogPrefill({
        category,
        log: details,
        currentTeacherUid: user?.uid || '',
        selectedStudentId: keepStudentId,
      });

      if (!extracted.ok) {
        setPrefillError(extracted.error);
        return;
      }

      setSelectedLogId(logIdToLoad);
      setActiveLogDetails(details);
      setClassId(extracted.classId);
      if (extracted.classId !== classId) {
        setStudentId('');
      }
      if (extracted.date) {
        setDate(extracted.date);
      }

      const nextFields = {
        ...fields,
        ...extracted.fieldPatch,
      };
      setFields(nextFields);
      setFieldErrors({});

      const classObj =
        classes.find((c) => c.id === extracted.classId) || {
          name: details?.className || '',
          section: details?.classSection || '',
        };
      const classLabel = formatClassLabel(classObj);

      if (category === 'attendance' && !keepStudentId) {
        setPrefillNotice(
          `Prefilled Class and Date from Daily Log (${extracted.date}). Select a student to load their attendance status.`
        );
      } else {
        setPrefillNotice(
          `Prefilled fields from Daily Log (${classLabel || 'Selected class'}, ${extracted.date}).`
        );
      }

      if (regenerateAfter) {
        const studentName = keepStudentId
          ? students.find((s) => s.id === keepStudentId)?.fullName || ''
          : '';
        const regenerated = generateParentMessage({
          category,
          language,
          classLabel,
          studentName,
          date: extracted.date || date,
          fields: nextFields,
        });
        if (regenerated.valid) {
          setMessageText(regenerated.message);
          setHasManualEdits(false);
          setCopyFeedback(null);
        }
      }
    } catch (err) {
      setPrefillError(
        err?.message || 'Unable to load details for the selected daily log.'
      );
    } finally {
      setLoadingLogDetails(false);
    }
  }

  function handleLogSelectionChange(nextLogId) {
    setPrefillError('');
    setPrefillNotice('');

    if (!nextLogId) {
      setSelectedLogId('');
      setActiveLogDetails(null);
      setPendingConfirm(null);
      setPendingPrefillLogId('');
      return;
    }

    if (hasManualEdits && messageText.trim()) {
      setPendingPrefillLogId(nextLogId);
      setPendingConfirm('prefill');
      return;
    }

    applyLogPrefill(nextLogId, false);
  }

  function handleLanguageChange(nextLang) {
    setLanguage(nextLang);
    setCopyFeedback(null);
    setPendingConfirm(null);
  }

  function runGeneration() {
    const classLabel = formatClassLabel(selectedClass);
    const studentName = selectedStudent?.fullName || '';

    const result = generateParentMessage({
      category,
      language,
      classLabel,
      studentName,
      date,
      fields,
    });

    if (!result.valid) {
      setFieldErrors(result.errors);
      setPendingConfirm(null);
      return;
    }

    setFieldErrors({});
    setMessageText(result.message);
    setHasManualEdits(false);
    setPendingConfirm(null);
    setCopyFeedback(null);
  }

  function handleGenerateClick() {
    const classLabel = formatClassLabel(selectedClass);
    const studentName = selectedStudent?.fullName || '';
    const check = generateParentMessage({
      category,
      language,
      classLabel,
      studentName,
      date,
      fields,
    });

    if (!check.valid) {
      setFieldErrors(check.errors);
      return;
    }

    if (hasManualEdits && messageText.trim()) {
      setPendingConfirm('regenerate');
      return;
    }

    setFieldErrors({});
    setMessageText(check.message);
    setHasManualEdits(false);
    setPendingConfirm(null);
    setCopyFeedback(null);
  }

  function executeClear() {
    setClassId('');
    setStudentId('');
    setSelectedLogId('');
    setActiveLogDetails(null);
    setPrefillNotice('');
    setPrefillError('');
    setPendingPrefillLogId('');
    setDate(
      activeCategory.dateMode === 'required' ? getTodayDateString() : ''
    );
    setFields(INITIAL_FIELDS);
    setFieldErrors({});
    setMessageText('');
    setHasManualEdits(false);
    setPendingConfirm(null);
    setCopyFeedback(null);
  }

  function handleClearClick() {
    if (hasManualEdits && messageText.trim()) {
      setPendingConfirm('clear');
      return;
    }
    executeClear();
  }

  async function handleCopyClick() {
    if (!messageText.trim()) return;
    setCopyFeedback(null);
    const copied = await copyTextToClipboard(messageText);
    if (copied) {
      setCopyFeedback({
        type: 'success',
        text: 'Message copied to clipboard. You can now paste and share it manually.',
      });
    } else {
      setCopyFeedback({
        type: 'error',
        text: 'Unable to access clipboard automatically. Please select the text in the box and copy it manually.',
      });
    }
  }

  return (
    <div className="space-y-6">
      <PageHeader
        title="Parent Messages"
        subtitle="Prepare clear parent updates in English or Marathi, review them, and copy for manual sharing."
        action={
          <button
            type="button"
            onClick={() => {
              loadClasses();
              loadLogs();
            }}
            disabled={loadingClasses || loadingLogs}
            className="inline-flex items-center gap-1.5 rounded-lg border border-[#E5E0D5] bg-white px-3 py-2 text-sm font-medium text-[#252525] hover:bg-[#F2EFE9] disabled:opacity-50"
          >
            <RefreshCw className="w-4 h-4" aria-hidden="true" />
            <span>Refresh</span>
          </button>
        }
      />

      <div
        role="note"
        className="rounded-xl border border-[#2D6A4F]/25 bg-[#E8F3EC]/70 px-4 py-3 text-xs sm:text-sm text-[#1B4332] flex items-start gap-2.5"
      >
        <Info className="w-4 h-4 text-[#1B4332] shrink-0 mt-0.5" aria-hidden="true" />
        <p>
          Messages are prepared locally for your review and are not saved or sent automatically. Please verify all details and add your sign-off before copying.
        </p>
      </div>

      {classesError && (
        <div
          role="alert"
          className="rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700"
        >
          {classesError}
        </div>
      )}

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* Left column: Category, Language, Selectors & Inputs */}
        <div className="lg:col-span-6 bg-white rounded-xl border border-[#E5E0D5] p-5 shadow-xs space-y-5">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label
                htmlFor="msg-category"
                className="block text-sm font-medium text-[#252525] mb-1.5"
              >
                Message Category
              </label>
              <select
                id="msg-category"
                value={category}
                onChange={(e) => handleCategoryChange(e.target.value)}
                className="w-full rounded-lg border border-[#E5E0D5] bg-white px-3 py-2 text-sm text-[#252525] focus:border-[#1B4332] focus:outline-none focus:ring-2 focus:ring-[#1B4332]/20"
              >
                {MESSAGE_CATEGORIES.map((item) => (
                  <option key={item.id} value={item.id}>
                    {item.label}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label
                htmlFor="msg-language"
                className="block text-sm font-medium text-[#252525] mb-1.5"
              >
                Language
              </label>
              <select
                id="msg-language"
                value={language}
                onChange={(e) => handleLanguageChange(e.target.value)}
                className="w-full rounded-lg border border-[#E5E0D5] bg-white px-3 py-2 text-sm text-[#252525] focus:border-[#1B4332] focus:outline-none focus:ring-2 focus:ring-[#1B4332]/20"
              >
                {MESSAGE_LANGUAGES.map((lang) => (
                  <option key={lang.code} value={lang.code}>
                    {lang.label}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <p className="text-xs text-[#647067] -mt-2">
            {activeCategory.description}
          </p>

          {/* Optional Daily Log Prefill (supported categories only) */}
          {isPrefillSupportedCategory(category) && (
            <div className="rounded-lg border border-[#E5E0D5] bg-[#F2EFE9]/70 p-3.5 space-y-2">
              <div className="flex items-center justify-between gap-2">
                <label
                  htmlFor="msg-daily-log"
                  className="block text-xs font-semibold uppercase tracking-wider text-[#647067]"
                >
                  Prefill from Saved Daily Log (Optional)
                </label>
                {loadingLogDetails && (
                  <span className="inline-flex items-center gap-1 text-xs text-[#1B4332]">
                    <Loader2 className="w-3.5 h-3.5 animate-spin" aria-hidden="true" />
                    Loading...
                  </span>
                )}
              </div>

              <select
                id="msg-daily-log"
                value={selectedLogId}
                disabled={loadingLogs || loadingLogDetails}
                onChange={(e) => handleLogSelectionChange(e.target.value)}
                className="w-full rounded-lg border border-[#E5E0D5] bg-white px-3 py-2 text-sm text-[#252525] focus:border-[#1B4332] focus:outline-none focus:ring-2 focus:ring-[#1B4332]/20 disabled:bg-[#F2EFE9]"
              >
                <option value="">
                  {loadingLogs
                    ? 'Loading your daily logs...'
                    : logs.length === 0
                      ? 'No saved daily logs found'
                      : 'Select a saved daily log to prefill...'}
                </option>
                {logs.map((log) => (
                  <option key={log.id} value={log.id}>
                    {formatDailyLogOptionLabel(log)}
                  </option>
                ))}
              </select>

              {logsError && (
                <p className="text-xs text-red-600">{logsError}</p>
              )}
              {prefillError && (
                <p className="text-xs text-red-600">{prefillError}</p>
              )}
              {prefillNotice && !prefillError && (
                <p className="text-xs text-[#1B4332]">{prefillNotice}</p>
              )}
            </div>
          )}

          {/* Class & Date Selectors */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 pt-3 border-t border-[#E5E0D5]">
            <div>
              <label
                htmlFor="msg-class"
                className="block text-sm font-medium text-[#252525] mb-1.5"
              >
                Class{' '}
                {activeCategory.classMode === 'required' ? (
                  <span className="text-red-600">*</span>
                ) : (
                  <span className="text-xs font-normal text-[#647067]">
                    (Optional)
                  </span>
                )}
              </label>
              <select
                id="msg-class"
                value={classId}
                disabled={loadingClasses}
                onChange={(e) => handleClassChange(e.target.value)}
                className="w-full rounded-lg border border-[#E5E0D5] bg-white px-3 py-2 text-sm text-[#252525] focus:border-[#1B4332] focus:outline-none focus:ring-2 focus:ring-[#1B4332]/20 disabled:bg-[#F2EFE9]"
              >
                <option value="">
                  {loadingClasses
                    ? 'Loading classes...'
                    : classes.length === 0
                      ? 'No assigned classes found'
                      : activeCategory.classMode === 'optional'
                        ? 'All / Not specified'
                        : 'Select class...'}
                </option>
                {classes.map((c) => (
                  <option key={c.id} value={c.id}>
                    {formatClassLabel(c)} ({c.academicYear})
                  </option>
                ))}
              </select>
              {fieldErrors.classId && (
                <p className="mt-1 text-xs text-red-600">{fieldErrors.classId}</p>
              )}
            </div>

            <div>
              <label
                htmlFor="msg-date"
                className="block text-sm font-medium text-[#252525] mb-1.5"
              >
                Date{' '}
                {activeCategory.dateMode === 'required' ? (
                  <span className="text-red-600">*</span>
                ) : (
                  <span className="text-xs font-normal text-[#647067]">
                    (Optional)
                  </span>
                )}
              </label>
              <input
                id="msg-date"
                type="date"
                value={date}
                onChange={(e) => {
                  setDate(e.target.value);
                  if (fieldErrors.date) {
                    setFieldErrors((prev) => ({ ...prev, date: '' }));
                  }
                }}
                className="w-full rounded-lg border border-[#E5E0D5] px-3 py-2 text-sm text-[#252525] focus:border-[#1B4332] focus:outline-none focus:ring-2 focus:ring-[#1B4332]/20"
              />
              {fieldErrors.date && (
                <p className="mt-1 text-xs text-red-600">{fieldErrors.date}</p>
              )}
            </div>
          </div>

          {/* Student Selector (only for Attendance & Individual Student Update) */}
          {activeCategory.studentMode === 'required' && (
            <div>
              <label
                htmlFor="msg-student"
                className="block text-sm font-medium text-[#252525] mb-1.5"
              >
                Student <span className="text-red-600">*</span>
              </label>
              {loadingStudents ? (
                <div className="inline-flex items-center gap-2 text-xs text-[#647067] py-2">
                  <Loader2 className="w-4 h-4 animate-spin text-[#1B4332]" aria-hidden="true" />
                  <span>Loading students...</span>
                </div>
              ) : (
                <select
                  id="msg-student"
                  value={studentId}
                  disabled={!classId || students.length === 0}
                  onChange={(e) => handleStudentChange(e.target.value)}
                  className="w-full rounded-lg border border-[#E5E0D5] bg-white px-3 py-2 text-sm text-[#252525] focus:border-[#1B4332] focus:outline-none focus:ring-2 focus:ring-[#1B4332]/20 disabled:bg-[#F2EFE9]"
                >
                  <option value="">
                    {!classId
                      ? 'Select a class first...'
                      : students.length === 0
                        ? 'No active students in this class'
                        : 'Select student...'}
                  </option>
                  {students.map((s) => (
                    <option key={s.id} value={s.id}>
                      {s.rollNumber}. {s.fullName}
                    </option>
                  ))}
                </select>
              )}
              {studentsError && (
                <p className="mt-1 text-xs text-red-600">{studentsError}</p>
              )}
              {fieldErrors.studentId && (
                <p className="mt-1 text-xs text-red-600">{fieldErrors.studentId}</p>
              )}
            </div>
          )}

          {/* Category-specific fields */}
          {category === 'homework' && (
            <div className="space-y-4 pt-3 border-t border-[#E5E0D5]">
              <div>
                <label
                  htmlFor="msg-homework"
                  className="block text-sm font-medium text-[#252525] mb-1.5"
                >
                  Homework Details <span className="text-red-600">*</span>
                </label>
                <textarea
                  id="msg-homework"
                  rows={3}
                  value={fields.homeworkDetails}
                  onChange={(e) => updateField('homeworkDetails', e.target.value)}
                  placeholder="Enter homework tasks or page numbers..."
                  className="w-full rounded-lg border border-[#E5E0D5] px-3 py-2 text-sm text-[#252525] placeholder:text-[#647067]/70 focus:border-[#1B4332] focus:outline-none focus:ring-2 focus:ring-[#1B4332]/20"
                />
                {fieldErrors.homeworkDetails && (
                  <p className="mt-1 text-xs text-red-600">
                    {fieldErrors.homeworkDetails}
                  </p>
                )}
              </div>

              <div>
                <label
                  htmlFor="msg-hw-topics"
                  className="block text-sm font-medium text-[#252525] mb-1.5"
                >
                  Topics Covered{' '}
                  <span className="text-xs font-normal text-[#647067]">
                    (Optional)
                  </span>
                </label>
                <input
                  id="msg-hw-topics"
                  type="text"
                  value={fields.topicsCovered}
                  onChange={(e) => updateField('topicsCovered', e.target.value)}
                  placeholder="e.g., Addition of 2-digit numbers"
                  className="w-full rounded-lg border border-[#E5E0D5] px-3 py-2 text-sm text-[#252525] placeholder:text-[#647067]/70 focus:border-[#1B4332] focus:outline-none focus:ring-2 focus:ring-[#1B4332]/20"
                />
              </div>

              <div>
                <label
                  htmlFor="msg-due-note"
                  className="block text-sm font-medium text-[#252525] mb-1.5"
                >
                  Due Date / Submission Reminder{' '}
                  <span className="text-xs font-normal text-[#647067]">
                    (Optional)
                  </span>
                </label>
                <input
                  id="msg-due-note"
                  type="text"
                  value={fields.dueNote}
                  onChange={(e) => updateField('dueNote', e.target.value)}
                  placeholder="e.g., Please submit notebook tomorrow"
                  className="w-full rounded-lg border border-[#E5E0D5] px-3 py-2 text-sm text-[#252525] placeholder:text-[#647067]/70 focus:border-[#1B4332] focus:outline-none focus:ring-2 focus:ring-[#1B4332]/20"
                />
              </div>
            </div>
          )}

          {category === 'attendance' && (
            <div className="space-y-4 pt-3 border-t border-[#E5E0D5]">
              <div>
                <span className="block text-sm font-medium text-[#252525] mb-1.5">
                  Attendance Status <span className="text-red-600">*</span>
                </span>
                <div className="flex items-center gap-3">
                  <label className="inline-flex items-center gap-2 text-sm text-[#252525] cursor-pointer">
                    <input
                      type="radio"
                      name="attendanceStatus"
                      value="absent"
                      checked={fields.attendanceStatus === 'absent'}
                      onChange={(e) =>
                        updateField('attendanceStatus', e.target.value)
                      }
                      className="text-[#1B4332] focus:ring-[#1B4332]"
                    />
                    <span>Absent</span>
                  </label>
                  <label className="inline-flex items-center gap-2 text-sm text-[#252525] cursor-pointer">
                    <input
                      type="radio"
                      name="attendanceStatus"
                      value="present"
                      checked={fields.attendanceStatus === 'present'}
                      onChange={(e) =>
                        updateField('attendanceStatus', e.target.value)
                      }
                      className="text-[#1B4332] focus:ring-[#1B4332]"
                    />
                    <span>Present</span>
                  </label>
                </div>
                {fieldErrors.attendanceStatus && (
                  <p className="mt-1 text-xs text-red-600">
                    {fieldErrors.attendanceStatus}
                  </p>
                )}
              </div>

              <div>
                <label
                  htmlFor="msg-followup"
                  className="block text-sm font-medium text-[#252525] mb-1.5"
                >
                  Follow-up Wording{' '}
                  <span className="text-xs font-normal text-[#647067]">
                    (Optional)
                  </span>
                </label>
                <textarea
                  id="msg-followup"
                  rows={2}
                  value={fields.followUpNote}
                  onChange={(e) => updateField('followUpNote', e.target.value)}
                  placeholder="Optional note, e.g., Please send a leave note when the student returns."
                  className="w-full rounded-lg border border-[#E5E0D5] px-3 py-2 text-sm text-[#252525] placeholder:text-[#647067]/70 focus:border-[#1B4332] focus:outline-none focus:ring-2 focus:ring-[#1B4332]/20"
                />
              </div>
            </div>
          )}

          {category === 'activities' && (
            <div className="space-y-4 pt-3 border-t border-[#E5E0D5]">
              <div>
                <label
                  htmlFor="msg-activities"
                  className="block text-sm font-medium text-[#252525] mb-1.5"
                >
                  Activities Summary <span className="text-red-600">*</span>
                </label>
                <textarea
                  id="msg-activities"
                  rows={3}
                  value={fields.activitiesSummary}
                  onChange={(e) =>
                    updateField('activitiesSummary', e.target.value)
                  }
                  placeholder="Describe classroom activities conducted today..."
                  className="w-full rounded-lg border border-[#E5E0D5] px-3 py-2 text-sm text-[#252525] placeholder:text-[#647067]/70 focus:border-[#1B4332] focus:outline-none focus:ring-2 focus:ring-[#1B4332]/20"
                />
                {fieldErrors.activitiesSummary && (
                  <p className="mt-1 text-xs text-red-600">
                    {fieldErrors.activitiesSummary}
                  </p>
                )}
              </div>

              <div>
                <label
                  htmlFor="msg-act-topics"
                  className="block text-sm font-medium text-[#252525] mb-1.5"
                >
                  Topics Covered{' '}
                  <span className="text-xs font-normal text-[#647067]">
                    (Optional)
                  </span>
                </label>
                <input
                  id="msg-act-topics"
                  type="text"
                  value={fields.topicsCovered}
                  onChange={(e) => updateField('topicsCovered', e.target.value)}
                  placeholder="Optional topics covered"
                  className="w-full rounded-lg border border-[#E5E0D5] px-3 py-2 text-sm text-[#252525] placeholder:text-[#647067]/70 focus:border-[#1B4332] focus:outline-none focus:ring-2 focus:ring-[#1B4332]/20"
                />
              </div>
            </div>
          )}

          {category === 'announcement' && (
            <div className="space-y-4 pt-3 border-t border-[#E5E0D5]">
              <div>
                <label
                  htmlFor="msg-ann-title"
                  className="block text-sm font-medium text-[#252525] mb-1.5"
                >
                  Announcement Subject <span className="text-red-600">*</span>
                </label>
                <input
                  id="msg-ann-title"
                  type="text"
                  value={fields.announcementTitle}
                  onChange={(e) =>
                    updateField('announcementTitle', e.target.value)
                  }
                  placeholder="e.g., Parent-Teacher Meeting"
                  className="w-full rounded-lg border border-[#E5E0D5] px-3 py-2 text-sm text-[#252525] placeholder:text-[#647067]/70 focus:border-[#1B4332] focus:outline-none focus:ring-2 focus:ring-[#1B4332]/20"
                />
                {fieldErrors.announcementTitle && (
                  <p className="mt-1 text-xs text-red-600">
                    {fieldErrors.announcementTitle}
                  </p>
                )}
              </div>

              <div>
                <label
                  htmlFor="msg-ann-time"
                  className="block text-sm font-medium text-[#252525] mb-1.5"
                >
                  Event Time{' '}
                  <span className="text-xs font-normal text-[#647067]">
                    (Optional)
                  </span>
                </label>
                <input
                  id="msg-ann-time"
                  type="text"
                  value={fields.eventTime}
                  onChange={(e) => updateField('eventTime', e.target.value)}
                  placeholder="e.g., 10:00 AM to 12:00 PM"
                  className="w-full rounded-lg border border-[#E5E0D5] px-3 py-2 text-sm text-[#252525] placeholder:text-[#647067]/70 focus:border-[#1B4332] focus:outline-none focus:ring-2 focus:ring-[#1B4332]/20"
                />
              </div>

              <div>
                <label
                  htmlFor="msg-ann-body"
                  className="block text-sm font-medium text-[#252525] mb-1.5"
                >
                  Announcement Message <span className="text-red-600">*</span>
                </label>
                <textarea
                  id="msg-ann-body"
                  rows={3}
                  value={fields.announcementBody}
                  onChange={(e) =>
                    updateField('announcementBody', e.target.value)
                  }
                  placeholder="Enter the announcement details..."
                  className="w-full rounded-lg border border-[#E5E0D5] px-3 py-2 text-sm text-[#252525] placeholder:text-[#647067]/70 focus:border-[#1B4332] focus:outline-none focus:ring-2 focus:ring-[#1B4332]/20"
                />
                {fieldErrors.announcementBody && (
                  <p className="mt-1 text-xs text-red-600">
                    {fieldErrors.announcementBody}
                  </p>
                )}
              </div>
            </div>
          )}

          {category === 'student_update' && (
            <div className="space-y-4 pt-3 border-t border-[#E5E0D5]">
              <div>
                <label
                  htmlFor="msg-student-update"
                  className="block text-sm font-medium text-[#252525] mb-1.5"
                >
                  Update Message <span className="text-red-600">*</span>
                </label>
                <textarea
                  id="msg-student-update"
                  rows={3}
                  value={fields.studentUpdate}
                  onChange={(e) => updateField('studentUpdate', e.target.value)}
                  placeholder="Write a clear update for the selected student's parent..."
                  className="w-full rounded-lg border border-[#E5E0D5] px-3 py-2 text-sm text-[#252525] placeholder:text-[#647067]/70 focus:border-[#1B4332] focus:outline-none focus:ring-2 focus:ring-[#1B4332]/20"
                />
                {fieldErrors.studentUpdate && (
                  <p className="mt-1 text-xs text-red-600">
                    {fieldErrors.studentUpdate}
                  </p>
                )}
              </div>
            </div>
          )}

          <div className="pt-3 border-t border-[#E5E0D5] flex flex-wrap items-center justify-between gap-3">
            <button
              type="button"
              onClick={handleClearClick}
              className="inline-flex items-center gap-1.5 rounded-lg border border-[#E5E0D5] bg-white px-3.5 py-2 text-sm font-medium text-[#252525] hover:bg-[#F2EFE9]"
            >
              <RotateCcw className="w-4 h-4" aria-hidden="true" />
              <span>Clear / Reset</span>
            </button>

            <button
              type="button"
              onClick={handleGenerateClick}
              className="inline-flex items-center gap-2 rounded-lg bg-[#1B4332] px-4 py-2 text-sm font-medium text-white hover:bg-[#143326] transition-colors"
            >
              <Sparkles className="w-4 h-4" aria-hidden="true" />
              <span>
                {messageText.trim() ? 'Regenerate Message' : 'Generate Message'}
              </span>
            </button>
          </div>
        </div>

        {/* Right column: Editable Message Preview & Copy */}
        <div className="lg:col-span-6 bg-white rounded-xl border border-[#E5E0D5] p-5 shadow-xs space-y-4">
          <div className="flex items-center justify-between gap-2">
            <div>
              <h2 className="text-base font-semibold text-[#252525]">
                Editable Message Preview
              </h2>
              <p className="text-xs text-[#647067] mt-0.5">
                Review, customize, and add your sign-off before copying.
              </p>
            </div>
            {hasManualEdits && (
              <span className="inline-flex items-center rounded-full bg-amber-50 border border-amber-200 px-2.5 py-0.5 text-xs font-medium text-amber-800">
                Edited
              </span>
            )}
          </div>

          {pendingConfirm && (
            <div
              role="alert"
              className="rounded-lg border border-amber-200 bg-amber-50 p-3.5 text-xs sm:text-sm text-amber-900 space-y-2.5"
            >
              <div className="flex items-start gap-2">
                <AlertTriangle
                  className="w-4 h-4 text-amber-700 shrink-0 mt-0.5"
                  aria-hidden="true"
                />
                <p>
                  {pendingConfirm === 'regenerate'
                    ? 'You have manually edited the message. Replace your edits with a newly generated message?'
                    : pendingConfirm === 'prefill'
                      ? 'You have manually edited the message. Apply the selected daily log prefill and replace your edits?'
                      : 'You have manually edited the message. Clear all inputs and discard your edits?'}
                </p>
              </div>
              <div className="flex items-center gap-2 justify-end">
                <button
                  type="button"
                  onClick={() => {
                    setPendingConfirm(null);
                    setPendingPrefillLogId('');
                  }}
                  className="rounded-md border border-amber-300 bg-white px-3 py-1.5 text-xs font-medium text-amber-900 hover:bg-amber-100"
                >
                  Keep My Edits
                </button>
                <button
                  type="button"
                  onClick={
                    pendingConfirm === 'regenerate'
                      ? runGeneration
                      : pendingConfirm === 'prefill'
                        ? () => applyLogPrefill(pendingPrefillLogId, true)
                        : executeClear
                  }
                  className="rounded-md bg-amber-700 px-3 py-1.5 text-xs font-medium text-white hover:bg-amber-800"
                >
                  {pendingConfirm === 'regenerate'
                    ? 'Replace Message'
                    : pendingConfirm === 'prefill'
                      ? 'Apply Prefill'
                      : 'Clear Everything'}
                </button>
              </div>
            </div>
          )}

          <div>
            <label htmlFor="msg-preview" className="sr-only">
              Generated parent message
            </label>
            <textarea
              id="msg-preview"
              rows={12}
              value={messageText}
              onChange={(e) => {
                setMessageText(e.target.value);
                setHasManualEdits(true);
                setCopyFeedback(null);
              }}
              placeholder="Fill in the fields on the left and click 'Generate Message' to preview and edit your message here..."
              className="w-full rounded-lg border border-[#E5E0D5] px-3.5 py-2.5 text-sm text-[#252525] leading-relaxed placeholder:text-[#647067]/70 focus:border-[#1B4332] focus:outline-none focus:ring-2 focus:ring-[#1B4332]/20"
            />
          </div>

          {copyFeedback && (
            <div
              role={copyFeedback.type === 'error' ? 'alert' : 'status'}
              className={`rounded-lg border px-3.5 py-2.5 text-xs sm:text-sm flex items-center gap-2 ${
                copyFeedback.type === 'success'
                  ? 'border-emerald-200 bg-emerald-50 text-emerald-800'
                  : 'border-red-200 bg-red-50 text-red-700'
              }`}
            >
              {copyFeedback.type === 'success' && (
                <Check className="w-4 h-4 shrink-0" aria-hidden="true" />
              )}
              <span>{copyFeedback.text}</span>
            </div>
          )}

          <div className="flex items-center justify-end">
            <button
              type="button"
              disabled={!messageText.trim()}
              onClick={handleCopyClick}
              className="inline-flex items-center gap-2 rounded-lg bg-emerald-700 px-4 py-2 text-sm font-medium text-white hover:bg-emerald-800 disabled:opacity-50 disabled:cursor-not-allowed transition-colors"
            >
              <Copy className="w-4 h-4" aria-hidden="true" />
              <span>Copy Message</span>
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
