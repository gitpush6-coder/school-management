import { useCallback, useEffect, useMemo, useState } from 'react';
import {
  AlertTriangle,
  CalendarX,
  Check,
  Clock,
  Eye,
  Loader2,
  Plus,
  RefreshCw,
  UserCheck,
  Users,
  X,
} from 'lucide-react';
import StatusBadge from '../StatusBadge';
import { getTeachers } from '../../services/teacherService';
import { getTimetableSlots } from '../../services/timetableService';
import {
  cancelAbsence,
  cancelSubstitute,
  confirmSubstitute,
  createAbsence,
  getAbsenceById,
  getAbsences,
  getSubstituteSuggestions,
  getSubstitutes,
} from '../../services/substituteService';
import {
  deriveUtcWeekday,
  formatAbsenceTypeLabel,
  formatClassLabel,
  formatWeekdayLabel,
  validateAbsenceForm,
} from '../../utils/substituteHelpers';

const INITIAL_CREATE_FORM = {
  teacherUid: '',
  absenceDate: '',
  absenceType: 'full_day',
  slotIds: [],
  reason: '',
};

export default function AdminAbsencesPanel() {
  const [teachers, setTeachers] = useState([]);
  const activeTeachers = useMemo(
    () => teachers.filter((t) => t.isActive === true),
    [teachers]
  );

  // Absence list state
  const [absences, setAbsences] = useState([]);
  const [loadingAbsences, setLoadingAbsences] = useState(true);
  const [absencesError, setAbsencesError] = useState('');
  const [absDateFilter, setAbsDateFilter] = useState('');
  const [absTeacherFilter, setAbsTeacherFilter] = useState('');
  const [absStatusFilter, setAbsStatusFilter] = useState('');

  // Create absence form state
  const [showCreateForm, setShowCreateForm] = useState(false);
  const [form, setForm] = useState(INITIAL_CREATE_FORM);
  const [formError, setFormError] = useState('');
  const [isCreating, setIsCreating] = useState(false);
  const [teacherDaySlots, setTeacherDaySlots] = useState([]);
  const [loadingDaySlots, setLoadingDaySlots] = useState(false);
  const [daySlotsError, setDaySlotsError] = useState('');

  // Global feedback
  const [feedback, setFeedback] = useState(null);

  // Absence detail & suggestions state
  const [selectedAbsenceId, setSelectedAbsenceId] = useState('');
  const [detailData, setDetailData] = useState(null);
  const [loadingDetail, setLoadingDetail] = useState(false);
  const [detailError, setDetailError] = useState('');

  const [suggestions, setSuggestions] = useState(null);
  const [loadingSuggestions, setLoadingSuggestions] = useState(false);
  const [suggestionsError, setSuggestionsError] = useState('');

  // Selected candidate per slotId
  const [selectedSubBySlot, setSelectedSubBySlot] = useState({});
  const [confirmingSlotId, setConfirmingSlotId] = useState('');
  const [confirmError, setConfirmError] = useState('');

  // Cascade cancel absence confirmation
  const [confirmingCancelAbsence, setConfirmingCancelAbsence] = useState(false);
  const [isCancellingAbsence, setIsCancellingAbsence] = useState(false);

  // Substitute assignments list state
  const [substitutes, setSubstitutes] = useState([]);
  const [loadingSubstitutes, setLoadingSubstitutes] = useState(true);
  const [substitutesError, setSubstitutesError] = useState('');
  const [subDateFilter, setSubDateFilter] = useState('');
  const [subTeacherFilter, setSubTeacherFilter] = useState('');
  const [subStatusFilter, setSubStatusFilter] = useState('');

  // Individual substitute cancellation
  const [pendingCancelSub, setPendingCancelSub] = useState(null);
  const [cancellingSubId, setCancellingSubId] = useState('');

  const loadTeachers = useCallback(async () => {
    try {
      const list = await getTeachers();
      setTeachers(list || []);
    } catch {
      // Handled gracefully if empty
    }
  }, []);

  const loadAbsences = useCallback(async () => {
    setLoadingAbsences(true);
    setAbsencesError('');
    try {
      const list = await getAbsences({
        date: absDateFilter,
        teacherUid: absTeacherFilter,
        status: absStatusFilter,
      });
      setAbsences(list);
    } catch (err) {
      setAbsencesError(err?.message || 'Unable to load absences.');
    } finally {
      setLoadingAbsences(false);
    }
  }, [absDateFilter, absTeacherFilter, absStatusFilter]);

  const loadSubstitutes = useCallback(async () => {
    setLoadingSubstitutes(true);
    setSubstitutesError('');
    try {
      const list = await getSubstitutes({
        date: subDateFilter,
        substituteTeacherUid: subTeacherFilter,
        status: subStatusFilter,
      });
      setSubstitutes(list);
    } catch (err) {
      setSubstitutesError(
        err?.message || 'Unable to load substitute assignments.'
      );
    } finally {
      setLoadingSubstitutes(false);
    }
  }, [subDateFilter, subTeacherFilter, subStatusFilter]);

  useEffect(() => {
    loadTeachers();
  }, [loadTeachers]);

  useEffect(() => {
    loadAbsences();
  }, [loadAbsences]);

  useEffect(() => {
    loadSubstitutes();
  }, [loadSubstitutes]);

  const dateInfo = useMemo(
    () => (form.absenceDate ? deriveUtcWeekday(form.absenceDate) : null),
    [form.absenceDate]
  );

  // Load teacher's active timetable slots for the derived weekday when creating an absence
  useEffect(() => {
    if (!showCreateForm || !form.teacherUid || !dateInfo?.valid) {
      setTeacherDaySlots([]);
      setDaySlotsError('');
      setLoadingDaySlots(false);
      return;
    }

    let cancelled = false;
    async function fetchSlots() {
      setLoadingDaySlots(true);
      setDaySlotsError('');
      try {
        const list = await getTimetableSlots({
          teacherUid: form.teacherUid,
          dayOfWeek: dateInfo.dayOfWeek,
          isActive: true,
        });
        if (!cancelled) {
          setTeacherDaySlots(list || []);
        }
      } catch (err) {
        if (!cancelled) {
          setTeacherDaySlots([]);
          setDaySlotsError(
            err?.message || 'Unable to load teacher timetable slots.'
          );
        }
      } finally {
        if (!cancelled) setLoadingDaySlots(false);
      }
    }

    fetchSlots();
    return () => {
      cancelled = true;
    };
  }, [showCreateForm, form.teacherUid, dateInfo?.valid, dateInfo?.dayOfWeek]);

  const loadAbsenceDetail = useCallback(async (absenceId, loadSug = true) => {
    if (!absenceId) return;
    setSelectedAbsenceId(absenceId);
    setLoadingDetail(true);
    setDetailError('');
    setConfirmingCancelAbsence(false);
    setConfirmError('');

    try {
      const data = await getAbsenceById(absenceId);
      setDetailData(data);

      if (loadSug && data?.absence?.status === 'active') {
        setLoadingSuggestions(true);
        setSuggestionsError('');
        try {
          const sug = await getSubstituteSuggestions(absenceId);
          setSuggestions(sug);
        } catch (sugErr) {
          setSuggestions(null);
          setSuggestionsError(
            sugErr?.message || 'Unable to load substitute suggestions.'
          );
        } finally {
          setLoadingSuggestions(false);
        }
      } else {
        setSuggestions(null);
        setSuggestionsError('');
      }
    } catch (err) {
      setDetailData(null);
      setDetailError(err?.message || 'Unable to load absence details.');
    } finally {
      setLoadingDetail(false);
    }
  }, []);

  async function reloadSuggestionsOnly(absenceId) {
    setLoadingSuggestions(true);
    setSuggestionsError('');
    try {
      const sug = await getSubstituteSuggestions(absenceId);
      setSuggestions(sug);
    } catch (err) {
      setSuggestionsError(
        err?.message || 'Unable to load substitute suggestions.'
      );
    } finally {
      setLoadingSuggestions(false);
    }
  }

  function handleSlotCheckboxToggle(slotId) {
    setForm((prev) => {
      const exists = prev.slotIds.includes(slotId);
      const nextIds = exists
        ? prev.slotIds.filter((id) => id !== slotId)
        : [...prev.slotIds, slotId];
      return { ...prev, slotIds: nextIds };
    });
    setFormError('');
  }

  async function handleCreateAbsence(e) {
    e.preventDefault();
    if (isCreating) return;
    setFormError('');

    const check = validateAbsenceForm(form);
    if (!check.valid) {
      const firstErr = Object.values(check.errors)[0];
      setFormError(firstErr || 'Please fix the highlighted form errors.');
      return;
    }

    setIsCreating(true);
    try {
      const payload = {
        teacherUid: form.teacherUid,
        absenceDate: form.absenceDate,
        absenceType: form.absenceType,
        reason: form.reason.trim(),
      };
      if (
        form.absenceType === 'half_day' ||
        form.absenceType === 'period_specific'
      ) {
        payload.slotIds = form.slotIds;
      }

      const created = await createAbsence(payload);
      setShowCreateForm(false);
      setForm(INITIAL_CREATE_FORM);
      setFeedback({
        type: 'success',
        message: 'Teacher absence recorded successfully.',
      });
      await loadAbsences();
      if (created?.id) {
        await loadAbsenceDetail(created.id, true);
      }
    } catch (err) {
      setFormError(err?.message || 'Unable to create absence record.');
    } finally {
      setIsCreating(false);
    }
  }

  async function handleConfirmCancelAbsence() {
    if (!selectedAbsenceId || isCancellingAbsence) return;
    setIsCancellingAbsence(true);
    setDetailError('');
    setFeedback(null);

    try {
      const res = await cancelAbsence(selectedAbsenceId);
      setConfirmingCancelAbsence(false);
      setFeedback({
        type: 'success',
        message: `Absence cancelled (${res.cancelledSubstitutesCount} linked substitute assignment(s) cancelled).`,
      });
      await Promise.all([
        loadAbsences(),
        loadSubstitutes(),
        loadAbsenceDetail(selectedAbsenceId, false),
      ]);
    } catch (err) {
      setConfirmingCancelAbsence(false);
      setDetailError(err?.message || 'Unable to cancel absence.');
    } finally {
      setIsCancellingAbsence(false);
    }
  }

  async function handleConfirmSubstitute(slotId) {
    const candidateUid = selectedSubBySlot[slotId];
    if (!selectedAbsenceId || !slotId || !candidateUid || confirmingSlotId) {
      return;
    }

    setConfirmingSlotId(slotId);
    setConfirmError('');
    setFeedback(null);

    try {
      await confirmSubstitute({
        absenceId: selectedAbsenceId,
        slotId,
        substituteTeacherUid: candidateUid,
      });
      setSelectedSubBySlot((prev) => ({ ...prev, [slotId]: '' }));
      setFeedback({
        type: 'success',
        message: 'Substitute assignment confirmed successfully.',
      });
      await Promise.all([
        loadAbsenceDetail(selectedAbsenceId, true),
        loadSubstitutes(),
      ]);
    } catch (err) {
      const msg = err?.message || 'Unable to confirm substitute assignment.';
      if (err?.status === 409) {
        setConfirmError(
          `Availability or eligibility has changed: ${msg} Suggestions have been refreshed.`
        );
        await reloadSuggestionsOnly(selectedAbsenceId);
      } else {
        setConfirmError(msg);
      }
    } finally {
      setConfirmingSlotId('');
    }
  }

  async function handleConfirmCancelSubstitute() {
    if (!pendingCancelSub || cancellingSubId) return;
    const sub = pendingCancelSub;
    setCancellingSubId(sub.id);
    setFeedback(null);

    try {
      await cancelSubstitute(sub.id);
      setPendingCancelSub(null);
      setFeedback({
        type: 'success',
        message: 'Substitute assignment cancelled.',
      });
      const refreshes = [loadSubstitutes()];
      if (selectedAbsenceId && selectedAbsenceId === sub.absenceId) {
        refreshes.push(loadAbsenceDetail(selectedAbsenceId, true));
      }
      await Promise.all(refreshes);
    } catch (err) {
      setPendingCancelSub(null);
      setFeedback({
        type: 'error',
        message: err?.message || 'Unable to cancel substitute assignment.',
      });
    } finally {
      setCancellingSubId('');
    }
  }

  const isPartialType =
    form.absenceType === 'half_day' || form.absenceType === 'period_specific';

  const uncoveredSlotsCount = useMemo(
    () =>
      (suggestions?.slots || []).filter((s) => !s.alreadyCovered).length,
    [suggestions]
  );

  return (
    <div className="space-y-6">
      {feedback && (
        <div
          role={feedback.type === 'error' ? 'alert' : 'status'}
          className={`rounded-xl border px-4 py-3 text-sm ${
            feedback.type === 'success'
              ? 'border-emerald-200 bg-emerald-50 text-emerald-800'
              : 'border-red-200 bg-red-50 text-red-700'
          }`}
        >
          {feedback.message}
        </div>
      )}

      {/* Top Actions Bar */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-base font-semibold text-[#252525]">
            Teacher Absences
          </h2>
          <p className="text-xs text-[#647067]">
            Record full-day, half-day, or period-specific absences and assign eligible substitutes.
          </p>
        </div>

        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => {
              loadAbsences();
              loadSubstitutes();
            }}
            disabled={loadingAbsences || loadingSubstitutes}
            className="inline-flex items-center gap-1.5 rounded-lg border border-[#E5E0D5] bg-white px-3 py-2 text-sm font-medium text-[#252525] hover:bg-[#F2EFE9] disabled:opacity-50"
          >
            <RefreshCw className="w-4 h-4" aria-hidden="true" />
            <span>Refresh</span>
          </button>
          <button
            type="button"
            onClick={() => {
              setForm(INITIAL_CREATE_FORM);
              setFormError('');
              setShowCreateForm((v) => !v);
            }}
            className="inline-flex items-center gap-2 rounded-lg bg-[#1B4332] px-4 py-2 text-sm font-medium text-white hover:bg-[#143326] transition-colors"
          >
            <Plus className="w-4 h-4" aria-hidden="true" />
            <span>Record Absence</span>
          </button>
        </div>
      </div>

      {/* Create Absence Form */}
      {showCreateForm && (
        <form
          onSubmit={handleCreateAbsence}
          className="bg-white rounded-xl border border-[#E5E0D5] p-5 sm:p-6 shadow-xs space-y-5"
        >
          <div className="flex items-center justify-between gap-2">
            <div>
              <h3 className="text-base font-semibold text-[#252525]">
                Record Teacher Absence
              </h3>
              <p className="text-xs text-[#647067] mt-0.5">
                Working days are Mondayâ€“Saturday. Half-day and period-specific absences require exact timetable periods.
              </p>
            </div>
            <button
              type="button"
              disabled={isCreating}
              onClick={() => setShowCreateForm(false)}
              aria-label="Close record absence form"
              className="p-1.5 rounded-lg text-[#647067] hover:text-[#252525] hover:bg-[#F2EFE9]"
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

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            <div>
              <label
                htmlFor="abs-teacher"
                className="block text-sm font-medium text-[#252525] mb-1.5"
              >
                Teacher <span className="text-red-600">*</span>
              </label>
              <select
                id="abs-teacher"
                value={form.teacherUid}
                disabled={isCreating}
                onChange={(e) =>
                  setForm((prev) => ({
                    ...prev,
                    teacherUid: e.target.value,
                    slotIds: [],
                  }))
                }
                className="w-full rounded-lg border border-[#E5E0D5] bg-white px-3 py-2 text-sm text-[#252525] focus:border-[#1B4332] focus:outline-none focus:ring-2 focus:ring-[#1B4332]/20 disabled:bg-[#F2EFE9]"
              >
                <option value="">Select active teacher...</option>
                {activeTeachers.map((t) => (
                  <option key={t.uid} value={t.uid}>
                    {t.displayName}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label
                htmlFor="abs-date"
                className="block text-sm font-medium text-[#252525] mb-1.5"
              >
                Absence Date <span className="text-red-600">*</span>
              </label>
              <input
                id="abs-date"
                type="date"
                required
                value={form.absenceDate}
                disabled={isCreating}
                onChange={(e) =>
                  setForm((prev) => ({
                    ...prev,
                    absenceDate: e.target.value,
                    slotIds: [],
                  }))
                }
                className="w-full rounded-lg border border-[#E5E0D5] px-3 py-2 text-sm text-[#252525] focus:border-[#1B4332] focus:outline-none focus:ring-2 focus:ring-[#1B4332]/20 disabled:bg-[#F2EFE9]"
              />
              {dateInfo && !dateInfo.valid && (
                <p role="alert" className="mt-1 text-xs text-red-600">
                  {dateInfo.error}
                </p>
              )}
              {dateInfo?.valid && (
                <p className="mt-1 text-xs text-[#647067]">
                  Weekday: {formatWeekdayLabel(dateInfo.dayOfWeek)}
                </p>
              )}
            </div>

            <div>
              <label
                htmlFor="abs-type"
                className="block text-sm font-medium text-[#252525] mb-1.5"
              >
                Absence Type <span className="text-red-600">*</span>
              </label>
              <select
                id="abs-type"
                value={form.absenceType}
                disabled={isCreating}
                onChange={(e) =>
                  setForm((prev) => ({
                    ...prev,
                    absenceType: e.target.value,
                    slotIds: [],
                  }))
                }
                className="w-full rounded-lg border border-[#E5E0D5] bg-white px-3 py-2 text-sm text-[#252525] focus:border-[#1B4332] focus:outline-none focus:ring-2 focus:ring-[#1B4332]/20 disabled:bg-[#F2EFE9]"
              >
                <option value="full_day">Full Day</option>
                <option value="half_day">Half Day (Select Periods)</option>
                <option value="period_specific">Period Specific (Select Periods)</option>
              </select>
            </div>
          </div>

          {/* Teacher's active timetable slots for the derived weekday */}
          {form.teacherUid && dateInfo?.valid && (
            <div className="rounded-lg border border-[#E5E0D5] bg-[#F2EFE9]/70 p-4 space-y-3">
              <div className="flex items-center justify-between gap-2">
                <span className="text-xs font-semibold uppercase tracking-wider text-[#647067]">
                  {isPartialType
                    ? 'Select Exact Affected Timetable Periods *'
                    : `Scheduled Periods on ${formatWeekdayLabel(dateInfo.dayOfWeek)}`}
                </span>
                {loadingDaySlots && (
                  <span className="inline-flex items-center gap-1 text-xs text-[#1B4332]">
                    <Loader2 className="w-3.5 h-3.5 animate-spin" aria-hidden="true" />
                    Loading periods...
                  </span>
                )}
              </div>

              {daySlotsError ? (
                <p className="text-xs text-red-600">{daySlotsError}</p>
              ) : !loadingDaySlots && teacherDaySlots.length === 0 ? (
                <p className="text-xs text-[#647067]">
                  {isPartialType
                    ? 'No active timetable slots found for this teacher on this weekday. Select Full Day if you still need to record an absence.'
                    : 'No active timetable slots scheduled for this teacher on this weekday. Full-day absence can still be recorded.'}
                </p>
              ) : (
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                  {teacherDaySlots.map((slot) => {
                    const checked = form.slotIds.includes(slot.id);
                    return (
                      <label
                        key={slot.id}
                        className={`flex items-start gap-2.5 rounded-lg border p-3 text-xs bg-white ${
                          isPartialType ? 'cursor-pointer hover:border-[#2D6A4F]/50' : ''
                        } ${
                          checked ? 'border-[#1B4332] ring-1 ring-[#1B4332]/20' : 'border-[#E5E0D5]'
                        }`}
                      >
                        {isPartialType && (
                          <input
                            type="checkbox"
                            checked={checked}
                            disabled={isCreating}
                            onChange={() => handleSlotCheckboxToggle(slot.id)}
                            className="mt-0.5 rounded border-[#E5E0D5] text-[#1B4332] focus:ring-[#1B4332]"
                          />
                        )}
                        <div className="min-w-0 space-y-0.5">
                          <p className="font-semibold text-[#252525]">
                            {slot.startTime} â€“ {slot.endTime} â€¢ {slot.subject}
                          </p>
                          <p className="text-[#647067]">
                            {formatClassLabel(slot.className, slot.classSection)}
                          </p>
                        </div>
                      </label>
                    );
                  })}
                </div>
              )}
            </div>
          )}

          <div>
            <label
              htmlFor="abs-reason"
              className="block text-sm font-medium text-[#252525] mb-1.5"
            >
              Private Reason{' '}
              <span className="text-xs font-normal text-[#647067]">
                (Optional, visible to Admin only)
              </span>
            </label>
            <input
              id="abs-reason"
              type="text"
              value={form.reason}
              disabled={isCreating}
              onChange={(e) =>
                setForm((prev) => ({ ...prev, reason: e.target.value }))
              }
              placeholder="Optional internal note for Admin records..."
              className="w-full rounded-lg border border-[#E5E0D5] px-3 py-2 text-sm text-[#252525] placeholder:text-[#647067]/70 focus:border-[#1B4332] focus:outline-none focus:ring-2 focus:ring-[#1B4332]/20 disabled:bg-[#F2EFE9]"
            />
          </div>

          <div className="flex items-center justify-end gap-3 pt-2 border-t border-[#E5E0D5]">
            <button
              type="button"
              disabled={isCreating}
              onClick={() => setShowCreateForm(false)}
              className="rounded-lg border border-[#E5E0D5] bg-white px-4 py-2 text-sm font-medium text-[#252525] hover:bg-[#F2EFE9]"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={
                isCreating ||
                (isPartialType && form.slotIds.length === 0)
              }
              className="inline-flex items-center gap-2 rounded-lg bg-[#1B4332] px-4 py-2 text-sm font-medium text-white hover:bg-[#143326] disabled:opacity-50 disabled:cursor-not-allowed"
            >
              {isCreating && (
                <Loader2 className="w-4 h-4 animate-spin" aria-hidden="true" />
              )}
              <span>Save Absence</span>
            </button>
          </div>
        </form>
      )}

      {/* Absence Filters */}
      <div className="bg-white rounded-xl border border-[#E5E0D5] p-4 shadow-xs">
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
          <div>
            <label
              htmlFor="abs-filter-date"
              className="block text-xs font-medium text-[#647067] mb-1"
            >
              Filter by Date
            </label>
            <input
              id="abs-filter-date"
              type="date"
              value={absDateFilter}
              onChange={(e) => setAbsDateFilter(e.target.value)}
              className="w-full rounded-lg border border-[#E5E0D5] px-3 py-2 text-sm text-[#252525] focus:border-[#1B4332] focus:outline-none focus:ring-2 focus:ring-[#1B4332]/20"
            />
          </div>
          <div>
            <label
              htmlFor="abs-filter-teacher"
              className="block text-xs font-medium text-[#647067] mb-1"
            >
              Filter by Teacher
            </label>
            <select
              id="abs-filter-teacher"
              value={absTeacherFilter}
              onChange={(e) => setAbsTeacherFilter(e.target.value)}
              className="w-full rounded-lg border border-[#E5E0D5] bg-white px-3 py-2 text-sm text-[#252525] focus:border-[#1B4332] focus:outline-none focus:ring-2 focus:ring-[#1B4332]/20"
            >
              <option value="">All Teachers</option>
              {teachers.map((t) => (
                <option key={t.uid} value={t.uid}>
                  {t.displayName}
                </option>
              ))}
            </select>
          </div>
          <div>
            <label
              htmlFor="abs-filter-status"
              className="block text-xs font-medium text-[#647067] mb-1"
            >
              Filter by Status
            </label>
            <select
              id="abs-filter-status"
              value={absStatusFilter}
              onChange={(e) => setAbsStatusFilter(e.target.value)}
              className="w-full rounded-lg border border-[#E5E0D5] bg-white px-3 py-2 text-sm text-[#252525] focus:border-[#1B4332] focus:outline-none focus:ring-2 focus:ring-[#1B4332]/20"
            >
              <option value="">All Statuses</option>
              <option value="active">Active</option>
              <option value="cancelled">Cancelled</option>
            </select>
          </div>
        </div>
      </div>

      {/* Absences List */}
      {loadingAbsences ? (
        <div className="bg-white rounded-xl border border-[#E5E0D5] p-8 text-center shadow-xs">
          <div className="inline-flex items-center gap-2 text-sm text-[#647067]">
            <Loader2 className="w-4 h-4 animate-spin text-[#1B4332]" aria-hidden="true" />
            <span>Loading absences...</span>
          </div>
        </div>
      ) : absencesError ? (
        <div
          role="alert"
          className="bg-white rounded-xl border border-red-200 p-6 text-center shadow-xs"
        >
          <p className="text-sm text-red-700">{absencesError}</p>
          <button
            type="button"
            onClick={loadAbsences}
            className="mt-3 inline-flex items-center gap-1.5 rounded-lg border border-[#E5E0D5] bg-white px-3.5 py-1.5 text-sm font-medium text-[#252525] hover:bg-[#F2EFE9]"
          >
            <RefreshCw className="w-4 h-4" aria-hidden="true" />
            <span>Retry</span>
          </button>
        </div>
      ) : absences.length === 0 ? (
        <div className="bg-white rounded-xl border border-[#E5E0D5] p-8 text-center shadow-xs">
          <CalendarX className="w-6 h-6 text-[#647067] mx-auto mb-2" aria-hidden="true" />
          <p className="text-sm font-medium text-[#252525]">No absence records found</p>
          <p className="text-xs text-[#647067] mt-1">
            Adjust filters or use Record Absence to log a teacher absence.
          </p>
        </div>
      ) : (
        <div className="bg-white rounded-xl border border-[#E5E0D5] shadow-xs overflow-hidden">
          <div className="divide-y divide-[#E5E0D5]">
            {absences.map((abs) => (
              <div
                key={abs.id}
                className={`p-4 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 ${
                  selectedAbsenceId === abs.id ? 'bg-[#E8F3EC]/50' : ''
                }`}
              >
                <div className="space-y-1 min-w-0">
                  <div className="flex items-center gap-2 flex-wrap">
                    <span className="text-sm font-semibold text-[#252525]">
                      {abs.teacherName || 'Teacher'}
                    </span>
                    <StatusBadge
                      variant={abs.status === 'active' ? 'emerald' : 'slate'}
                    >
                      {abs.status === 'active' ? 'Active' : 'Cancelled'}
                    </StatusBadge>
                    <StatusBadge variant="blue">
                      {formatAbsenceTypeLabel(abs.absenceType)}
                    </StatusBadge>
                  </div>
                  <p className="text-xs text-[#647067]">
                    {abs.absenceDate} ({formatWeekdayLabel(abs.dayOfWeek)}) â€¢{' '}
                    {abs.slotIds?.length || 0} affected{' '}
                    {(abs.slotIds?.length || 0) === 1 ? 'period' : 'periods'}
                  </p>
                  {abs.reason && (
                    <p className="text-xs text-[#647067]">
                      Private note: {abs.reason}
                    </p>
                  )}
                </div>

                <button
                  type="button"
                  onClick={() => loadAbsenceDetail(abs.id, true)}
                  className="inline-flex items-center gap-1.5 rounded-lg border border-[#E5E0D5] bg-white px-3 py-1.5 text-xs font-medium text-[#252525] hover:bg-[#F2EFE9] shrink-0 self-start sm:self-center"
                >
                  <Eye className="w-3.5 h-3.5" aria-hidden="true" />
                  <span>View / Manage</span>
                </button>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Selected Absence Detail + Suggestions & Confirmation */}
      {selectedAbsenceId && (
        <section className="bg-white rounded-xl border border-[#E5E0D5] p-5 sm:p-6 shadow-xs space-y-5">
          <div className="flex items-start justify-between gap-3">
            <div>
              <h3 className="text-base font-semibold text-[#252525]">
                Absence Detail & Substitute Matching
              </h3>
              <p className="text-xs text-[#647067] mt-0.5">
                Review affected periods, inspect eligible substitutes, and confirm coverage explicitly.
              </p>
            </div>
            <div className="flex items-center gap-2">
              <button
                type="button"
                disabled={loadingDetail}
                onClick={() => loadAbsenceDetail(selectedAbsenceId, true)}
                className="inline-flex items-center gap-1.5 rounded-lg border border-[#E5E0D5] bg-white px-3 py-1.5 text-xs font-medium text-[#252525] hover:bg-[#F2EFE9] disabled:opacity-50"
              >
                <RefreshCw className="w-3.5 h-3.5" aria-hidden="true" />
                <span>Refresh</span>
              </button>
              <button
                type="button"
                aria-label="Close absence detail"
                onClick={() => {
                  setSelectedAbsenceId('');
                  setDetailData(null);
                  setSuggestions(null);
                }}
                className="p-1.5 rounded-lg text-[#647067] hover:text-[#252525] hover:bg-[#F2EFE9]"
              >
                <X className="w-4 h-4" aria-hidden="true" />
              </button>
            </div>
          </div>

          {loadingDetail ? (
            <div className="py-6 text-center text-sm text-[#647067] inline-flex items-center justify-center gap-2 w-full">
              <Loader2 className="w-4 h-4 animate-spin text-[#1B4332]" aria-hidden="true" />
              <span>Loading absence details...</span>
            </div>
          ) : detailError ? (
            <div
              role="alert"
              className="rounded-lg border border-red-200 bg-red-50 px-3.5 py-2.5 text-sm text-red-700"
            >
              {detailError}
            </div>
          ) : detailData?.absence ? (
            <div className="space-y-5">
              <div className="rounded-lg border border-[#E5E0D5] bg-[#F2EFE9]/70 p-4 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
                <div className="space-y-1 text-sm">
                  <div className="flex items-center gap-2 flex-wrap">
                    <span className="font-semibold text-[#252525]">
                      {detailData.absence.teacherName}
                    </span>
                    <StatusBadge
                      variant={
                        detailData.absence.status === 'active'
                          ? 'emerald'
                          : 'slate'
                      }
                    >
                      {detailData.absence.status}
                    </StatusBadge>
                    <StatusBadge variant="blue">
                      {formatAbsenceTypeLabel(detailData.absence.absenceType)}
                    </StatusBadge>
                  </div>
                  <p className="text-xs text-[#647067]">
                    {detailData.absence.absenceDate} (
                    {formatWeekdayLabel(detailData.absence.dayOfWeek)})
                  </p>
                  {detailData.absence.reason && (
                    <p className="text-xs text-[#647067]">
                      Private reason: {detailData.absence.reason}
                    </p>
                  )}
                </div>

                {detailData.absence.status === 'active' &&
                  !confirmingCancelAbsence && (
                    <button
                      type="button"
                      onClick={() => setConfirmingCancelAbsence(true)}
                      className="rounded-lg border border-red-300 bg-white px-3 py-1.5 text-xs font-medium text-red-700 hover:bg-red-50 shrink-0 self-start sm:self-center"
                    >
                      Cancel Absence
                    </button>
                  )}
              </div>

              {confirmingCancelAbsence && (
                <div
                  role="alert"
                  className="rounded-lg border border-amber-300 bg-amber-50 p-4 text-xs sm:text-sm text-amber-900 space-y-3"
                >
                  <div className="flex items-start gap-2">
                    <AlertTriangle
                      className="w-4 h-4 text-amber-700 shrink-0 mt-0.5"
                      aria-hidden="true"
                    />
                    <p className="font-medium">
                      Canceling this absence will also cancel all confirmed substitute assignments linked to it.
                    </p>
                  </div>
                  <div className="flex items-center justify-end gap-2">
                    <button
                      type="button"
                      disabled={isCancellingAbsence}
                      onClick={() => setConfirmingCancelAbsence(false)}
                      className="rounded-lg border border-amber-300 bg-white px-3 py-1.5 text-xs font-medium text-amber-900 hover:bg-amber-100"
                    >
                      Keep Absence
                    </button>
                    <button
                      type="button"
                      disabled={isCancellingAbsence}
                      onClick={handleConfirmCancelAbsence}
                      className="inline-flex items-center gap-1.5 rounded-lg bg-red-700 px-3 py-1.5 text-xs font-medium text-white hover:bg-red-800 disabled:opacity-50"
                    >
                      {isCancellingAbsence && (
                        <Loader2 className="w-3.5 h-3.5 animate-spin" aria-hidden="true" />
                      )}
                      <span>Confirm Cancel Absence</span>
                    </button>
                  </div>
                </div>
              )}

              {confirmError && (
                <div
                  role="alert"
                  className="rounded-lg border border-red-200 bg-red-50 px-3.5 py-2.5 text-sm text-red-700"
                >
                  {confirmError}
                </div>
              )}

              {/* Suggestions & Per-Period Confirmation (Active Absence Only) */}
              {detailData.absence.status === 'active' && (
                <div className="space-y-3">
                  <div className="flex items-center justify-between gap-2">
                    <h4 className="text-xs font-semibold uppercase tracking-wider text-[#647067]">
                      Affected Periods & Substitute Suggestions
                    </h4>
                    {loadingSuggestions && (
                      <span className="inline-flex items-center gap-1 text-xs text-[#1B4332]">
                        <Loader2 className="w-3.5 h-3.5 animate-spin" aria-hidden="true" />
                        Finding eligible substitutes...
                      </span>
                    )}
                  </div>

                  {suggestionsError && (
                    <div
                      role="alert"
                      className="rounded-lg border border-red-200 bg-red-50 px-3.5 py-2 text-xs text-red-700"
                    >
                      {suggestionsError}
                    </div>
                  )}

                  {suggestions && uncoveredSlotsCount > 1 && (
                    <div className="rounded-lg border border-[#2D6A4F]/25 bg-[#E8F3EC]/70 p-3 text-xs text-[#1B4332]">
                      <span className="font-semibold inline-flex items-center gap-1.5">
                        <Users className="w-3.5 h-3.5" aria-hidden="true" />
                        Teachers eligible for all affected periods:
                      </span>{' '}
                      {suggestions.allPeriodsEligibleTeachers?.length > 0
                        ? suggestions.allPeriodsEligibleTeachers
                            .map((t) => t.displayName)
                            .join(', ')
                        : 'No single teacher is eligible for every affected period.'}
                    </div>
                  )}

                  {suggestions?.slots?.length === 0 ? (
                    <p className="text-xs text-[#647067]">
                      No active timetable periods are affected by this absence.
                    </p>
                  ) : (
                    <div className="divide-y divide-[#E5E0D5] border border-[#E5E0D5] rounded-lg">
                      {(suggestions?.slots || []).map((slot) => {
                        const confirmedSub = (
                          detailData.substitutes || []
                        ).find(
                          (s) =>
                            s.slotId === slot.slotId && s.status === 'confirmed'
                        );
                        const selectedUid = selectedSubBySlot[slot.slotId] || '';

                        return (
                          <div
                            key={slot.slotId}
                            className="p-4 flex flex-col lg:flex-row lg:items-center lg:justify-between gap-3"
                          >
                            <div className="space-y-1">
                              <div className="flex items-center gap-2 flex-wrap">
                                <span className="inline-flex items-center gap-1 text-xs font-semibold text-[#1B4332] bg-[#E8F3EC] border border-[#2D6A4F]/25 rounded-md px-2 py-0.5">
                                  <Clock className="w-3 h-3" aria-hidden="true" />
                                  {slot.startTime} â€“ {slot.endTime}
                                </span>
                                <span className="text-sm font-semibold text-[#252525]">
                                  {slot.subject}
                                </span>
                                <span className="text-xs text-[#647067]">
                                  ({formatClassLabel(slot.className, slot.classSection)})
                                </span>
                              </div>
                            </div>

                            {slot.alreadyCovered || confirmedSub ? (
                              <div className="flex items-center gap-2">
                                <StatusBadge variant="emerald">
                                  <span className="inline-flex items-center gap-1">
                                    <Check className="w-3 h-3" aria-hidden="true" />
                                    Covered by{' '}
                                    {confirmedSub?.substituteTeacherName ||
                                      'Confirmed Substitute'}
                                  </span>
                                </StatusBadge>
                              </div>
                            ) : slot.eligibleCandidates.length === 0 ? (
                              <p className="text-xs text-amber-800 bg-amber-50 border border-amber-200 rounded-md px-2.5 py-1.5">
                                No eligible assigned teacher available for this period.
                              </p>
                            ) : (
                              <div className="flex flex-col sm:flex-row sm:items-center gap-2">
                                <select
                                  aria-label={`Select substitute for ${slot.subject} (${slot.startTime}â€“${slot.endTime})`}
                                  value={selectedUid}
                                  disabled={Boolean(confirmingSlotId)}
                                  onChange={(e) =>
                                    setSelectedSubBySlot((prev) => ({
                                      ...prev,
                                      [slot.slotId]: e.target.value,
                                    }))
                                  }
                                  className="rounded-lg border border-[#E5E0D5] bg-white px-3 py-1.5 text-xs text-[#252525] focus:border-[#1B4332] focus:outline-none focus:ring-2 focus:ring-[#1B4332]/20"
                                >
                                  <option value="">Select eligible teacher...</option>
                                  {slot.eligibleCandidates.map((cand) => (
                                    <option key={cand.uid} value={cand.uid}>
                                      {cand.displayName}
                                    </option>
                                  ))}
                                </select>
                                <button
                                  type="button"
                                  disabled={
                                    !selectedUid || Boolean(confirmingSlotId)
                                  }
                                  onClick={() =>
                                    handleConfirmSubstitute(slot.slotId)
                                  }
                                  className="inline-flex items-center justify-center gap-1.5 rounded-lg bg-emerald-700 px-3 py-1.5 text-xs font-medium text-white hover:bg-emerald-800 disabled:opacity-50 disabled:cursor-not-allowed shrink-0"
                                >
                                  {confirmingSlotId === slot.slotId ? (
                                    <Loader2 className="w-3.5 h-3.5 animate-spin" aria-hidden="true" />
                                  ) : (
                                    <UserCheck className="w-3.5 h-3.5" aria-hidden="true" />
                                  )}
                                  <span>Confirm Substitute</span>
                                </button>
                              </div>
                            )}
                          </div>
                        );
                      })}
                    </div>
                  )}
                </div>
              )}

              {/* Linked Substitute Assignments History */}
              <div className="space-y-2">
                <h4 className="text-xs font-semibold uppercase tracking-wider text-[#647067]">
                  Linked Substitute Assignments
                </h4>
                {detailData.substitutes?.length > 0 ? (
                  <div className="divide-y divide-[#E5E0D5] border border-[#E5E0D5] rounded-lg text-xs">
                    {detailData.substitutes.map((sub) => (
                      <div
                        key={sub.id}
                        className="p-3 flex flex-wrap items-center justify-between gap-2"
                      >
                        <div>
                          <span className="font-semibold text-[#252525]">
                            {sub.startTime} â€“ {sub.endTime} â€¢ {sub.subject}
                          </span>{' '}
                          <span className="text-[#647067]">
                            ({formatClassLabel(sub.className, sub.classSection)}) â†’{' '}
                            {sub.substituteTeacherName}
                          </span>
                        </div>
                        <StatusBadge
                          variant={sub.status === 'confirmed' ? 'emerald' : 'slate'}
                        >
                          {sub.status}
                        </StatusBadge>
                      </div>
                    ))}
                  </div>
                ) : (
                  <p className="text-xs text-[#647067]">
                    No substitute assignments linked to this absence yet.
                  </p>
                )}
              </div>
            </div>
          ) : null}
        </section>
      )}

      {/* Substitute Assignments Management Section */}
      <div className="pt-4 border-t border-[#E5E0D5] space-y-4">
        <div>
          <h2 className="text-base font-semibold text-[#252525]">
            Substitute Assignments
          </h2>
          <p className="text-xs text-[#647067]">
            View confirmed or cancelled substitute cover assignments across dates.
          </p>
        </div>

        {pendingCancelSub && (
          <div
            role="alert"
            className="rounded-xl border border-amber-200 bg-amber-50 p-4 text-xs sm:text-sm text-amber-900 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3"
          >
            <div className="flex items-start gap-2">
              <AlertTriangle
                className="w-4 h-4 text-amber-700 shrink-0 mt-0.5"
                aria-hidden="true"
              />
              <p>
                Cancel substitute assignment for {pendingCancelSub.substituteTeacherName}{' '}
                ({pendingCancelSub.subject}, {pendingCancelSub.absenceDate}{' '}
                {pendingCancelSub.startTime}â€“{pendingCancelSub.endTime})?
              </p>
            </div>
            <div className="flex items-center gap-2 justify-end shrink-0">
              <button
                type="button"
                disabled={Boolean(cancellingSubId)}
                onClick={() => setPendingCancelSub(null)}
                className="rounded-lg border border-amber-300 bg-white px-3 py-1.5 text-xs font-medium text-amber-900 hover:bg-amber-100"
              >
                Keep Assignment
              </button>
              <button
                type="button"
                disabled={Boolean(cancellingSubId)}
                onClick={handleConfirmCancelSubstitute}
                className="inline-flex items-center gap-1.5 rounded-lg bg-red-700 px-3 py-1.5 text-xs font-medium text-white hover:bg-red-800 disabled:opacity-50"
              >
                {cancellingSubId === pendingCancelSub.id && (
                  <Loader2 className="w-3.5 h-3.5 animate-spin" aria-hidden="true" />
                )}
                <span>Confirm Cancel</span>
              </button>
            </div>
          </div>
        )}

        <div className="bg-white rounded-xl border border-[#E5E0D5] p-4 shadow-xs">
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <div>
              <label
                htmlFor="sub-filter-date"
                className="block text-xs font-medium text-[#647067] mb-1"
              >
                Filter by Date
              </label>
              <input
                id="sub-filter-date"
                type="date"
                value={subDateFilter}
                onChange={(e) => setSubDateFilter(e.target.value)}
                className="w-full rounded-lg border border-[#E5E0D5] px-3 py-2 text-sm text-[#252525] focus:border-[#1B4332] focus:outline-none focus:ring-2 focus:ring-[#1B4332]/20"
              />
            </div>
            <div>
              <label
                htmlFor="sub-filter-teacher"
                className="block text-xs font-medium text-[#647067] mb-1"
              >
                Filter by Substitute Teacher
              </label>
              <select
                id="sub-filter-teacher"
                value={subTeacherFilter}
                onChange={(e) => setSubTeacherFilter(e.target.value)}
                className="w-full rounded-lg border border-[#E5E0D5] bg-white px-3 py-2 text-sm text-[#252525] focus:border-[#1B4332] focus:outline-none focus:ring-2 focus:ring-[#1B4332]/20"
              >
                <option value="">All Teachers</option>
                {teachers.map((t) => (
                  <option key={t.uid} value={t.uid}>
                    {t.displayName}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label
                htmlFor="sub-filter-status"
                className="block text-xs font-medium text-[#647067] mb-1"
              >
                Filter by Status
              </label>
              <select
                id="sub-filter-status"
                value={subStatusFilter}
                onChange={(e) => setSubStatusFilter(e.target.value)}
                className="w-full rounded-lg border border-[#E5E0D5] bg-white px-3 py-2 text-sm text-[#252525] focus:border-[#1B4332] focus:outline-none focus:ring-2 focus:ring-[#1B4332]/20"
              >
                <option value="">All Statuses</option>
                <option value="confirmed">Confirmed</option>
                <option value="cancelled">Cancelled</option>
              </select>
            </div>
          </div>
        </div>

        {loadingSubstitutes ? (
          <div className="bg-white rounded-xl border border-[#E5E0D5] p-8 text-center shadow-xs">
            <div className="inline-flex items-center gap-2 text-sm text-[#647067]">
              <Loader2 className="w-4 h-4 animate-spin text-[#1B4332]" aria-hidden="true" />
              <span>Loading substitute assignments...</span>
            </div>
          </div>
        ) : substitutesError ? (
          <div
            role="alert"
            className="bg-white rounded-xl border border-red-200 p-6 text-center shadow-xs"
          >
            <p className="text-sm text-red-700">{substitutesError}</p>
            <button
              type="button"
              onClick={loadSubstitutes}
              className="mt-3 inline-flex items-center gap-1.5 rounded-lg border border-[#E5E0D5] bg-white px-3.5 py-1.5 text-sm font-medium text-[#252525] hover:bg-[#F2EFE9]"
            >
              <RefreshCw className="w-4 h-4" aria-hidden="true" />
              <span>Retry</span>
            </button>
          </div>
        ) : substitutes.length === 0 ? (
          <div className="bg-white rounded-xl border border-[#E5E0D5] p-8 text-center shadow-xs">
            <p className="text-sm font-medium text-[#252525]">
              No substitute assignments found
            </p>
            <p className="text-xs text-[#647067] mt-1">
              Confirmed and cancelled cover assignments will appear here.
            </p>
          </div>
        ) : (
          <div className="bg-white rounded-xl border border-[#E5E0D5] shadow-xs overflow-hidden divide-y divide-[#E5E0D5]">
            {substitutes.map((sub) => (
              <div
                key={sub.id}
                className="p-4 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3"
              >
                <div className="space-y-1 min-w-0">
                  <div className="flex items-center gap-2 flex-wrap">
                    <span className="text-sm font-semibold text-[#252525]">
                      {sub.substituteTeacherName || 'Substitute'}
                    </span>
                    <StatusBadge
                      variant={sub.status === 'confirmed' ? 'emerald' : 'slate'}
                    >
                      {sub.status === 'confirmed' ? 'Confirmed' : 'Cancelled'}
                    </StatusBadge>
                  </div>
                  <p className="text-xs text-[#647067]">
                    {sub.absenceDate} â€¢ {sub.startTime} â€“ {sub.endTime} â€¢{' '}
                    {sub.subject} ({formatClassLabel(sub.className, sub.classSection)})
                  </p>
                  <p className="text-xs text-[#647067]">
                    Covering for: {sub.originalTeacherName || 'Original Teacher'}
                  </p>
                </div>

                {sub.status === 'confirmed' && (
                  <button
                    type="button"
                    disabled={Boolean(cancellingSubId)}
                    onClick={() => setPendingCancelSub(sub)}
                    className="rounded-lg border border-red-200 bg-white px-3 py-1.5 text-xs font-medium text-red-700 hover:bg-red-50 disabled:opacity-50 shrink-0 self-start sm:self-center"
                  >
                    Cancel Cover
                  </button>
                )}
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
