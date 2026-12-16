import { useCallback, useEffect, useMemo, useState } from 'react';
import {
  CalendarDays,
  Clock,
  Loader2,
  RefreshCw,
  UserCheck,
  Users,
} from 'lucide-react';
import PageHeader from '../../components/PageHeader';
import {
  TIMETABLE_WEEKDAYS,
  getTeacherTimetable,
} from '../../services/timetableService';
import { getTeacherSubstitutes } from '../../services/substituteService';
import {
  formatClassLabel,
  formatWeekdayLabel,
} from '../../utils/substituteHelpers';

export default function TeacherTimetablePage() {
  const [slots, setSlots] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  // Substitute updates state
  const [subDateFilter, setSubDateFilter] = useState('');
  const [coveringDuties, setCoveringDuties] = useState([]);
  const [coveredClasses, setCoveredClasses] = useState([]);
  const [loadingSubs, setLoadingSubs] = useState(true);
  const [subsError, setSubsError] = useState('');

  const loadTimetable = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const list = await getTeacherTimetable();
      setSlots(list);
    } catch (err) {
      setError(err?.message || 'Unable to load your weekly timetable.');
    } finally {
      setLoading(false);
    }
  }, []);

  const loadSubstitutes = useCallback(async () => {
    setLoadingSubs(true);
    setSubsError('');
    try {
      const data = await getTeacherSubstitutes({ date: subDateFilter });
      setCoveringDuties(data.coveringDuties || []);
      setCoveredClasses(data.coveredClasses || []);
    } catch (err) {
      setSubsError(err?.message || 'Unable to load substitute updates.');
    } finally {
      setLoadingSubs(false);
    }
  }, [subDateFilter]);

  useEffect(() => {
    loadTimetable();
  }, [loadTimetable]);

  useEffect(() => {
    loadSubstitutes();
  }, [loadSubstitutes]);

  const groupedByDay = useMemo(() => {
    return TIMETABLE_WEEKDAYS.map((day) => ({
      ...day,
      slots: slots
        .filter((s) => s.dayOfWeek === day.value)
        .sort((a, b) => (a.startMinutes || 0) - (b.startMinutes || 0)),
    }));
  }, [slots]);

  return (
    <div className="space-y-8">
      <div className="space-y-6">
        <PageHeader
          title="My Timetable"
          subtitle="View your weekly teaching schedule (Mondayâ€“Saturday) and substitute updates."
          action={
            <button
              type="button"
              onClick={() => {
                loadTimetable();
                loadSubstitutes();
              }}
              disabled={loading || loadingSubs}
              className="inline-flex items-center gap-1.5 rounded-lg border border-[#E5E0D5] bg-white px-3 py-2 text-sm font-medium text-[#252525] hover:bg-[#F2EFE9] disabled:opacity-50"
            >
              <RefreshCw className="w-4 h-4" aria-hidden="true" />
              <span>Refresh</span>
            </button>
          }
        />

        {loading ? (
          <div className="bg-white rounded-xl border border-[#E5E0D5] p-10 text-center shadow-xs">
            <div className="inline-flex items-center gap-2.5 text-sm font-medium text-[#647067]">
              <Loader2 className="w-5 h-5 animate-spin text-[#1B4332]" aria-hidden="true" />
              <span>Loading your timetable...</span>
            </div>
          </div>
        ) : error ? (
          <div
            role="alert"
            className="bg-white rounded-xl border border-red-200 p-8 text-center shadow-xs"
          >
            <p className="text-sm font-medium text-red-700">{error}</p>
            <button
              type="button"
              onClick={loadTimetable}
              className="mt-4 inline-flex items-center gap-2 rounded-lg border border-[#E5E0D5] bg-white px-4 py-2 text-sm font-medium text-[#252525] hover:bg-[#F2EFE9]"
            >
              <RefreshCw className="w-4 h-4" aria-hidden="true" />
              <span>Retry</span>
            </button>
          </div>
        ) : slots.length === 0 ? (
          <div className="bg-white rounded-xl border border-[#E5E0D5] p-10 text-center shadow-xs">
            <div className="mx-auto mb-3 w-11 h-11 rounded-xl bg-[#E8F3EC] text-[#1B4332] flex items-center justify-center">
              <CalendarDays className="w-5 h-5" aria-hidden="true" />
            </div>
            <h2 className="text-base font-semibold text-[#252525]">
              No Timetable Slots Scheduled
            </h2>
            <p className="mt-1.5 text-sm text-[#647067] max-w-md mx-auto">
              You do not have any active weekly periods assigned yet. Contact your school administrator if you expect periods to appear here.
            </p>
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
                    {day.slots.length} {day.slots.length === 1 ? 'period' : 'periods'}
                  </span>
                </div>

                {day.slots.length === 0 ? (
                  <div className="p-6 text-center text-xs text-[#647067]">
                    No periods scheduled for {day.label}.
                  </div>
                ) : (
                  <div className="divide-y divide-[#E5E0D5]">
                    {day.slots.map((slot) => (
                      <div key={slot.id} className="p-4 space-y-1">
                        <span className="inline-flex items-center gap-1 text-xs font-semibold text-[#1B4332] bg-[#E8F3EC] border border-[#2D6A4F]/25 rounded-md px-2 py-0.5">
                          <Clock className="w-3 h-3" aria-hidden="true" />
                          {slot.startTime} â€“ {slot.endTime}
                        </span>
                        <p className="text-sm font-semibold text-[#252525]">
                          {slot.subject}
                        </p>
                        <p className="text-xs text-[#647067]">
                          {formatClassLabel(slot.className, slot.classSection)}
                        </p>
                      </div>
                    ))}
                  </div>
                )}
              </section>
            ))}
          </div>
        )}
      </div>

      {/* Substitute Updates Section (Read-Only) */}
      <section className="pt-6 border-t border-[#E5E0D5] space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-end sm:justify-between gap-3">
          <div>
            <h2 className="text-lg font-semibold text-[#252525]">
              Substitute Updates
            </h2>
            <p className="text-xs text-[#647067] mt-0.5">
              Confirmed cover duties assigned to you and confirmed coverage for your classes.
            </p>
          </div>

          <div className="flex items-end gap-2">
            <div>
              <label
                htmlFor="teacher-sub-date"
                className="block text-xs font-medium text-[#647067] mb-1"
              >
                Filter by Date
              </label>
              <input
                id="teacher-sub-date"
                type="date"
                value={subDateFilter}
                onChange={(e) => setSubDateFilter(e.target.value)}
                className="rounded-lg border border-[#E5E0D5] bg-white px-3 py-1.5 text-sm text-[#252525] focus:border-[#1B4332] focus:outline-none focus:ring-2 focus:ring-[#1B4332]/20"
              />
            </div>
            {subDateFilter && (
              <button
                type="button"
                onClick={() => setSubDateFilter('')}
                className="rounded-lg border border-[#E5E0D5] bg-white px-3 py-1.5 text-xs font-medium text-[#252525] hover:bg-[#F2EFE9]"
              >
                Clear
              </button>
            )}
          </div>
        </div>

        {loadingSubs ? (
          <div className="bg-white rounded-xl border border-[#E5E0D5] p-8 text-center shadow-xs">
            <div className="inline-flex items-center gap-2 text-sm text-[#647067]">
              <Loader2 className="w-4 h-4 animate-spin text-[#1B4332]" aria-hidden="true" />
              <span>Loading substitute updates...</span>
            </div>
          </div>
        ) : subsError ? (
          <div
            role="alert"
            className="bg-white rounded-xl border border-red-200 p-6 text-center shadow-xs"
          >
            <p className="text-sm text-red-700">{subsError}</p>
            <button
              type="button"
              onClick={loadSubstitutes}
              className="mt-3 inline-flex items-center gap-1.5 rounded-lg border border-[#E5E0D5] bg-white px-3.5 py-1.5 text-sm font-medium text-[#252525] hover:bg-[#F2EFE9]"
            >
              <RefreshCw className="w-4 h-4" aria-hidden="true" />
              <span>Retry</span>
            </button>
          </div>
        ) : (
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
            {/* A. My Cover Duties */}
            <div className="bg-white rounded-xl border border-[#E5E0D5] shadow-xs overflow-hidden">
              <div className="px-4 py-3 bg-emerald-50/70 border-b border-[#E5E0D5] flex items-center justify-between">
                <div className="flex items-center gap-2">
                  <UserCheck className="w-4 h-4 text-emerald-700" aria-hidden="true" />
                  <h3 className="text-sm font-semibold text-[#252525]">
                    My Cover Duties
                  </h3>
                </div>
                <span className="text-xs font-medium text-[#647067]">
                  {coveringDuties.length}
                </span>
              </div>

              {coveringDuties.length === 0 ? (
                <div className="p-6 text-center text-xs text-[#647067]">
                  No confirmed cover duties assigned to you
                  {subDateFilter ? ` on ${subDateFilter}` : ''}.
                </div>
              ) : (
                <div className="divide-y divide-[#E5E0D5]">
                  {coveringDuties.map((duty) => (
                    <div key={duty.id} className="p-4 space-y-1">
                      <div className="flex items-center gap-2 flex-wrap">
                        <span className="inline-flex items-center gap-1 text-xs font-semibold text-emerald-800 bg-emerald-50 border border-emerald-200 rounded-md px-2 py-0.5">
                          <Clock className="w-3 h-3" aria-hidden="true" />
                          {duty.absenceDate} ({formatWeekdayLabel(duty.dayOfWeek)}) â€¢{' '}
                          {duty.startTime} â€“ {duty.endTime}
                        </span>
                      </div>
                      <p className="text-sm font-semibold text-[#252525]">
                        {duty.subject} â€” {formatClassLabel(duty.className, duty.classSection)}
                      </p>
                      <p className="text-xs text-[#647067]">
                        Covering for: {duty.originalTeacherName || 'Teacher'}
                      </p>
                    </div>
                  ))}
                </div>
              )}
            </div>

            {/* B. Coverage for My Classes */}
            <div className="bg-white rounded-xl border border-[#E5E0D5] shadow-xs overflow-hidden">
              <div className="px-4 py-3 bg-[#E8F3EC]/70 border-b border-[#E5E0D5] flex items-center justify-between">
                <div className="flex items-center gap-2">
                  <Users className="w-4 h-4 text-[#1B4332]" aria-hidden="true" />
                  <h3 className="text-sm font-semibold text-[#252525]">
                    Coverage for My Classes
                  </h3>
                </div>
                <span className="text-xs font-medium text-[#647067]">
                  {coveredClasses.length}
                </span>
              </div>

              {coveredClasses.length === 0 ? (
                <div className="p-6 text-center text-xs text-[#647067]">
                  No confirmed coverage for your classes
                  {subDateFilter ? ` on ${subDateFilter}` : ''}.
                </div>
              ) : (
                <div className="divide-y divide-[#E5E0D5]">
                  {coveredClasses.map((item) => (
                    <div key={item.id} className="p-4 space-y-1">
                      <div className="flex items-center gap-2 flex-wrap">
                        <span className="inline-flex items-center gap-1 text-xs font-semibold text-[#1B4332] bg-[#E8F3EC] border border-[#2D6A4F]/25 rounded-md px-2 py-0.5">
                          <Clock className="w-3 h-3" aria-hidden="true" />
                          {item.absenceDate} ({formatWeekdayLabel(item.dayOfWeek)}) â€¢{' '}
                          {item.startTime} â€“ {item.endTime}
                        </span>
                      </div>
                      <p className="text-sm font-semibold text-[#252525]">
                        {item.subject} â€” {formatClassLabel(item.className, item.classSection)}
                      </p>
                      <p className="text-xs text-[#647067]">
                        Covered by: {item.substituteTeacherName || 'Substitute Teacher'}
                      </p>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>
        )}
      </section>
    </div>
  );
}
