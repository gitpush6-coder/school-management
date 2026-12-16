import { useCallback, useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  BookOpen,
  GraduationCap,
  FileText,
  ClipboardList,
  CalendarDays,
  ArrowRight,
  CheckCircle2,
  Clock,
  FileEdit,
  Loader2,
  MessageSquareText,
  RefreshCw,
} from 'lucide-react';
import PageHeader from '../../components/PageHeader';
import StatCard from '../../components/StatCard';
import StatusBadge from '../../components/StatusBadge';
import { useAuth } from '../../context/AuthContext';
import { getTeacherDashboard } from '../../services/dashboardService';
import { getTeacherClasses } from '../../services/classService';
import { getTeacherTimetable } from '../../services/timetableService';
import { formatWeekdayLabel } from '../../utils/substituteHelpers';

const QUICK_LINKS = [
  { label: 'Daily Logs', path: '/teacher/logs', icon: ClipboardList },
  { label: 'Parent Messages', path: '/teacher/messages', icon: MessageSquareText },
  { label: 'Progress Reports', path: '/teacher/reports', icon: FileText },
  { label: 'My Timetable', path: '/teacher/timetable', icon: CalendarDays },
];

const WEEKDAYS_BY_JS_DAY = [
  'sunday',
  'monday',
  'tuesday',
  'wednesday',
  'thursday',
  'friday',
  'saturday',
];

function getStatusVariant(status) {
  if (status === 'reviewed') return 'green';
  if (status === 'submitted') return 'blue';
  return 'gold';
}

export default function TeacherDashboardPage() {
  const { user } = useAuth();
  const [summary, setSummary] = useState({
    assignedClasses: 0,
    activeStudents: 0,
    draftLogs: 0,
    submittedLogs: 0,
    reviewedLogs: 0,
  });
  const [recentLogs, setRecentLogs] = useState([]);
  const [assignedClasses, setAssignedClasses] = useState([]);
  const [timetableSlots, setTimetableSlots] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const todayWeekday = useMemo(
    () => WEEKDAYS_BY_JS_DAY[new Date().getDay()],
    []
  );

  const todaysPeriods = useMemo(
    () =>
      timetableSlots
        .filter((s) => s.dayOfWeek === todayWeekday)
        .sort((a, b) => (a.startMinutes || 0) - (b.startMinutes || 0)),
    [timetableSlots, todayWeekday]
  );

  const loadDashboard = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const [dashData, classesRes, timetableRes] = await Promise.all([
        getTeacherDashboard(),
        getTeacherClasses().catch(() => []),
        getTeacherTimetable().catch(() => []),
      ]);
      setSummary(dashData.summary);
      setRecentLogs(dashData.recentLogs);
      setAssignedClasses(classesRes || []);
      setTimetableSlots(timetableRes || []);
    } catch (err) {
      setError(err?.message || 'Failed to load your dashboard.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadDashboard();
  }, [loadDashboard]);

  const teacherStats = [
    {
      label: 'Assigned Classes',
      value: loading ? '—' : summary.assignedClasses,
      helperText: 'Active classes assigned to you',
      icon: BookOpen,
    },
    {
      label: 'My Active Students',
      value: loading ? '—' : summary.activeStudents,
      helperText: 'Students in your assigned classes',
      icon: GraduationCap,
    },
    {
      label: 'Draft Logs',
      value: loading ? '—' : summary.draftLogs,
      helperText: 'Saved drafts ready to submit',
      icon: FileEdit,
    },
    {
      label: 'Submitted Logs',
      value: loading ? '—' : summary.submittedLogs,
      helperText: 'Awaiting admin review',
      icon: Clock,
    },
    {
      label: 'Reviewed Logs',
      value: loading ? '—' : summary.reviewedLogs,
      helperText: 'Reviewed by administrator',
      icon: CheckCircle2,
    },
  ];

  return (
    <div className="space-y-8">
      <PageHeader
        title={`Welcome, ${user?.displayName || 'Teacher'}`}
        subtitle="Manage your classes, daily logs, parent updates, and weekly schedule at Aasha School."
        action={
          <button
            type="button"
            onClick={loadDashboard}
            disabled={loading}
            className="inline-flex items-center gap-1.5 rounded-lg border border-[#E5E0D5] bg-white px-3 py-2 text-sm font-medium text-[#252525] hover:bg-[#F2EFE9] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#1B4332] disabled:opacity-50"
          >
            <RefreshCw className="w-4 h-4 text-[#647067]" aria-hidden="true" />
            <span>Refresh</span>
          </button>
        }
      />

      {error && (
        <div
          role="alert"
          className="rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700 flex flex-wrap items-center justify-between gap-3"
        >
          <span>{error}</span>
          <button
            type="button"
            onClick={loadDashboard}
            className="inline-flex items-center gap-1.5 rounded-lg border border-red-300 bg-white px-3 py-1.5 text-xs font-medium text-red-700 hover:bg-red-50"
          >
            <RefreshCw className="w-3.5 h-3.5" aria-hidden="true" />
            Retry
          </button>
        </div>
      )}

      {/* Overview Stats */}
      <section aria-label="Teacher overview statistics">
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-5 gap-4">
          {teacherStats.map((stat) => (
            <StatCard
              key={stat.label}
              label={stat.label}
              value={stat.value}
              helperText={stat.helperText}
              icon={stat.icon}
            />
          ))}
        </div>
      </section>

      {/* Today's Schedule & Assigned Classes */}
      <section aria-label="Today's schedule and assigned classes">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
          {/* Today's Timetable */}
          <div className="lg:col-span-7 bg-white rounded-xl border border-[#E5E0D5] shadow-xs overflow-hidden">
            <div className="px-5 py-3.5 bg-[#F2EFE9]/70 border-b border-[#E5E0D5] flex items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <CalendarDays className="w-4 h-4 text-[#1B4332]" aria-hidden="true" />
                <h2 className="text-sm font-semibold text-[#252525]">
                  Today&apos;s Schedule (
                  {todayWeekday === 'sunday'
                    ? 'Sunday'
                    : formatWeekdayLabel(todayWeekday)}
                  )
                </h2>
              </div>
              <Link
                to="/teacher/timetable"
                className="inline-flex items-center gap-1 text-xs font-medium text-[#1B4332] hover:text-[#143326]"
              >
                <span>Full timetable</span>
                <ArrowRight className="w-3.5 h-3.5" aria-hidden="true" />
              </Link>
            </div>

            {loading ? (
              <div className="p-6 text-center text-sm text-[#647067]">
                <Loader2 className="w-4 h-4 animate-spin inline mr-2 text-[#1B4332]" aria-hidden="true" />
                Loading today&apos;s periods...
              </div>
            ) : todayWeekday === 'sunday' ? (
              <div className="p-6 text-center text-sm text-[#647067]">
                Sunday is a non-working day. Regular timetable runs Monday–Saturday.
              </div>
            ) : todaysPeriods.length === 0 ? (
              <div className="p-6 text-center text-sm text-[#647067]">
                No regular periods scheduled for today.
              </div>
            ) : (
              <div className="divide-y divide-[#E5E0D5]">
                {todaysPeriods.map((slot) => (
                  <div
                    key={slot.id}
                    className="px-5 py-3 flex items-center justify-between gap-3 text-sm"
                  >
                    <div className="min-w-0">
                      <p className="font-semibold text-[#252525] truncate">
                        {slot.subject}
                      </p>
                      <p className="text-xs text-[#647067]">
                        {slot.className}
                        {slot.classSection ? ` - ${slot.classSection}` : ''}
                      </p>
                    </div>
                    <span className="inline-flex items-center gap-1 text-xs font-semibold text-[#1B4332] bg-[#E8F3EC] border border-[#2D6A4F]/20 rounded-md px-2.5 py-1 shrink-0 tabular-nums">
                      <Clock className="w-3 h-3" aria-hidden="true" />
                      {slot.startTime} – {slot.endTime}
                    </span>
                  </div>
                ))}
              </div>
            )}
          </div>

          {/* Assigned Classes */}
          <div className="lg:col-span-5 bg-white rounded-xl border border-[#E5E0D5] shadow-xs overflow-hidden">
            <div className="px-5 py-3.5 bg-[#F2EFE9]/70 border-b border-[#E5E0D5] flex items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <BookOpen className="w-4 h-4 text-[#1B4332]" aria-hidden="true" />
                <h2 className="text-sm font-semibold text-[#252525]">
                  My Assigned Classes
                </h2>
              </div>
              <Link
                to="/teacher/classes"
                className="inline-flex items-center gap-1 text-xs font-medium text-[#1B4332] hover:text-[#143326]"
              >
                <span>View all</span>
                <ArrowRight className="w-3.5 h-3.5" aria-hidden="true" />
              </Link>
            </div>

            {loading ? (
              <div className="p-6 text-center text-sm text-[#647067]">
                Loading assigned classes...
              </div>
            ) : assignedClasses.length === 0 ? (
              <div className="p-6 text-center text-sm text-[#647067]">
                No classes assigned yet.
              </div>
            ) : (
              <div className="divide-y divide-[#E5E0D5]">
                {assignedClasses.map((cls) => (
                  <div
                    key={cls.id}
                    className="px-5 py-3 flex items-center justify-between gap-2 text-sm"
                  >
                    <div>
                      <p className="font-medium text-[#252525]">
                        {cls.name}
                        {cls.section ? ` - ${cls.section}` : ''}
                      </p>
                      <p className="text-xs text-[#647067]">
                        {cls.academicYear}
                      </p>
                    </div>
                    {cls.isClassTeacher && (
                      <StatusBadge variant="gold">Class Teacher</StatusBadge>
                    )}
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      </section>

      {/* Recent Daily Logs */}
      <section aria-label="Your recent daily logs">
        <div className="flex items-center justify-between gap-3 mb-4">
          <h2 className="text-base font-semibold text-[#252525]">
            Recent Daily Logs
          </h2>
          <Link
            to="/teacher/logs"
            className="inline-flex items-center gap-1 text-sm font-medium text-[#1B4332] hover:text-[#143326]"
          >
            <span>Open Daily Logs</span>
            <ArrowRight className="w-4 h-4" aria-hidden="true" />
          </Link>
        </div>

        <div className="bg-white rounded-xl border border-[#E5E0D5] shadow-xs overflow-hidden">
          {loading ? (
            <div className="p-8 text-center">
              <div className="inline-flex items-center gap-2 text-sm text-[#647067]">
                <Loader2 className="w-4 h-4 animate-spin text-[#1B4332]" aria-hidden="true" />
                <span>Loading your recent logs...</span>
              </div>
            </div>
          ) : recentLogs.length === 0 ? (
            <div className="p-8 text-center text-sm text-[#647067]">
              You have not recorded any daily logs yet.
            </div>
          ) : (
            <>
              <div className="hidden md:block overflow-x-auto">
                <table className="w-full text-left border-collapse">
                  <thead>
                    <tr className="border-b border-[#E5E0D5] bg-[#F2EFE9]/70 text-xs font-semibold uppercase tracking-wider text-[#647067]">
                      <th className="py-3 px-4">Date</th>
                      <th className="py-3 px-4">Class</th>
                      <th className="py-3 px-4">Topics Taught</th>
                      <th className="py-3 px-4">Attendance</th>
                      <th className="py-3 px-4">Status</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#E5E0D5] text-sm">
                    {recentLogs.map((log) => (
                      <tr key={log.id} className="hover:bg-[#F8F6F1]/70">
                        <td className="py-3 px-4 font-medium text-[#252525] whitespace-nowrap">
                          {log.logDate}
                        </td>
                        <td className="py-3 px-4 text-[#647067] whitespace-nowrap">
                          {log.className}
                          {log.classSection ? ` - ${log.classSection}` : ''}
                        </td>
                        <td className="py-3 px-4 text-[#252525] max-w-xs truncate">
                          {log.topicsTaught}
                        </td>
                        <td className="py-3 px-4 text-[#647067] whitespace-nowrap tabular-nums">
                          {log.attendanceSummary?.presentCount ?? 0} /{' '}
                          {log.attendanceSummary?.totalStudents ?? 0} Present
                        </td>
                        <td className="py-3 px-4">
                          <StatusBadge variant={getStatusVariant(log.status)}>
                            {log.status}
                          </StatusBadge>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>

              <div className="md:hidden divide-y divide-[#E5E0D5]">
                {recentLogs.map((log) => (
                  <div key={log.id} className="p-4 space-y-1.5">
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-sm font-semibold text-[#252525]">
                        {log.className}
                        {log.classSection ? ` - ${log.classSection}` : ''} &bull;{' '}
                        {log.logDate}
                      </span>
                      <StatusBadge variant={getStatusVariant(log.status)}>
                        {log.status}
                      </StatusBadge>
                    </div>
                    <p className="text-xs text-[#252525] line-clamp-1">
                      {log.topicsTaught}
                    </p>
                    <p className="text-xs text-[#647067]">
                      {log.attendanceSummary?.presentCount ?? 0} /{' '}
                      {log.attendanceSummary?.totalStudents ?? 0} Present
                    </p>
                  </div>
                ))}
              </div>
            </>
          )}
        </div>
      </section>

      {/* Teaching Tools */}
      <section aria-label="Teacher tools">
        <h2 className="text-base font-semibold text-[#252525] mb-4">
          Teaching Tools
        </h2>
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-5">
          <div className="bg-white rounded-xl border border-[#E5E0D5] p-6 shadow-xs flex flex-col justify-between hover:border-[#2D6A4F]/35 transition-colors">
            <div>
              <div className="flex items-center justify-between gap-2 mb-4">
                <div className="w-10 h-10 rounded-lg bg-[#E8F3EC] text-[#1B4332] flex items-center justify-center">
                  <FileText className="w-5 h-5" aria-hidden="true" />
                </div>
                <StatusBadge variant="green">Print Preview Ready</StatusBadge>
              </div>
              <h3 className="text-base font-semibold text-[#252525]">
                Worksheet Generator
              </h3>
              <p className="mt-2 text-sm text-[#647067] leading-relaxed">
                Create printable learning activities for Nursery through Class 4 in English, Marathi, and Hindi.
              </p>
            </div>
            <div className="mt-6 pt-4 border-t border-[#E5E0D5]">
              <Link
                to="/teacher/worksheets"
                className="inline-flex items-center gap-1.5 text-sm font-medium text-[#1B4332] hover:text-[#143326]"
              >
                Open Worksheet Generator
                <ArrowRight className="w-4 h-4" aria-hidden="true" />
              </Link>
            </div>
          </div>

          <div className="bg-white rounded-xl border border-[#E5E0D5] p-6 shadow-xs flex flex-col justify-between hover:border-[#2D6A4F]/35 transition-colors">
            <div>
              <div className="flex items-center justify-between gap-2 mb-4">
                <div className="w-10 h-10 rounded-lg bg-[#E8F3EC] text-[#1B4332] flex items-center justify-center">
                  <ClipboardList className="w-5 h-5" aria-hidden="true" />
                </div>
                <StatusBadge variant="green">Active</StatusBadge>
              </div>
              <h3 className="text-base font-semibold text-[#252525]">
                Daily Logs &amp; Voice Notes
              </h3>
              <p className="mt-2 text-sm text-[#647067] leading-relaxed">
                Record daily attendance, classroom topics, voice dictation, and student observations.
              </p>
            </div>
            <div className="mt-6 pt-4 border-t border-[#E5E0D5]">
              <Link
                to="/teacher/logs"
                className="inline-flex items-center gap-1.5 text-sm font-medium text-[#1B4332] hover:text-[#143326]"
              >
                Open Daily Logs
                <ArrowRight className="w-4 h-4" aria-hidden="true" />
              </Link>
            </div>
          </div>

          <div className="bg-white rounded-xl border border-[#E5E0D5] p-6 shadow-xs flex flex-col justify-between hover:border-[#2D6A4F]/35 transition-colors">
            <div>
              <div className="flex items-center justify-between gap-2 mb-4">
                <div className="w-10 h-10 rounded-lg bg-[#E8F3EC] text-[#1B4332] flex items-center justify-center">
                  <CalendarDays className="w-5 h-5" aria-hidden="true" />
                </div>
                <StatusBadge variant="green">Active</StatusBadge>
              </div>
              <h3 className="text-base font-semibold text-[#252525]">
                My Timetable &amp; Substitutes
              </h3>
              <p className="mt-2 text-sm text-[#647067] leading-relaxed">
                Check your weekly teaching periods and any confirmed substitute cover duties.
              </p>
            </div>
            <div className="mt-6 pt-4 border-t border-[#E5E0D5]">
              <Link
                to="/teacher/timetable"
                className="inline-flex items-center gap-1.5 text-sm font-medium text-[#1B4332] hover:text-[#143326]"
              >
                View My Timetable
                <ArrowRight className="w-4 h-4" aria-hidden="true" />
              </Link>
            </div>
          </div>
        </div>
      </section>

      {/* Quick Navigation */}
      <section aria-label="Quick navigation">
        <h2 className="text-base font-semibold text-[#252525] mb-4">
          Quick Navigation
        </h2>
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          {QUICK_LINKS.map((item) => {
            const Icon = item.icon;
            return (
              <Link
                key={item.path}
                to={item.path}
                className="bg-white rounded-xl border border-[#E5E0D5] p-4 shadow-xs hover:border-[#2D6A4F]/40 hover:bg-[#E8F3EC]/35 transition-colors flex items-center justify-between gap-3"
              >
                <div className="flex items-center gap-3 min-w-0">
                  <div className="w-9 h-9 rounded-lg bg-[#F2EFE9] text-[#1B4332] flex items-center justify-center shrink-0">
                    <Icon className="w-4 h-4" aria-hidden="true" />
                  </div>
                  <span className="text-sm font-medium text-[#252525] truncate">
                    {item.label}
                  </span>
                </div>
                <ArrowRight className="w-4 h-4 text-[#647067] shrink-0" aria-hidden="true" />
              </Link>
            );
          })}
        </div>
      </section>
    </div>
  );
}
