import { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  Users,
  GraduationCap,
  FileText,
  ClipboardList,
  BookOpen,
  CalendarDays,
  ArrowRight,
  CheckCircle2,
  Clock,
  Loader2,
  RefreshCw,
  Settings,
} from 'lucide-react';
import PageHeader from '../components/PageHeader';
import StatCard from '../components/StatCard';
import StatusBadge from '../components/StatusBadge';
import { getAdminDashboard } from '../services/dashboardService';

const QUICK_LINKS = [
  { label: 'Teachers', path: '/admin/teachers', icon: Users },
  { label: 'Classes', path: '/admin/classes', icon: BookOpen },
  { label: 'Students', path: '/admin/students', icon: GraduationCap },
  { label: 'Settings', path: '/admin/settings', icon: Settings },
];

function getStatusVariant(status) {
  if (status === 'reviewed') return 'green';
  if (status === 'submitted') return 'blue';
  return 'gold';
}

export default function DashboardPage() {
  const [summary, setSummary] = useState({
    activeTeachers: 0,
    activeStudents: 0,
    activeClasses: 0,
    pendingReviews: 0,
    reviewedLogs: 0,
  });
  const [recentLogs, setRecentLogs] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const loadDashboard = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const data = await getAdminDashboard();
      setSummary(data.summary);
      setRecentLogs(data.recentLogs);
    } catch (err) {
      setError(err?.message || 'Failed to load dashboard overview.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadDashboard();
  }, [loadDashboard]);

  const overviewStats = [
    {
      label: 'Active Teachers',
      value: loading ? '—' : summary.activeTeachers,
      helperText: 'Currently active teacher accounts',
      icon: Users,
    },
    {
      label: 'Active Students',
      value: loading ? '—' : summary.activeStudents,
      helperText: 'Enrolled active students',
      icon: GraduationCap,
    },
    {
      label: 'Active Classes',
      value: loading ? '—' : summary.activeClasses,
      helperText: 'Active grade sections',
      icon: BookOpen,
    },
    {
      label: 'Pending Reviews',
      value: loading ? '—' : summary.pendingReviews,
      helperText: 'Submitted logs awaiting review',
      icon: Clock,
    },
    {
      label: 'Reviewed Daily Logs',
      value: loading ? '—' : summary.reviewedLogs,
      helperText: 'Completed admin reviews',
      icon: CheckCircle2,
    },
  ];

  return (
    <div className="space-y-8">
      <PageHeader
        title="Dashboard"
        subtitle="Manage teaching activities, daily logs, schedules, and school operations for Aasha School."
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
      <section aria-label="Overview statistics">
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-5 gap-4">
          {overviewStats.map((stat) => (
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

      {/* Recent Daily Logs */}
      <section aria-label="Recent daily logs">
        <div className="flex items-center justify-between gap-3 mb-4">
          <h2 className="text-base font-semibold text-[#252525]">
            Recent Daily Logs
          </h2>
          <Link
            to="/admin/reports"
            className="inline-flex items-center gap-1 text-sm font-medium text-[#1B4332] hover:text-[#143326]"
          >
            <span>View all logs</span>
            <ArrowRight className="w-4 h-4" aria-hidden="true" />
          </Link>
        </div>

        <div className="bg-white rounded-xl border border-[#E5E0D5] shadow-xs overflow-hidden">
          {loading ? (
            <div className="p-8 text-center">
              <div className="inline-flex items-center gap-2 text-sm text-[#647067]">
                <Loader2 className="w-4 h-4 animate-spin text-[#1B4332]" aria-hidden="true" />
                <span>Loading recent daily logs...</span>
              </div>
            </div>
          ) : recentLogs.length === 0 ? (
            <div className="p-8 text-center text-sm text-[#647067]">
              No daily logs have been recorded yet.
            </div>
          ) : (
            <>
              <div className="hidden md:block overflow-x-auto">
                <table className="w-full text-left border-collapse">
                  <thead>
                    <tr className="border-b border-[#E5E0D5] bg-[#F2EFE9]/70 text-xs font-semibold uppercase tracking-wider text-[#647067]">
                      <th className="py-3 px-4">Date</th>
                      <th className="py-3 px-4">Teacher</th>
                      <th className="py-3 px-4">Class</th>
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
                        <td className="py-3 px-4 text-[#252525] whitespace-nowrap">
                          {log.teacherName || '—'}
                        </td>
                        <td className="py-3 px-4 text-[#647067] whitespace-nowrap">
                          {log.className}
                          {log.classSection ? ` - ${log.classSection}` : ''}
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
                    <p className="text-xs text-[#647067]">
                      Teacher: {log.teacherName || '—'} &bull;{' '}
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

      {/* Core Modules */}
      <section aria-label="Main modules">
        <h2 className="text-base font-semibold text-[#252525] mb-4">
          Core Modules
        </h2>
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-5">
          {/* Module 1 */}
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
                Create printable learning activities for Nursery through Class 4.
              </p>
              <p className="mt-3 text-xs font-medium text-[#647067]">
                Languages: English, Marathi and Hindi
              </p>
            </div>
            <div className="mt-6 pt-4 border-t border-[#E5E0D5]">
              <Link
                to="/admin/worksheets"
                className="inline-flex items-center gap-1.5 text-sm font-medium text-[#1B4332] hover:text-[#143326]"
              >
                Open Worksheet Generator
                <ArrowRight className="w-4 h-4" aria-hidden="true" />
              </Link>
            </div>
          </div>

          {/* Module 2 */}
          <div className="bg-white rounded-xl border border-[#E5E0D5] p-6 shadow-xs flex flex-col justify-between hover:border-[#2D6A4F]/35 transition-colors">
            <div>
              <div className="flex items-center justify-between gap-2 mb-4">
                <div className="w-10 h-10 rounded-lg bg-[#E8F3EC] text-[#1B4332] flex items-center justify-center">
                  <ClipboardList className="w-5 h-5" aria-hidden="true" />
                </div>
                <StatusBadge variant="green">Active</StatusBadge>
              </div>
              <h3 className="text-base font-semibold text-[#252525]">
                Daily Logs &amp; Review
              </h3>
              <p className="mt-2 text-sm text-[#647067] leading-relaxed">
                Inspect teacher daily logs, review attendance, and reopen submissions for correction.
              </p>
            </div>
            <div className="mt-6 pt-4 border-t border-[#E5E0D5]">
              <Link
                to="/admin/reports"
                className="inline-flex items-center gap-1.5 text-sm font-medium text-[#1B4332] hover:text-[#143326]"
              >
                Open Daily Logs &amp; Reports
                <ArrowRight className="w-4 h-4" aria-hidden="true" />
              </Link>
            </div>
          </div>

          {/* Module 3 */}
          <div className="bg-white rounded-xl border border-[#E5E0D5] p-6 shadow-xs flex flex-col justify-between hover:border-[#2D6A4F]/35 transition-colors">
            <div>
              <div className="flex items-center justify-between gap-2 mb-4">
                <div className="w-10 h-10 rounded-lg bg-[#E8F3EC] text-[#1B4332] flex items-center justify-center">
                  <CalendarDays className="w-5 h-5" aria-hidden="true" />
                </div>
                <StatusBadge variant="green">Active</StatusBadge>
              </div>
              <h3 className="text-base font-semibold text-[#252525]">
                Timetable &amp; Substitutes
              </h3>
              <p className="mt-2 text-sm text-[#647067] leading-relaxed">
                Manage Monday–Saturday class schedules, teacher absences, and substitute coverage.
              </p>
            </div>
            <div className="mt-6 pt-4 border-t border-[#E5E0D5]">
              <Link
                to="/admin/timetable"
                className="inline-flex items-center gap-1.5 text-sm font-medium text-[#1B4332] hover:text-[#143326]"
              >
                Open Timetable &amp; Substitutes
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
