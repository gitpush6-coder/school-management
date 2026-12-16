import { useCallback, useEffect, useMemo, useState } from 'react';
import {
  AlertTriangle,
  CalendarDays,
  Clock,
  Edit2,
  Loader2,
  Plus,
  Power,
  RefreshCw,
  X,
} from 'lucide-react';
import PageHeader from '../components/PageHeader';
import StatusBadge from '../components/StatusBadge';
import AdminAbsencesPanel from '../components/timetable/AdminAbsencesPanel';
import { getClasses, getClassAssignments } from '../services/classService';
import { getTeachers } from '../services/teacherService';
import {
  TIMETABLE_WEEKDAYS,
  createTimetableSlot,
  getTimetableSlots,
  updateTimetableSlot,
  updateTimetableSlotStatus,
} from '../services/timetableService';

const INITIAL_FORM = {
  classId: '',
  teacherUid: '',
  dayOfWeek: 'monday',
  startTime: '',
  endTime: '',
  subject: '',
};

function formatClassName(name, section) {
  return section ? `${name} - ${section}` : name || '';
}

export default function TimetablePage() {
  const [activeTab, setActiveTab] = useState('timetable');
  const [slots, setSlots] = useState([]);
  const [classes, setClasses] = useState([]);
  const [teachers, setTeachers] = useState([]);

  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState('');
  const [feedback, setFeedback] = useState(null);

  // Filters
  const [classFilter, setClassFilter] = useState('');
  const [teacherFilter, setTeacherFilter] = useState('');
  const [dayFilter, setDayFilter] = useState('');
  const [statusFilter, setStatusFilter] = useState('');

  // Create / Edit Form
  const [showForm, setShowForm] = useState(false);
  const [editingSlot, setEditingSlot] = useState(null);
  const [form, setForm] = useState(INITIAL_FORM);
  const [formError, setFormError] = useState('');
  const [isSaving, setIsSaving] = useState(false);

  // Eligible teachers for selected class in form
  const [eligibleTeachers, setEligibleTeachers] = useState([]);
  const [loadingEligible, setLoadingEligible] = useState(false);
  const [eligibleError, setEligibleError] = useState('');

  // Status toggle confirmation
  const [pendingStatusSlot, setPendingStatusSlot] = useState(null);
  const [updatingStatusId, setUpdatingStatusId] = useState('');

  const activeClasses = useMemo(
    () => classes.filter((c) => c.isActive === true),
    [classes]
  );

  const loadMetadata = useCallback(async () => {
    try {
      const [classList, teacherList] = await Promise.all([
        getClasses(),
        getTeachers(),
      ]);
      setClasses(classList || []);
      setTeachers(teacherList || []);
    } catch {
      // Handled gracefully if metadata fails; main error shown on slots fetch
    }
  }, []);

  const loadSlots = useCallback(async () => {
    setLoading(true);
    setLoadError('');
    try {
      const list = await getTimetableSlots({
        classId: classFilter,
        teacherUid: teacherFilter,
        dayOfWeek: dayFilter,
        isActive: statusFilter,
      });
      setSlots(list);
    } catch (err) {
      setLoadError(err?.message || 'Failed to load timetable slots.');
    } finally {
      setLoading(false);
    }
  }, [classFilter, teacherFilter, dayFilter, statusFilter]);

  useEffect(() => {
    loadMetadata();
  }, [loadMetadata]);

  useEffect(() => {
    loadSlots();
  }, [loadSlots]);

  useEffect(() => {
    if (!showForm || !form.classId) {
      setEligibleTeachers([]);
      setEligibleError('');
      setLoadingEligible(false);
      return;
    }

    let cancelled = false;
    async function loadAssignedTeachers() {
      setLoadingEligible(true);
      setEligibleError('');
      try {
        const assignments = await getClassAssignments(form.classId);
        if (cancelled) return;
        const activeAssigned = (assignments || [])
          .filter(
            (a) =>
              a.isActive === true &&
              a.teacher &&
              a.teacher.isActive === true
          )
          .map((a) => ({
            uid: a.teacherUid || a.teacher.uid,
            displayName: a.teacher.displayName || '',
            email: a.teacher.email || '',
          }));
        setEligibleTeachers(activeAssigned);
      } catch (err) {
        if (!cancelled) {
          setEligibleTeachers([]);
          setEligibleError(
            err?.message || 'Unable to load assigned teachers for this class.'
          );
        }
      } finally {
        if (!cancelled) setLoadingEligible(false);
      }
    }

    loadAssignedTeachers();
    return () => {
      cancelled = true;
    };
  }, [showForm, form.classId]);

  const groupedByDay = useMemo(() => {
    const visibleDays = dayFilter
      ? TIMETABLE_WEEKDAYS.filter((d) => d.value === dayFilter)
      : TIMETABLE_WEEKDAYS;

    return visibleDays.map((day) => {
      const daySlots = slots
        .filter((s) => s.dayOfWeek === day.value)
        .sort((a, b) => (a.startMinutes || 0) - (b.startMinutes || 0));
      return {
        ...day,
        slots: daySlots,
      };
    });
  }, [slots, dayFilter]);

  function openCreateForm() {
    setEditingSlot(null);
    setForm(INITIAL_FORM);
    setFormError('');
    setFeedback(null);
    setShowForm(true);
  }

  function openEditForm(slot) {
    setEditingSlot(slot);
    setForm({
      classId: slot.classId || '',
      teacherUid: slot.teacherUid || '',
      dayOfWeek: slot.dayOfWeek || 'monday',
      startTime: slot.startTime || '',
      endTime: slot.endTime || '',
      subject: slot.subject || '',
    });
    setFormError('');
    setFeedback(null);
    setShowForm(true);
  }

  function closeForm() {
    if (isSaving) return;
    setShowForm(false);
    setEditingSlot(null);
    setForm(INITIAL_FORM);
    setFormError('');
  }

  function handleFormClassChange(nextClassId) {
    setForm((prev) => ({
      ...prev,
      classId: nextClassId,
      teacherUid: '',
    }));
    setFormError('');
  }

  async function handleFormSubmit(e) {
    e.preventDefault();
    if (isSaving) return;
    setFormError('');

    if (!form.classId) {
      setFormError('Please select an active class.');
      return;
    }
    if (!form.teacherUid) {
      setFormError('Please select an assigned active teacher.');
      return;
    }
    if (!form.dayOfWeek) {
      setFormError('Please select a weekday (Mondayâ€“Saturday).');
      return;
    }
    if (!form.startTime || !form.endTime) {
      setFormError('Please enter both start time and end time.');
      return;
    }
    if (form.endTime <= form.startTime) {
      setFormError('End time must be later than start time.');
      return;
    }
    if (!form.subject.trim()) {
      setFormError('Please enter a subject or activity.');
      return;
    }

    setIsSaving(true);
    try {
      const payload = {
        classId: form.classId,
        teacherUid: form.teacherUid,
        dayOfWeek: form.dayOfWeek,
        startTime: form.startTime,
        endTime: form.endTime,
        subject: form.subject.trim(),
      };

      if (editingSlot) {
        await updateTimetableSlot(editingSlot.id, payload);
        setFeedback({
          type: 'success',
          message: 'Timetable slot updated successfully.',
        });
      } else {
        await createTimetableSlot(payload);
        setFeedback({
          type: 'success',
          message: 'Timetable slot created successfully.',
        });
      }

      setShowForm(false);
      setEditingSlot(null);
      setForm(INITIAL_FORM);
      await loadSlots();
    } catch (err) {
      setFormError(err?.message || 'Unable to save timetable slot.');
    } finally {
      setIsSaving(false);
    }
  }

  async function handleConfirmStatusToggle() {
    if (!pendingStatusSlot || updatingStatusId) return;
    const slot = pendingStatusSlot;
    const nextIsActive = !slot.isActive;

    setUpdatingStatusId(slot.id);
    setFeedback(null);
    try {
      await updateTimetableSlotStatus(slot.id, nextIsActive);
      setPendingStatusSlot(null);
      setFeedback({
        type: 'success',
        message: nextIsActive
          ? 'Timetable slot activated successfully.'
          : 'Timetable slot deactivated successfully.',
      });
      await loadSlots();
    } catch (err) {
      setPendingStatusSlot(null);
      setFeedback({
        type: 'error',
        message: err?.message || 'Unable to update timetable slot status.',
      });
    } finally {
      setUpdatingStatusId('');
    }
  }

  return (
    <div className="space-y-6">
      <PageHeader
        title="Timetable & Substitutes"
        subtitle="Manage weekly class schedules (Mondayâ€“Saturday) with automatic conflict detection."
        action={
          activeTab === 'timetable' ? (
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => {
                  loadMetadata();
                  loadSlots();
                }}
                disabled={loading}
                className="inline-flex items-center gap-1.5 rounded-lg border border-[#E5E0D5] bg-white px-3 py-2 text-sm font-medium text-[#252525] hover:bg-[#F2EFE9] disabled:opacity-50"
              >
                <RefreshCw className="w-4 h-4" aria-hidden="true" />
                <span className="hidden sm:inline">Refresh</span>
              </button>
              <button
                type="button"
                onClick={openCreateForm}
                className="inline-flex items-center gap-2 rounded-lg bg-[#1B4332] px-4 py-2 text-sm font-medium text-white hover:bg-[#143326] transition-colors"
              >
                <Plus className="w-4 h-4" aria-hidden="true" />
                <span>Add Timetable Slot</span>
              </button>
            </div>
          ) : null
        }
      />

      {/* Tab Switcher */}
      <div
        role="tablist"
        aria-label="Timetable and Substitute Management"
        className="inline-flex rounded-xl border border-[#E5E0D5] bg-white p-1 shadow-xs"
      >
        <button
          type="button"
          role="tab"
          aria-selected={activeTab === 'timetable'}
          onClick={() => setActiveTab('timetable')}
          className={`rounded-lg px-4 py-2 text-sm font-medium transition-colors ${
            activeTab === 'timetable'
              ? 'bg-[#1B4332] text-white'
              : 'text-[#647067] hover:text-[#252525] hover:bg-[#F2EFE9]'
          }`}
        >
          Weekly Timetable
        </button>
        <button
          type="button"
          role="tab"
          aria-selected={activeTab === 'absences'}
          onClick={() => setActiveTab('absences')}
          className={`rounded-lg px-4 py-2 text-sm font-medium transition-colors ${
            activeTab === 'absences'
              ? 'bg-[#1B4332] text-white'
              : 'text-[#647067] hover:text-[#252525] hover:bg-[#F2EFE9]'
          }`}
        >
          Absences & Substitutes
        </button>
      </div>

      {activeTab === 'absences' ? (
        <AdminAbsencesPanel />
      ) : (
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

      {pendingStatusSlot && (
        <div
          role="alert"
          className="rounded-xl border border-amber-200 bg-amber-50 p-4 text-sm text-amber-900 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3"
        >
          <div className="flex items-start gap-2.5">
            <AlertTriangle
              className="w-4 h-4 text-amber-700 shrink-0 mt-0.5"
              aria-hidden="true"
            />
            <p>
              {pendingStatusSlot.isActive
                ? `Deactivate "${pendingStatusSlot.subject}" (${formatClassName(pendingStatusSlot.className, pendingStatusSlot.classSection)}, ${pendingStatusSlot.startTime}â€“${pendingStatusSlot.endTime})?`
                : `Reactivate "${pendingStatusSlot.subject}" (${formatClassName(pendingStatusSlot.className, pendingStatusSlot.classSection)}, ${pendingStatusSlot.startTime}â€“${pendingStatusSlot.endTime})?`}
            </p>
          </div>
          <div className="flex items-center gap-2 shrink-0 justify-end">
            <button
              type="button"
              disabled={Boolean(updatingStatusId)}
              onClick={() => setPendingStatusSlot(null)}
              className="rounded-lg border border-amber-300 bg-white px-3 py-1.5 text-xs font-medium text-amber-900 hover:bg-amber-100 disabled:opacity-50"
            >
              Cancel
            </button>
            <button
              type="button"
              disabled={Boolean(updatingStatusId)}
              onClick={handleConfirmStatusToggle}
              className="inline-flex items-center gap-1.5 rounded-lg bg-amber-700 px-3 py-1.5 text-xs font-medium text-white hover:bg-amber-800 disabled:opacity-50"
            >
              {updatingStatusId === pendingStatusSlot.id && (
                <Loader2 className="w-3.5 h-3.5 animate-spin" aria-hidden="true" />
              )}
              <span>
                {pendingStatusSlot.isActive ? 'Deactivate' : 'Reactivate'}
              </span>
            </button>
          </div>
        </div>
      )}

      {/* Create / Edit Form */}
      {showForm && (
        <form
          onSubmit={handleFormSubmit}
          className="bg-white rounded-xl border border-[#E5E0D5] p-5 sm:p-6 shadow-xs space-y-5"
        >
          <div className="flex items-center justify-between gap-2">
            <div>
              <h2 className="text-base font-semibold text-[#252525]">
                {editingSlot ? 'Edit Timetable Slot' : 'Add Timetable Slot'}
              </h2>
              <p className="text-xs text-[#647067] mt-0.5">
                Only teachers actively assigned to the selected class can be scheduled.
              </p>
            </div>
            <button
              type="button"
              onClick={closeForm}
              disabled={isSaving}
              aria-label="Close timetable form"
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

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
            <div>
              <label
                htmlFor="tt-class"
                className="block text-sm font-medium text-[#252525] mb-1.5"
              >
                Class <span className="text-red-600">*</span>
              </label>
              <select
                id="tt-class"
                value={form.classId}
                disabled={isSaving}
                onChange={(e) => handleFormClassChange(e.target.value)}
                className="w-full rounded-lg border border-[#E5E0D5] bg-white px-3 py-2 text-sm text-[#252525] focus:border-[#1B4332] focus:outline-none focus:ring-2 focus:ring-[#1B4332]/20 disabled:bg-[#F2EFE9]"
              >
                <option value="">Select active class...</option>
                {activeClasses.map((c) => (
                  <option key={c.id} value={c.id}>
                    {formatClassName(c.name, c.section)} ({c.academicYear})
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label
                htmlFor="tt-teacher"
                className="block text-sm font-medium text-[#252525] mb-1.5"
              >
                Assigned Teacher <span className="text-red-600">*</span>
              </label>
              <select
                id="tt-teacher"
                value={form.teacherUid}
                disabled={!form.classId || loadingEligible || isSaving}
                onChange={(e) =>
                  setForm((prev) => ({ ...prev, teacherUid: e.target.value }))
                }
                className="w-full rounded-lg border border-[#E5E0D5] bg-white px-3 py-2 text-sm text-[#252525] focus:border-[#1B4332] focus:outline-none focus:ring-2 focus:ring-[#1B4332]/20 disabled:bg-[#F2EFE9]"
              >
                <option value="">
                  {!form.classId
                    ? 'Select a class first...'
                    : loadingEligible
                      ? 'Loading assigned teachers...'
                      : eligibleTeachers.length === 0
                        ? 'No active teachers assigned to this class'
                        : 'Select teacher...'}
                </option>
                {eligibleTeachers.map((t) => (
                  <option key={t.uid} value={t.uid}>
                    {t.displayName} ({t.email})
                  </option>
                ))}
              </select>
              {eligibleError && (
                <p className="mt-1 text-xs text-red-600">{eligibleError}</p>
              )}
            </div>

            <div>
              <label
                htmlFor="tt-day"
                className="block text-sm font-medium text-[#252525] mb-1.5"
              >
                Weekday <span className="text-red-600">*</span>
              </label>
              <select
                id="tt-day"
                value={form.dayOfWeek}
                disabled={isSaving}
                onChange={(e) =>
                  setForm((prev) => ({ ...prev, dayOfWeek: e.target.value }))
                }
                className="w-full rounded-lg border border-[#E5E0D5] bg-white px-3 py-2 text-sm text-[#252525] focus:border-[#1B4332] focus:outline-none focus:ring-2 focus:ring-[#1B4332]/20 disabled:bg-[#F2EFE9]"
              >
                {TIMETABLE_WEEKDAYS.map((d) => (
                  <option key={d.value} value={d.value}>
                    {d.label}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label
                htmlFor="tt-start"
                className="block text-sm font-medium text-[#252525] mb-1.5"
              >
                Start Time <span className="text-red-600">*</span>
              </label>
              <input
                id="tt-start"
                type="time"
                required
                value={form.startTime}
                disabled={isSaving}
                onChange={(e) =>
                  setForm((prev) => ({ ...prev, startTime: e.target.value }))
                }
                className="w-full rounded-lg border border-[#E5E0D5] px-3 py-2 text-sm text-[#252525] focus:border-[#1B4332] focus:outline-none focus:ring-2 focus:ring-[#1B4332]/20 disabled:bg-[#F2EFE9]"
              />
            </div>

            <div>
              <label
                htmlFor="tt-end"
                className="block text-sm font-medium text-[#252525] mb-1.5"
              >
                End Time <span className="text-red-600">*</span>
              </label>
              <input
                id="tt-end"
                type="time"
                required
                value={form.endTime}
                disabled={isSaving}
                onChange={(e) =>
                  setForm((prev) => ({ ...prev, endTime: e.target.value }))
                }
                className="w-full rounded-lg border border-[#E5E0D5] px-3 py-2 text-sm text-[#252525] focus:border-[#1B4332] focus:outline-none focus:ring-2 focus:ring-[#1B4332]/20 disabled:bg-[#F2EFE9]"
              />
            </div>

            <div>
              <label
                htmlFor="tt-subject"
                className="block text-sm font-medium text-[#252525] mb-1.5"
              >
                Subject / Activity <span className="text-red-600">*</span>
              </label>
              <input
                id="tt-subject"
                type="text"
                required
                value={form.subject}
                disabled={isSaving}
                onChange={(e) =>
                  setForm((prev) => ({ ...prev, subject: e.target.value }))
                }
                placeholder="e.g., English, Mathematics, Story Time"
                className="w-full rounded-lg border border-[#E5E0D5] px-3 py-2 text-sm text-[#252525] placeholder:text-[#647067]/70 focus:border-[#1B4332] focus:outline-none focus:ring-2 focus:ring-[#1B4332]/20 disabled:bg-[#F2EFE9]"
              />
            </div>
          </div>

          <div className="flex items-center justify-end gap-3 pt-2 border-t border-[#E5E0D5]">
            <button
              type="button"
              onClick={closeForm}
              disabled={isSaving}
              className="rounded-lg border border-[#E5E0D5] bg-white px-4 py-2 text-sm font-medium text-[#252525] hover:bg-[#F2EFE9] disabled:opacity-50"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={isSaving}
              className="inline-flex items-center gap-2 rounded-lg bg-[#1B4332] px-4 py-2 text-sm font-medium text-white hover:bg-[#143326] disabled:opacity-60 transition-colors"
            >
              {isSaving && (
                <Loader2 className="w-4 h-4 animate-spin" aria-hidden="true" />
              )}
              <span>{editingSlot ? 'Save Changes' : 'Create Slot'}</span>
            </button>
          </div>
        </form>
      )}

      {/* Filters */}
      <div className="bg-white rounded-xl border border-[#E5E0D5] p-4 shadow-xs">
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
          <div>
            <label
              htmlFor="filter-class"
              className="block text-xs font-medium text-[#647067] mb-1"
            >
              Filter by Class
            </label>
            <select
              id="filter-class"
              value={classFilter}
              onChange={(e) => setClassFilter(e.target.value)}
              className="w-full rounded-lg border border-[#E5E0D5] bg-white px-3 py-2 text-sm text-[#252525] focus:border-[#1B4332] focus:outline-none focus:ring-2 focus:ring-[#1B4332]/20"
            >
              <option value="">All Classes</option>
              {classes.map((c) => (
                <option key={c.id} value={c.id}>
                  {formatClassName(c.name, c.section)}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label
              htmlFor="filter-teacher"
              className="block text-xs font-medium text-[#647067] mb-1"
            >
              Filter by Teacher
            </label>
            <select
              id="filter-teacher"
              value={teacherFilter}
              onChange={(e) => setTeacherFilter(e.target.value)}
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
              htmlFor="filter-day"
              className="block text-xs font-medium text-[#647067] mb-1"
            >
              Filter by Weekday
            </label>
            <select
              id="filter-day"
              value={dayFilter}
              onChange={(e) => setDayFilter(e.target.value)}
              className="w-full rounded-lg border border-[#E5E0D5] bg-white px-3 py-2 text-sm text-[#252525] focus:border-[#1B4332] focus:outline-none focus:ring-2 focus:ring-[#1B4332]/20"
            >
              <option value="">Monday â€“ Saturday</option>
              {TIMETABLE_WEEKDAYS.map((d) => (
                <option key={d.value} value={d.value}>
                  {d.label}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label
              htmlFor="filter-status"
              className="block text-xs font-medium text-[#647067] mb-1"
            >
              Filter by Status
            </label>
            <select
              id="filter-status"
              value={statusFilter}
              onChange={(e) => setStatusFilter(e.target.value)}
              className="w-full rounded-lg border border-[#E5E0D5] bg-white px-3 py-2 text-sm text-[#252525] focus:border-[#1B4332] focus:outline-none focus:ring-2 focus:ring-[#1B4332]/20"
            >
              <option value="">All Statuses</option>
              <option value="true">Active Only</option>
              <option value="false">Inactive Only</option>
            </select>
          </div>
        </div>
      </div>

      {/* Weekly Schedule List / Grid */}
      {loading ? (
        <div className="bg-white rounded-xl border border-[#E5E0D5] p-10 text-center shadow-xs">
          <div className="inline-flex items-center gap-2.5 text-sm font-medium text-[#647067]">
            <Loader2 className="w-5 h-5 animate-spin text-[#1B4332]" aria-hidden="true" />
            <span>Loading timetable...</span>
          </div>
        </div>
      ) : loadError ? (
        <div className="bg-white rounded-xl border border-red-200 p-8 text-center shadow-xs">
          <p className="text-sm font-medium text-red-700">{loadError}</p>
          <button
            type="button"
            onClick={loadSlots}
            className="mt-4 inline-flex items-center gap-2 rounded-lg border border-[#E5E0D5] bg-white px-4 py-2 text-sm font-medium text-[#252525] hover:bg-[#F2EFE9]"
          >
            <RefreshCw className="w-4 h-4" aria-hidden="true" />
            <span>Retry</span>
          </button>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {groupedByDay.map((day) => (
            <section
              key={day.value}
              className="bg-white rounded-xl border border-[#E5E0D5] shadow-xs overflow-hidden flex flex-col"
            >
              <div className="px-4 py-3 bg-[#F2EFE9] border-b border-[#E5E0D5] flex items-center justify-between">
                <div className="flex items-center gap-2">
                  <CalendarDays className="w-4 h-4 text-[#1B4332]" aria-hidden="true" />
                  <h3 className="text-sm font-semibold text-[#252525]">
                    {day.label}
                  </h3>
                </div>
                <span className="text-xs font-medium text-[#647067]">
                  {day.slots.length} {day.slots.length === 1 ? 'slot' : 'slots'}
                </span>
              </div>

              {day.slots.length === 0 ? (
                <div className="p-6 text-center text-xs text-[#647067]">
                  No timetable slots scheduled for {day.label}.
                </div>
              ) : (
                <div className="divide-y divide-[#E5E0D5]">
                  {day.slots.map((slot) => (
                    <div
                      key={slot.id}
                      className={`p-4 flex items-start justify-between gap-3 ${
                        slot.isActive ? '' : 'bg-[#F2EFE9]/80 opacity-75'
                      }`}
                    >
                      <div className="min-w-0 space-y-1">
                        <div className="flex items-center gap-2 flex-wrap">
                          <span className="inline-flex items-center gap-1 text-xs font-semibold text-[#1B4332] bg-[#E8F3EC] border border-[#2D6A4F]/25 rounded-md px-2 py-0.5">
                            <Clock className="w-3 h-3" aria-hidden="true" />
                            {slot.startTime} â€“ {slot.endTime}
                          </span>
                          <StatusBadge variant={slot.isActive ? 'emerald' : 'slate'}>
                            {slot.isActive ? 'Active' : 'Inactive'}
                          </StatusBadge>
                        </div>
                        <p className="text-sm font-semibold text-[#252525]">
                          {slot.subject}
                        </p>
                        <p className="text-xs text-[#647067]">
                          {formatClassName(slot.className, slot.classSection)} â€¢{' '}
                          {slot.teacherName || 'Unassigned'}
                        </p>
                      </div>

                      <div className="flex items-center gap-1.5 shrink-0">
                        <button
                          type="button"
                          onClick={() => openEditForm(slot)}
                          disabled={Boolean(updatingStatusId)}
                          aria-label={`Edit ${slot.subject} slot`}
                          className="p-1.5 rounded-lg border border-[#E5E0D5] text-[#647067] hover:bg-[#F2EFE9] hover:text-[#252525] disabled:opacity-50"
                        >
                          <Edit2 className="w-3.5 h-3.5" aria-hidden="true" />
                        </button>
                        <button
                          type="button"
                          onClick={() => setPendingStatusSlot(slot)}
                          disabled={Boolean(updatingStatusId)}
                          aria-label={
                            slot.isActive
                              ? `Deactivate ${slot.subject} slot`
                              : `Activate ${slot.subject} slot`
                          }
                          className={`p-1.5 rounded-lg border text-xs font-medium disabled:opacity-50 ${
                            slot.isActive
                              ? 'border-[#E5E0D5] text-[#647067] hover:bg-amber-50 hover:text-amber-800 hover:border-amber-200'
                              : 'border-emerald-200 text-emerald-700 hover:bg-emerald-50'
                          }`}
                        >
                          <Power className="w-3.5 h-3.5" aria-hidden="true" />
                        </button>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </section>
          ))}
        </div>
      )}
        </div>
      )}
    </div>
  );
}
