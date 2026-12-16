import { useEffect, useMemo, useState } from 'react';
import {
  CheckCircle2,
  Info,
  Loader2,
  Plus,
  Save,
  Send,
  Trash2,
  X,
  XCircle,
} from 'lucide-react';
import StatusBadge from '../StatusBadge';
import VoiceMicButton from './VoiceMicButton';
import { getTeacherStudents } from '../../services/studentService';
import { mergeDraftAttendance } from '../../utils/attendanceMerge';
import { appendRecognizedText } from '../../utils/speechText';
import { useSpeechRecognition } from '../../hooks/useSpeechRecognition';

function getTodayDateString() {
  const now = new Date();
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, '0');
  const d = String(now.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

export default function DailyLogForm({
  assignedClasses = [],
  existingLog = null,
  onSave,
  onCancel,
}) {
  const isExisting = Boolean(existingLog);
  const isReadOnly = Boolean(
    existingLog && existingLog.status !== 'draft'
  );

  const [classId, setClassId] = useState(
    existingLog?.classId || assignedClasses[0]?.id || ''
  );
  const [logDate, setLogDate] = useState(
    existingLog?.logDate || getTodayDateString()
  );
  const [topicsTaught, setTopicsTaught] = useState(
    existingLog?.topicsTaught || ''
  );
  const [activities, setActivities] = useState(existingLog?.activities || '');
  const [homework, setHomework] = useState(existingLog?.homework || '');
  const [notes, setNotes] = useState(existingLog?.notes || '');

  const [students, setStudents] = useState([]);
  const [attendanceMap, setAttendanceMap] = useState({});
  const [observations, setObservations] = useState(
    existingLog?.observations?.map((o) => ({
      studentId: o.studentId,
      fullName: o.fullName,
      rollNumber: o.rollNumber,
      observationText: o.observationText,
    })) || []
  );

  const [loadingStudents, setLoadingStudents] = useState(false);
  const [studentsError, setStudentsError] = useState('');

  const [obsStudentId, setObsStudentId] = useState('');
  const [obsText, setObsText] = useState('');

  const [isSubmitting, setIsSubmitting] = useState(false);
  const [submittingMode, setSubmittingMode] = useState('');
  const [formError, setFormError] = useState('');
  const [voiceLanguage, setVoiceLanguage] = useState('en-IN');

  const {
    isSupported: isVoiceSupported,
    isListening,
    activeField,
    interimTranscript,
    errorMessage: voiceError,
    startListening,
    stopListening,
    clearError: clearVoiceError,
  } = useSpeechRecognition({ language: voiceLanguage });

  useEffect(() => {
    if ((isReadOnly || isSubmitting) && isListening) {
      stopListening();
    }
  }, [isReadOnly, isSubmitting, isListening, stopListening]);

  function handleVoiceToggle(fieldKey, setter) {
    if (isReadOnly || isSubmitting || !isVoiceSupported) return;
    if (isListening && activeField === fieldKey) {
      stopListening();
      return;
    }
    startListening(fieldKey, (chunk) => {
      setter((prev) => appendRecognizedText(prev, chunk));
    });
  }

  function handleVoiceLanguageChange(nextLang) {
    if (isListening) {
      stopListening();
    }
    clearVoiceError();
    setVoiceLanguage(nextLang);
  }

  function renderInterimPreview(fieldKey) {
    if (!isListening || activeField !== fieldKey) return null;
    return (
      <p className="mt-1.5 text-xs text-[#1B4332] bg-[#E8F3EC] border border-[#2D6A4F]/25 rounded-md px-2.5 py-1.5">
        <span className="font-medium">Listening:</span>{' '}
        {interimTranscript || 'Speak now...'}
      </p>
    );
  }

  useEffect(() => {
    if (existingLog && existingLog.status !== 'draft') {
      const existingStudents = (existingLog.attendance || []).map((a) => ({
        id: a.studentId,
        fullName: a.fullName,
        admissionNumber: a.admissionNumber,
        rollNumber: a.rollNumber,
      }));
      setStudents(existingStudents);

      const map = {};
      for (const a of existingLog.attendance || []) {
        map[a.studentId] = a.status;
      }
      setAttendanceMap(map);
      return;
    }

    const targetClassId = existingLog ? existingLog.classId : classId;
    if (!targetClassId) {
      setStudents([]);
      setAttendanceMap({});
      return;
    }

    let cancelled = false;
    async function loadClassStudents() {
      setLoadingStudents(true);
      setStudentsError('');
      try {
        const list = await getTeacherStudents(targetClassId);
        if (cancelled) return;

        if (existingLog) {
          const merged = mergeDraftAttendance(list, existingLog.attendance || []);
          setStudents(merged.students);
          setAttendanceMap(merged.attendanceMap);
        } else {
          const merged = mergeDraftAttendance(list, []);
          setStudents(merged.students);
          setAttendanceMap(merged.attendanceMap);
          setObservations([]);
          setObsStudentId('');
        }
      } catch (err) {
        if (!cancelled) {
          setStudentsError(
            err?.message || 'Unable to load students for this class.'
          );
        }
      } finally {
        if (!cancelled) setLoadingStudents(false);
      }
    }

    loadClassStudents();
    return () => {
      cancelled = true;
    };
  }, [classId, existingLog]);

  const attendanceSummary = useMemo(() => {
    let present = 0;
    let absent = 0;
    for (const s of students) {
      if (attendanceMap[s.id] === 'absent') absent += 1;
      else present += 1;
    }
    return {
      total: students.length,
      present,
      absent,
    };
  }, [students, attendanceMap]);

  function handleSetAttendance(studentId, status) {
    if (isReadOnly) return;
    setAttendanceMap((prev) => ({ ...prev, [studentId]: status }));
  }

  function handleAddObservation() {
    if (isReadOnly) return;
    const cleanText = obsText.trim();
    if (!obsStudentId || !cleanText) return;

    const student = students.find((s) => s.id === obsStudentId);
    if (!student) return;

    setObservations((prev) => {
      const existingIdx = prev.findIndex((o) => o.studentId === obsStudentId);
      const entry = {
        studentId: student.id,
        fullName: student.fullName,
        rollNumber: student.rollNumber,
        observationText: cleanText,
      };
      if (existingIdx >= 0) {
        const next = [...prev];
        next[existingIdx] = entry;
        return next;
      }
      return [...prev, entry];
    });

    setObsStudentId('');
    setObsText('');
  }

  function handleRemoveObservation(studentId) {
    if (isReadOnly) return;
    setObservations((prev) => prev.filter((o) => o.studentId !== studentId));
  }

  async function handleSaveWithStatus(targetStatus) {
    if (isReadOnly) return;
    setFormError('');

    if (!classId) {
      setFormError('Please select a class.');
      return;
    }

    if (!logDate) {
      setFormError('Please select a log date.');
      return;
    }

    if (!topicsTaught.trim()) {
      setFormError('Topics taught is required.');
      return;
    }

    const attendancePayload = students.map((s) => ({
      studentId: s.id,
      status: attendanceMap[s.id] === 'absent' ? 'absent' : 'present',
    }));

    const observationsPayload = observations.map((o) => ({
      studentId: o.studentId,
      observationText: o.observationText,
    }));

    setIsSubmitting(true);
    setSubmittingMode(targetStatus);
    try {
      await onSave({
        existingLogId: existingLog?.id || null,
        classId,
        logDate,
        topicsTaught: topicsTaught.trim(),
        activities: activities.trim(),
        homework: homework.trim(),
        notes: notes.trim(),
        status: targetStatus,
        attendance: attendancePayload,
        observations: observationsPayload,
      });
    } catch (err) {
      setFormError(err?.message || 'Unable to save daily log.');
    } finally {
      setIsSubmitting(false);
      setSubmittingMode('');
    }
  }

  const availableObsStudents = students.filter(
    (s) => !observations.some((o) => o.studentId === s.id)
  );

  return (
    <div className="bg-white rounded-xl border border-[#E5E0D5] p-5 sm:p-6 shadow-xs space-y-6">
      {/* Form Header */}
      <div className="flex items-start justify-between gap-3">
        <div>
          <div className="flex items-center gap-2 flex-wrap">
            <h2 className="text-base font-semibold text-[#252525]">
              {isReadOnly
                ? 'View Daily Log'
                : isExisting
                  ? 'Edit Draft Daily Log'
                  : 'New Daily Log'}
            </h2>
            {existingLog && (
              <StatusBadge
                variant={
                  existingLog.status === 'reviewed'
                    ? 'emerald'
                    : existingLog.status === 'submitted'
                      ? 'blue'
                      : 'amber'
                }
              >
                {existingLog.status}
              </StatusBadge>
            )}
          </div>
          <p className="mt-0.5 text-xs text-[#647067]">
            {isReadOnly
              ? 'Submitted and reviewed logs are locked for editing.'
              : 'Record attendance, classroom topics, and student observations in English or Marathi.'}
          </p>
        </div>

        <button
          type="button"
          onClick={onCancel}
          className="p-1.5 rounded-lg text-[#647067] hover:text-[#252525] hover:bg-[#F2EFE9]"
          aria-label="Close daily log form"
        >
          <X className="w-4 h-4" aria-hidden="true" />
        </button>
      </div>

      {formError && (
        <div
          role="alert"
          className="rounded-lg border border-red-200 bg-red-50 px-3.5 py-2.5 text-sm text-red-700"
        >
          {formError}
        </div>
      )}

      {existingLog?.status === 'draft' && existingLog?.reopenedAt && (
        <div
          role="status"
          className="rounded-lg border border-amber-200 bg-amber-50 px-3.5 py-2.5 text-sm text-amber-900"
        >
          <p className="font-medium">Reopened for Correction</p>
          <p className="mt-0.5 text-xs text-amber-800">
            {existingLog.reopenReason
              ? `Admin note: ${existingLog.reopenReason}`
              : 'The administrator reopened this log for updates. Please review and resubmit.'}
          </p>
        </div>
      )}

      {/* Section 1: Basic Information */}
      <div className="space-y-3">
        <h3 className="text-xs font-semibold uppercase tracking-wider text-[#647067]">
          Basic Information
        </h3>
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div>
            <label
              htmlFor="log-class"
              className="block text-sm font-medium text-[#252525] mb-1.5"
            >
              Class <span className="text-red-600">*</span>
            </label>
            <select
              id="log-class"
              value={classId}
              disabled={isExisting || isReadOnly || isSubmitting}
              onChange={(e) => setClassId(e.target.value)}
              className="w-full rounded-lg border border-[#E5E0D5] bg-white px-3 py-2 text-sm text-[#252525] focus:border-[#1B4332] focus:outline-none focus:ring-2 focus:ring-[#1B4332]/20 disabled:bg-[#F2EFE9]"
            >
              <option value="">Select assigned class...</option>
              {assignedClasses.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.name}
                  {c.section ? ` - ${c.section}` : ''} ({c.academicYear})
                </option>
              ))}
              {isExisting &&
                !assignedClasses.some((c) => c.id === existingLog.classId) && (
                  <option value={existingLog.classId}>
                    {existingLog.className}
                    {existingLog.classSection
                      ? ` - ${existingLog.classSection}`
                      : ''}
                  </option>
                )}
            </select>
          </div>

          <div>
            <label
              htmlFor="log-date"
              className="block text-sm font-medium text-[#252525] mb-1.5"
            >
              Date <span className="text-red-600">*</span>
            </label>
            <input
              id="log-date"
              type="date"
              required
              value={logDate}
              disabled={isExisting || isReadOnly || isSubmitting}
              onChange={(e) => setLogDate(e.target.value)}
              className="w-full rounded-lg border border-[#E5E0D5] px-3 py-2 text-sm text-[#252525] focus:border-[#1B4332] focus:outline-none focus:ring-2 focus:ring-[#1B4332]/20 disabled:bg-[#F2EFE9]"
            />
          </div>
        </div>
      </div>

      {/* Section 2: Attendance */}
      <div className="space-y-3 pt-4 border-t border-[#E5E0D5]">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h3 className="text-xs font-semibold uppercase tracking-wider text-[#647067]">
            Student Attendance
          </h3>
          <div className="flex items-center gap-3 text-xs font-medium">
            <span className="text-[#252525]">
              Total: <strong>{attendanceSummary.total}</strong>
            </span>
            <span className="text-emerald-700">
              Present: <strong>{attendanceSummary.present}</strong>
            </span>
            <span className="text-red-700">
              Absent: <strong>{attendanceSummary.absent}</strong>
            </span>
          </div>
        </div>

        {loadingStudents ? (
          <div className="py-5 text-center text-sm text-[#647067] inline-flex items-center justify-center gap-2 w-full">
            <Loader2 className="w-4 h-4 animate-spin text-[#1B4332]" aria-hidden="true" />
            <span>Loading students...</span>
          </div>
        ) : studentsError ? (
          <p className="text-sm text-red-600">{studentsError}</p>
        ) : students.length === 0 ? (
          <p className="text-sm text-[#647067] py-2">
            No active students found in this class.
          </p>
        ) : (
          <div className="border border-[#E5E0D5] rounded-lg divide-y divide-[#E5E0D5] max-h-72 overflow-y-auto">
            {students.map((s) => {
              const status = attendanceMap[s.id] || 'present';
              return (
                <div
                  key={s.id}
                  className="px-3.5 py-2.5 flex items-center justify-between gap-3 text-sm"
                >
                  <div className="min-w-0">
                    <span className="font-medium text-[#252525]">
                      {s.rollNumber}. {s.fullName}
                    </span>
                    <span className="ml-2 text-xs text-[#647067]">
                      ({s.admissionNumber})
                    </span>
                  </div>

                  <div className="inline-flex items-center gap-1.5 shrink-0">
                    <button
                      type="button"
                      disabled={isReadOnly || isSubmitting}
                      onClick={() => handleSetAttendance(s.id, 'present')}
                      className={`inline-flex items-center gap-1 rounded-md px-2.5 py-1 text-xs font-medium border transition-colors ${
                        status === 'present'
                          ? 'border-emerald-600 bg-emerald-50 text-emerald-800'
                          : 'border-[#E5E0D5] bg-white text-[#647067] hover:bg-[#F2EFE9]'
                      } disabled:opacity-70`}
                    >
                      <CheckCircle2 className="w-3.5 h-3.5" aria-hidden="true" />
                      <span>Present</span>
                    </button>

                    <button
                      type="button"
                      disabled={isReadOnly || isSubmitting}
                      onClick={() => handleSetAttendance(s.id, 'absent')}
                      className={`inline-flex items-center gap-1 rounded-md px-2.5 py-1 text-xs font-medium border transition-colors ${
                        status === 'absent'
                          ? 'border-red-600 bg-red-50 text-red-800'
                          : 'border-[#E5E0D5] bg-white text-[#647067] hover:bg-[#F2EFE9]'
                      } disabled:opacity-70`}
                    >
                      <XCircle className="w-3.5 h-3.5" aria-hidden="true" />
                      <span>Absent</span>
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>

      {/* Section 3: Classroom Details */}
      <div className="space-y-4 pt-4 border-t border-[#E5E0D5]">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <h3 className="text-xs font-semibold uppercase tracking-wider text-[#647067]">
            Classroom Details (English / Marathi)
          </h3>

          {!isReadOnly && (
            <div className="flex items-center gap-2">
              <label
                htmlFor="voice-language-select"
                className="text-xs font-medium text-[#647067]"
              >
                Voice Language:
              </label>
              <select
                id="voice-language-select"
                value={voiceLanguage}
                disabled={!isVoiceSupported || isSubmitting}
                onChange={(e) => handleVoiceLanguageChange(e.target.value)}
                className="rounded-lg border border-[#E5E0D5] bg-white px-2.5 py-1 text-xs text-[#252525] focus:border-[#1B4332] focus:outline-none focus:ring-2 focus:ring-[#1B4332]/20 disabled:bg-[#F2EFE9]"
              >
                <option value="en-IN">English (India)</option>
                <option value="mr-IN">Marathi (India)</option>
              </select>
            </div>
          )}
        </div>

        {!isReadOnly && (
          <div
            role="note"
            className="rounded-lg border border-amber-200 bg-amber-50/80 px-3.5 py-2.5 text-xs text-amber-900 flex items-start gap-2.5"
          >
            <Info className="w-4 h-4 text-amber-700 shrink-0 mt-0.5" aria-hidden="true" />
            <div className="space-y-1">
              <p className="leading-relaxed">
                Speech recognition is provided by your browser. Depending on the browser and its service configuration, audio may be processed by an external service. This feature is not guaranteed to work offline. Do not speak student information or confidential details unless your school has approved this processing.
              </p>
              {!isVoiceSupported && (
                <p className="text-amber-800 font-medium">
                  Voice input is not supported in this browser. You can continue typing normally.
                </p>
              )}
            </div>
          </div>
        )}

        {voiceError && !isReadOnly && (
          <div
            role="alert"
            className="rounded-lg border border-red-200 bg-red-50 px-3.5 py-2 text-xs text-red-700 flex items-center justify-between gap-2"
          >
            <span>{voiceError}</span>
            <button
              type="button"
              onClick={clearVoiceError}
              className="text-red-600 hover:text-red-800 font-medium shrink-0"
            >
              Dismiss
            </button>
          </div>
        )}

        <div>
          <div className="flex items-center justify-between gap-2 mb-1.5">
            <label
              htmlFor="log-topics"
              className="block text-sm font-medium text-[#252525]"
            >
              Topics Taught <span className="text-red-600">*</span>
            </label>
            {!isReadOnly && (
              <VoiceMicButton
                fieldLabel="Topics Taught"
                isActive={isListening && activeField === 'topicsTaught'}
                disabled={!isVoiceSupported || isSubmitting}
                onClick={() => handleVoiceToggle('topicsTaught', setTopicsTaught)}
              />
            )}
          </div>
          <textarea
            id="log-topics"
            rows={2}
            required
            disabled={isReadOnly || isSubmitting}
            value={topicsTaught}
            onChange={(e) => setTopicsTaught(e.target.value)}
            placeholder="Enter topics covered in class today..."
            className="w-full rounded-lg border border-[#E5E0D5] px-3 py-2 text-sm text-[#252525] placeholder:text-[#647067]/70 focus:border-[#1B4332] focus:outline-none focus:ring-2 focus:ring-[#1B4332]/20 disabled:bg-[#F2EFE9]"
          />
          {renderInterimPreview('topicsTaught')}
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div>
            <div className="flex items-center justify-between gap-2 mb-1.5">
              <label
                htmlFor="log-activities"
                className="block text-sm font-medium text-[#252525]"
              >
                Activities Conducted
              </label>
              {!isReadOnly && (
                <VoiceMicButton
                  fieldLabel="Activities Conducted"
                  isActive={isListening && activeField === 'activities'}
                  disabled={!isVoiceSupported || isSubmitting}
                  onClick={() => handleVoiceToggle('activities', setActivities)}
                />
              )}
            </div>
            <textarea
              id="log-activities"
              rows={2}
              disabled={isReadOnly || isSubmitting}
              value={activities}
              onChange={(e) => setActivities(e.target.value)}
              placeholder="Classroom activities, games, or group work..."
              className="w-full rounded-lg border border-[#E5E0D5] px-3 py-2 text-sm text-[#252525] placeholder:text-[#647067]/70 focus:border-[#1B4332] focus:outline-none focus:ring-2 focus:ring-[#1B4332]/20 disabled:bg-[#F2EFE9]"
            />
            {renderInterimPreview('activities')}
          </div>

          <div>
            <div className="flex items-center justify-between gap-2 mb-1.5">
              <label
                htmlFor="log-homework"
                className="block text-sm font-medium text-[#252525]"
              >
                Homework Assigned
              </label>
              {!isReadOnly && (
                <VoiceMicButton
                  fieldLabel="Homework Assigned"
                  isActive={isListening && activeField === 'homework'}
                  disabled={!isVoiceSupported || isSubmitting}
                  onClick={() => handleVoiceToggle('homework', setHomework)}
                />
              )}
            </div>
            <textarea
              id="log-homework"
              rows={2}
              disabled={isReadOnly || isSubmitting}
              value={homework}
              onChange={(e) => setHomework(e.target.value)}
              placeholder="Homework or practice tasks..."
              className="w-full rounded-lg border border-[#E5E0D5] px-3 py-2 text-sm text-[#252525] placeholder:text-[#647067]/70 focus:border-[#1B4332] focus:outline-none focus:ring-2 focus:ring-[#1B4332]/20 disabled:bg-[#F2EFE9]"
            />
            {renderInterimPreview('homework')}
          </div>
        </div>

        <div>
          <div className="flex items-center justify-between gap-2 mb-1.5">
            <label
              htmlFor="log-notes"
              className="block text-sm font-medium text-[#252525]"
            >
              General Classroom Notes
            </label>
            {!isReadOnly && (
              <VoiceMicButton
                fieldLabel="General Classroom Notes"
                isActive={isListening && activeField === 'notes'}
                disabled={!isVoiceSupported || isSubmitting}
                onClick={() => handleVoiceToggle('notes', setNotes)}
              />
            )}
          </div>
          <textarea
            id="log-notes"
            rows={2}
            disabled={isReadOnly || isSubmitting}
            value={notes}
            onChange={(e) => setNotes(e.target.value)}
            placeholder="General remarks or important class notes..."
            className="w-full rounded-lg border border-[#E5E0D5] px-3 py-2 text-sm text-[#252525] placeholder:text-[#647067]/70 focus:border-[#1B4332] focus:outline-none focus:ring-2 focus:ring-[#1B4332]/20 disabled:bg-[#F2EFE9]"
          />
          {renderInterimPreview('notes')}
        </div>
      </div>

      {/* Section 4: Individual Student Observations */}
      <div className="space-y-3 pt-4 border-t border-[#E5E0D5]">
        <h3 className="text-xs font-semibold uppercase tracking-wider text-[#647067]">
          Individual Student Observations (Optional)
        </h3>

        {!isReadOnly && students.length > 0 && (
          <div className="rounded-lg border border-[#E5E0D5] bg-[#F2EFE9]/70 p-3.5 space-y-3">
            <div className="grid grid-cols-1 sm:grid-cols-12 gap-3 items-start">
              <div className="sm:col-span-4">
                <select
                  aria-label="Select student for observation"
                  value={obsStudentId}
                  onChange={(e) => setObsStudentId(e.target.value)}
                  disabled={isSubmitting}
                  className="w-full rounded-lg border border-[#E5E0D5] bg-white px-3 py-2 text-sm text-[#252525] focus:border-[#1B4332] focus:outline-none focus:ring-2 focus:ring-[#1B4332]/20"
                >
                  <option value="">Select student...</option>
                  {availableObsStudents.map((s) => (
                    <option key={s.id} value={s.id}>
                      {s.rollNumber}. {s.fullName}
                    </option>
                  ))}
                </select>
              </div>

              <div className="sm:col-span-6">
                <div className="flex items-center gap-2">
                  <input
                    type="text"
                    aria-label="Observation note"
                    value={obsText}
                    onChange={(e) => setObsText(e.target.value)}
                    disabled={isSubmitting}
                    placeholder="Observation in English or Marathi..."
                    className="w-full rounded-lg border border-[#E5E0D5] bg-white px-3 py-2 text-sm text-[#252525] placeholder:text-[#647067]/70 focus:border-[#1B4332] focus:outline-none focus:ring-2 focus:ring-[#1B4332]/20"
                  />
                  <VoiceMicButton
                    fieldLabel="Observation Note"
                    isActive={isListening && activeField === 'obsText'}
                    disabled={!isVoiceSupported || isSubmitting}
                    onClick={() => handleVoiceToggle('obsText', setObsText)}
                  />
                </div>
                {renderInterimPreview('obsText')}
              </div>

              <div className="sm:col-span-2">
                <button
                  type="button"
                  disabled={!obsStudentId || !obsText.trim() || isSubmitting}
                  onClick={handleAddObservation}
                  className="w-full inline-flex items-center justify-center gap-1 rounded-lg border border-[#2D6A4F]/25 bg-[#E8F3EC] px-3 py-2 text-sm font-medium text-[#1B4332] hover:bg-[#D5EAD9] disabled:opacity-50"
                >
                  <Plus className="w-4 h-4" aria-hidden="true" />
                  <span>Add</span>
                </button>
              </div>
            </div>
          </div>
        )}

        {observations.length === 0 ? (
          <p className="text-xs text-[#647067]">
            No individual student observations added.
          </p>
        ) : (
          <div className="divide-y divide-[#E5E0D5] border border-[#E5E0D5] rounded-lg">
            {observations.map((obs) => (
              <div
                key={obs.studentId}
                className="p-3 flex items-start justify-between gap-3 text-sm"
              >
                <div className="min-w-0">
                  <p className="font-medium text-[#252525]">
                    {obs.rollNumber}. {obs.fullName}
                  </p>
                  <p className="text-[#647067] mt-0.5 whitespace-pre-wrap">
                    {obs.observationText}
                  </p>
                </div>
                {!isReadOnly && (
                  <button
                    type="button"
                    onClick={() => handleRemoveObservation(obs.studentId)}
                    className="p-1.5 text-[#647067] hover:text-red-600 rounded-lg shrink-0"
                    aria-label={`Remove observation for ${obs.fullName}`}
                  >
                    <Trash2 className="w-4 h-4" aria-hidden="true" />
                  </button>
                )}
              </div>
            ))}
          </div>
        )}
      </div>

      {/* Section 5: Actions */}
      <div className="pt-4 border-t border-[#E5E0D5] flex flex-wrap items-center justify-end gap-3">
        <button
          type="button"
          onClick={onCancel}
          disabled={isSubmitting}
          className="rounded-lg border border-[#E5E0D5] bg-white px-4 py-2 text-sm font-medium text-[#252525] hover:bg-[#F2EFE9] disabled:opacity-50"
        >
          {isReadOnly ? 'Back to Logs' : 'Cancel'}
        </button>

        {!isReadOnly && (
          <>
            <button
              type="button"
              disabled={isSubmitting}
              onClick={() => handleSaveWithStatus('draft')}
              className="inline-flex items-center gap-2 rounded-lg border border-[#E5E0D5] bg-white px-4 py-2 text-sm font-medium text-[#252525] hover:bg-[#F2EFE9] disabled:opacity-60"
            >
              {isSubmitting && submittingMode === 'draft' ? (
                <Loader2 className="w-4 h-4 animate-spin" aria-hidden="true" />
              ) : (
                <Save className="w-4 h-4" aria-hidden="true" />
              )}
              <span>Save Draft</span>
            </button>

            <button
              type="button"
              disabled={isSubmitting}
              onClick={() => handleSaveWithStatus('submitted')}
              className="inline-flex items-center gap-2 rounded-lg bg-[#1B4332] px-4 py-2 text-sm font-medium text-white hover:bg-[#143326] disabled:opacity-60 transition-colors"
            >
              {isSubmitting && submittingMode === 'submitted' ? (
                <Loader2 className="w-4 h-4 animate-spin" aria-hidden="true" />
              ) : (
                <Send className="w-4 h-4" aria-hidden="true" />
              )}
              <span>Submit Daily Log</span>
            </button>
          </>
        )}
      </div>
    </div>
  );
}
