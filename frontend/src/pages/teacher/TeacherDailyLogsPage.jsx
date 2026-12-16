import { useCallback, useEffect, useState } from 'react';
import { ClipboardList, Plus, RefreshCw } from 'lucide-react';
import PageHeader from '../../components/PageHeader';
import DailyLogForm from '../../components/logs/DailyLogForm';
import DailyLogList from '../../components/logs/DailyLogList';
import { getTeacherClasses } from '../../services/classService';
import {
  getTeacherLogs,
  getTeacherLogById,
  createTeacherLog,
  updateTeacherLog,
} from '../../services/dailyLogService';

export default function TeacherDailyLogsPage() {
  const [assignedClasses, setAssignedClasses] = useState([]);
  const [logs, setLogs] = useState([]);
  const [pagination, setPagination] = useState(null);

  const [page, setPage] = useState(1);
  const [classFilter, setClassFilter] = useState('');
  const [dateFilter, setDateFilter] = useState('');
  const [statusFilter, setStatusFilter] = useState('');

  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState('');
  const [feedback, setFeedback] = useState(null);

  const [showCreateForm, setShowCreateForm] = useState(false);
  const [activeLog, setActiveLog] = useState(null);
  const [openingLogId, setOpeningLogId] = useState(null);

  const fetchClasses = useCallback(async () => {
    try {
      const list = await getTeacherClasses();
      setAssignedClasses(list);
    } catch {
      // Handled gracefully if empty
    }
  }, []);

  const fetchLogs = useCallback(async () => {
    setLoading(true);
    setLoadError('');
    try {
      const result = await getTeacherLogs({
        page,
        pageSize: 20,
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
  }, [page, classFilter, dateFilter, statusFilter]);

  useEffect(() => {
    fetchClasses();
  }, [fetchClasses]);

  useEffect(() => {
    fetchLogs();
  }, [fetchLogs]);

  async function handleOpenLog(logId) {
    setFeedback(null);
    setOpeningLogId(logId);
    try {
      const fullLog = await getTeacherLogById(logId);
      setShowCreateForm(false);
      setActiveLog(fullLog);
    } catch (err) {
      setFeedback({
        type: 'error',
        message: err?.message || 'Unable to load daily log details.',
      });
    } finally {
      setOpeningLogId(null);
    }
  }

  async function handleSaveLog(payload) {
    setFeedback(null);
    if (payload.existingLogId) {
      await updateTeacherLog(payload.existingLogId, {
        topicsTaught: payload.topicsTaught,
        activities: payload.activities,
        homework: payload.homework,
        notes: payload.notes,
        status: payload.status,
        attendance: payload.attendance,
        observations: payload.observations,
      });
    } else {
      await createTeacherLog({
        classId: payload.classId,
        logDate: payload.logDate,
        topicsTaught: payload.topicsTaught,
        activities: payload.activities,
        homework: payload.homework,
        notes: payload.notes,
        status: payload.status,
        attendance: payload.attendance,
        observations: payload.observations,
      });
    }

    setShowCreateForm(false);
    setActiveLog(null);
    setPage(1);
    await fetchLogs();
    setFeedback({
      type: 'success',
      message:
        payload.status === 'submitted'
          ? 'Daily log submitted successfully.'
          : 'Daily log saved as draft.',
    });
  }

  return (
    <div className="space-y-6">
      <PageHeader
        title="Daily Logs"
        subtitle="Record daily student attendance, classroom topics, and individual observations."
        action={
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={fetchLogs}
              disabled={loading}
              className="inline-flex items-center gap-1.5 rounded-lg border border-[#E5E0D5] bg-white px-3 py-2 text-sm font-medium text-[#252525] hover:bg-[#F2EFE9] disabled:opacity-50"
            >
              <RefreshCw className="w-4 h-4" aria-hidden="true" />
              <span className="hidden sm:inline">Refresh</span>
            </button>
            {!showCreateForm && !activeLog && (
              <button
                type="button"
                disabled={assignedClasses.length === 0}
                onClick={() => {
                  setFeedback(null);
                  setShowCreateForm(true);
                }}
                className="inline-flex items-center gap-2 rounded-lg bg-[#1B4332] px-4 py-2 text-sm font-medium text-white hover:bg-[#143326] disabled:opacity-50 disabled:cursor-not-allowed transition-colors"
              >
                <Plus className="w-4 h-4" aria-hidden="true" />
                <span>New Daily Log</span>
              </button>
            )}
          </div>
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

      {assignedClasses.length === 0 && !loading && (
        <div className="rounded-lg border border-amber-200 bg-amber-50 px-4 py-3 text-sm text-amber-800 flex items-center gap-2">
          <ClipboardList className="w-4 h-4 shrink-0" aria-hidden="true" />
          <span>
            You do not have any active assigned classes yet. New daily logs can be created once a class is assigned.
          </span>
        </div>
      )}

      {showCreateForm && (
        <DailyLogForm
          assignedClasses={assignedClasses}
          onSave={handleSaveLog}
          onCancel={() => setShowCreateForm(false)}
        />
      )}

      {activeLog && (
        <DailyLogForm
          key={activeLog.id}
          assignedClasses={assignedClasses}
          existingLog={activeLog}
          onSave={handleSaveLog}
          onCancel={() => setActiveLog(null)}
        />
      )}

      {/* Filters */}
      <div className="bg-white rounded-xl border border-[#E5E0D5] p-4 shadow-xs grid grid-cols-1 sm:grid-cols-3 gap-4">
        <div>
          <label
            htmlFor="log-filter-class"
            className="block text-xs font-medium text-[#647067] mb-1"
          >
            Filter by Class
          </label>
          <select
            id="log-filter-class"
            value={classFilter}
            onChange={(e) => {
              setClassFilter(e.target.value);
              setPage(1);
            }}
            className="w-full rounded-lg border border-[#E5E0D5] bg-white px-3 py-2 text-sm text-[#252525] focus:border-[#1B4332] focus:outline-none focus:ring-2 focus:ring-[#1B4332]/20"
          >
            <option value="">All Assigned Classes</option>
            {assignedClasses.map((c) => (
              <option key={c.id} value={c.id}>
                {c.name}
                {c.section ? ` - ${c.section}` : ''} ({c.academicYear})
              </option>
            ))}
          </select>
        </div>

        <div>
          <label
            htmlFor="log-filter-date"
            className="block text-xs font-medium text-[#647067] mb-1"
          >
            Filter by Date
          </label>
          <input
            id="log-filter-date"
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
            htmlFor="log-filter-status"
            className="block text-xs font-medium text-[#647067] mb-1"
          >
            Filter by Status
          </label>
          <select
            id="log-filter-status"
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

      <DailyLogList
        logs={logs}
        pagination={pagination}
        loading={loading}
        error={loadError}
        openingLogId={openingLogId}
        onRetry={fetchLogs}
        onOpenLog={handleOpenLog}
        onPageChange={setPage}
      />
    </div>
  );
}
