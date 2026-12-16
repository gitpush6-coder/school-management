import { useCallback, useEffect, useState } from 'react';
import {
  ChevronLeft,
  ChevronRight,
  ClipboardList,
  Eye,
  Loader2,
  RefreshCw,
} from 'lucide-react';
import PageHeader from '../components/PageHeader';
import StatusBadge from '../components/StatusBadge';
import AdminLogDetail from '../components/logs/AdminLogDetail';
import { getTeachers } from '../services/teacherService';
import { getClasses } from '../services/classService';
import {
  getAdminLogs,
  getAdminLogById,
  reviewAdminLog,
  reopenAdminLog,
} from '../services/dailyLogService';

function getStatusVariant(status) {
  if (status === 'reviewed') return 'emerald';
  if (status === 'submitted') return 'blue';
  return 'amber';
}

export default function ReportsPage() {
  const [teachers, setTeachers] = useState([]);
  const [classes, setClasses] = useState([]);
  const [logs, setLogs] = useState([]);
  const [pagination, setPagination] = useState(null);

  const [page, setPage] = useState(1);
  const [teacherFilter, setTeacherFilter] = useState('');
  const [classFilter, setClassFilter] = useState('');
  const [dateFilter, setDateFilter] = useState('');
  const [statusFilter, setStatusFilter] = useState('');

  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState('');
  const [feedback, setFeedback] = useState(null);

  const [selectedLog, setSelectedLog] = useState(null);
  const [openingLogId, setOpeningLogId] = useState(null);

  const fetchFilterOptions = useCallback(async () => {
    try {
      const [teacherList, classList] = await Promise.all([
        getTeachers(),
        getClasses(),
      ]);
      setTeachers(teacherList);
      setClasses(classList);
    } catch {
      // Filter options fail silently if unavailable
    }
  }, []);

  const fetchLogs = useCallback(async () => {
    setLoading(true);
    setLoadError('');
    try {
      const result = await getAdminLogs({
        page,
        pageSize: 20,
        teacherUid: teacherFilter,
        classId: classFilter,
        logDate: dateFilter,
        status: statusFilter,
      });
      setLogs(result.logs);
      setPagination(result.pagination);
    } catch (err) {
      setLoadError(err?.message || 'Failed to load daily logs.');
    } finally {
      setLoading(false);
    }
  }, [page, teacherFilter, classFilter, dateFilter, statusFilter]);

  useEffect(() => {
    fetchFilterOptions();
  }, [fetchFilterOptions]);

  useEffect(() => {
    fetchLogs();
  }, [fetchLogs]);

  async function handleInspect(logId) {
    setFeedback(null);
    setOpeningLogId(logId);
    try {
      const fullLog = await getAdminLogById(logId);
      setSelectedLog(fullLog);
    } catch (err) {
      setFeedback({
        type: 'error',
        message: err?.message || 'Unable to load daily log details.',
      });
    } finally {
      setOpeningLogId(null);
    }
  }

  async function handleReview(logId) {
    setFeedback(null);
    await reviewAdminLog(logId);
    const updatedDetail = await getAdminLogById(logId);
    setSelectedLog(updatedDetail);
    await fetchLogs();
    setFeedback({
      type: 'success',
      message: 'Daily log marked as reviewed.',
    });
  }

  async function handleReopen(logId, reason) {
    setFeedback(null);
    await reopenAdminLog(logId, reason);
    const updatedDetail = await getAdminLogById(logId);
    setSelectedLog(updatedDetail);
    await fetchLogs();
    setFeedback({
      type: 'success',
      message: 'Daily log reopened as draft for teacher correction.',
    });
  }

  return (
    <div className="space-y-6">
      <PageHeader
        title="Daily Logs & Reports"
        subtitle="Inspect teacher daily logs, review attendance, and reopen logs for correction when needed."
        action={
          <button
            type="button"
            onClick={fetchLogs}
            disabled={loading}
            className="inline-flex items-center gap-1.5 rounded-lg border border-[#E5E0D5] bg-white px-3 py-2 text-sm font-medium text-[#252525] hover:bg-[#F2EFE9] disabled:opacity-50"
          >
            <RefreshCw className="w-4 h-4" aria-hidden="true" />
            <span>Refresh</span>
          </button>
        }
      />

      {feedback && (
        <div
          role="status"
          className={`rounded-lg border px-4 py-3 text-sm ${
            feedback.type === 'success'
              ? 'border-emerald-200 bg-emerald-50 text-emerald-800'
              : 'border-red-200 bg-red-50 text-red-700'
          }`}
        >
          {feedback.message}
        </div>
      )}

      {selectedLog && (
        <AdminLogDetail
          key={selectedLog.id + selectedLog.status}
          log={selectedLog}
          onReview={handleReview}
          onReopen={handleReopen}
          onClose={() => setSelectedLog(null)}
        />
      )}

      {/* Filters */}
      <div className="bg-white rounded-xl border border-[#E5E0D5] p-4 shadow-xs grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <div>
          <label
            htmlFor="admin-log-teacher"
            className="block text-xs font-medium text-[#647067] mb-1"
          >
            Filter by Teacher
          </label>
          <select
            id="admin-log-teacher"
            value={teacherFilter}
            onChange={(e) => {
              setTeacherFilter(e.target.value);
              setPage(1);
            }}
            className="w-full rounded-lg border border-[#E5E0D5] bg-white px-3 py-2 text-sm text-[#252525] focus:border-[#1B4332] focus:outline-none focus:ring-2 focus:ring-[#1B4332]/20"
          >
            <option value="">All Teachers</option>
            {teachers.map((t) => (
              <option key={t.uid} value={t.uid}>
                {t.displayName} ({t.email})
              </option>
            ))}
          </select>
        </div>

        <div>
          <label
            htmlFor="admin-log-class"
            className="block text-xs font-medium text-[#647067] mb-1"
          >
            Filter by Class
          </label>
          <select
            id="admin-log-class"
            value={classFilter}
            onChange={(e) => {
              setClassFilter(e.target.value);
              setPage(1);
            }}
            className="w-full rounded-lg border border-[#E5E0D5] bg-white px-3 py-2 text-sm text-[#252525] focus:border-[#1B4332] focus:outline-none focus:ring-2 focus:ring-[#1B4332]/20"
          >
            <option value="">All Classes</option>
            {classes.map((c) => (
              <option key={c.id} value={c.id}>
                {c.name}
                {c.section ? ` - ${c.section}` : ''} ({c.academicYear})
              </option>
            ))}
          </select>
        </div>

        <div>
          <label
            htmlFor="admin-log-date"
            className="block text-xs font-medium text-[#647067] mb-1"
          >
            Filter by Date
          </label>
          <input
            id="admin-log-date"
            type="date"
            value={dateFilter}
            onChange={(e) => {
              setDateFilter(e.target.value);
              setPage(1);
            }}
            className="w-full rounded-lg border border-[#E5E0D5] px-3 py-2 text-sm text-[#252525] focus:border-[#1B4332] focus:outline-none focus:ring-2 focus:ring-[#1B4332]/20"
          />
        </div>

        <div>
          <label
            htmlFor="admin-log-status"
            className="block text-xs font-medium text-[#647067] mb-1"
          >
            Filter by Status
          </label>
          <select
            id="admin-log-status"
            value={statusFilter}
            onChange={(e) => {
              setStatusFilter(e.target.value);
              setPage(1);
            }}
            className="w-full rounded-lg border border-[#E5E0D5] bg-white px-3 py-2 text-sm text-[#252525] focus:border-[#1B4332] focus:outline-none focus:ring-2 focus:ring-[#1B4332]/20"
          >
            <option value="">All Statuses</option>
            <option value="draft">Draft</option>
            <option value="submitted">Submitted</option>
            <option value="reviewed">Reviewed</option>
          </select>
        </div>
      </div>

      {/* Log List */}
      {loading ? (
        <div className="bg-white rounded-xl border border-[#E5E0D5] p-10 text-center shadow-xs">
          <div className="inline-flex items-center gap-2.5 text-sm font-medium text-[#647067]">
            <Loader2 className="w-5 h-5 animate-spin text-[#1B4332]" aria-hidden="true" />
            <span>Loading daily logs...</span>
          </div>
        </div>
      ) : loadError ? (
        <div className="bg-white rounded-xl border border-red-200 p-8 text-center shadow-xs">
          <p className="text-sm font-medium text-red-700">{loadError}</p>
          <button
            type="button"
            onClick={fetchLogs}
            className="mt-4 inline-flex items-center gap-2 rounded-lg border border-[#E5E0D5] bg-white px-4 py-2 text-sm font-medium text-[#252525] hover:bg-[#F2EFE9]"
          >
            <RefreshCw className="w-4 h-4" aria-hidden="true" />
            Retry
          </button>
        </div>
      ) : logs.length === 0 ? (
        <div className="bg-white rounded-xl border border-[#E5E0D5] p-10 text-center shadow-xs">
          <div className="mx-auto mb-3 w-11 h-11 rounded-xl bg-[#E8F3EC] text-[#1B4332] flex items-center justify-center">
            <ClipboardList className="w-5 h-5" aria-hidden="true" />
          </div>
          <h2 className="text-base font-semibold text-[#252525]">
            No daily logs found
          </h2>
          <p className="mt-1.5 text-sm text-[#647067] max-w-md mx-auto">
            No teacher daily logs match the selected filters.
          </p>
        </div>
      ) : (
        <div className="bg-white rounded-xl border border-[#E5E0D5] shadow-xs overflow-hidden">
          <div className="hidden md:block overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-[#E5E0D5] bg-[#F2EFE9] text-xs font-semibold uppercase tracking-wider text-[#647067]">
                  <th className="py-3 px-4">Date</th>
                  <th className="py-3 px-4">Teacher</th>
                  <th className="py-3 px-4">Class</th>
                  <th className="py-3 px-4">Topics Taught</th>
                  <th className="py-3 px-4">Attendance</th>
                  <th className="py-3 px-4">Status</th>
                  <th className="py-3 px-4 text-right">Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#E5E0D5] text-sm">
                {logs.map((log) => (
                  <tr key={log.id} className="hover:bg-[#F8F6F1]/70">
                    <td className="py-3.5 px-4 font-medium text-[#252525] whitespace-nowrap">
                      {log.logDate}
                    </td>
                    <td className="py-3.5 px-4 text-[#252525] whitespace-nowrap">
                      {log.teacherName || 'â€”'}
                    </td>
                    <td className="py-3.5 px-4 text-[#647067] whitespace-nowrap">
                      {log.className}
                      {log.classSection ? ` - ${log.classSection}` : ''}
                    </td>
                    <td className="py-3.5 px-4 text-[#252525] max-w-xs truncate">
                      {log.topicsTaught}
                    </td>
                    <td className="py-3.5 px-4 text-[#647067] whitespace-nowrap">
                      {log.attendanceSummary?.presentCount ?? 0} /{' '}
                      {log.attendanceSummary?.totalStudents ?? 0} Present
                    </td>
                    <td className="py-3.5 px-4">
                      <StatusBadge variant={getStatusVariant(log.status)}>
                        {log.status}
                      </StatusBadge>
                    </td>
                    <td className="py-3.5 px-4 text-right">
                      <button
                        type="button"
                        disabled={openingLogId === log.id}
                        onClick={() => handleInspect(log.id)}
                        className="inline-flex items-center gap-1.5 rounded-lg border border-[#E5E0D5] bg-white px-2.5 py-1.5 text-xs font-medium text-[#252525] hover:bg-[#F2EFE9] disabled:opacity-50"
                      >
                        {openingLogId === log.id ? (
                          <Loader2 className="w-3.5 h-3.5 animate-spin" aria-hidden="true" />
                        ) : (
                          <Eye className="w-3.5 h-3.5" aria-hidden="true" />
                        )}
                        <span>Inspect</span>
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          <div className="md:hidden divide-y divide-[#E5E0D5]">
            {logs.map((log) => (
              <div key={log.id} className="p-4 space-y-2.5">
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <p className="text-sm font-semibold text-[#252525]">
                      {log.className}
                      {log.classSection ? ` - ${log.classSection}` : ''} &bull;{' '}
                      {log.logDate}
                    </p>
                    <p className="text-xs text-[#647067] mt-0.5">
                      Teacher: {log.teacherName || 'â€”'}
                    </p>
                    <p className="text-xs text-[#647067] mt-1 line-clamp-2">
                      {log.topicsTaught}
                    </p>
                  </div>
                  <StatusBadge variant={getStatusVariant(log.status)}>
                    {log.status}
                  </StatusBadge>
                </div>
                <div className="flex items-center justify-between gap-2 pt-1">
                  <span className="text-xs text-[#647067]">
                    Attendance: {log.attendanceSummary?.presentCount ?? 0} /{' '}
                    {log.attendanceSummary?.totalStudents ?? 0} Present
                  </span>
                  <button
                    type="button"
                    disabled={openingLogId === log.id}
                    onClick={() => handleInspect(log.id)}
                    className="inline-flex items-center gap-1.5 rounded-lg border border-[#E5E0D5] bg-white px-2.5 py-1.5 text-xs font-medium text-[#252525] hover:bg-[#F2EFE9] disabled:opacity-50"
                  >
                    {openingLogId === log.id ? (
                      <Loader2 className="w-3.5 h-3.5 animate-spin" aria-hidden="true" />
                    ) : (
                      <Eye className="w-3.5 h-3.5" aria-hidden="true" />
                    )}
                    <span>Inspect</span>
                  </button>
                </div>
              </div>
            ))}
          </div>

          {pagination && pagination.totalItems > 0 && (
            <div className="border-t border-[#E5E0D5] bg-[#F2EFE9]/70 px-4 py-3 flex flex-wrap items-center justify-between gap-3 text-xs text-[#647067]">
              <span>
                Page {pagination.page} of {pagination.totalPages} (
                {pagination.totalItems}{' '}
                {pagination.totalItems === 1 ? 'log' : 'logs'})
              </span>
              <div className="inline-flex items-center gap-2">
                <button
                  type="button"
                  disabled={!pagination.hasPrevPage}
                  onClick={() => setPage(pagination.page - 1)}
                  className="inline-flex items-center gap-1 rounded-lg border border-[#E5E0D5] bg-white px-2.5 py-1.5 font-medium text-[#252525] hover:bg-[#F2EFE9] disabled:opacity-50"
                >
                  <ChevronLeft className="w-3.5 h-3.5" aria-hidden="true" />
                  <span>Previous</span>
                </button>
                <button
                  type="button"
                  disabled={!pagination.hasNextPage}
                  onClick={() => setPage(pagination.page + 1)}
                  className="inline-flex items-center gap-1 rounded-lg border border-[#E5E0D5] bg-white px-2.5 py-1.5 font-medium text-[#252525] hover:bg-[#F2EFE9] disabled:opacity-50"
                >
                  <span>Next</span>
                  <ChevronRight className="w-3.5 h-3.5" aria-hidden="true" />
                </button>
              </div>
            </div>
          )}
        </div>
      )}
    </div>
  );
}
