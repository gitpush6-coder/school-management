import {
  ChevronLeft,
  ChevronRight,
  ClipboardList,
  Edit2,
  Eye,
  Loader2,
  RefreshCw,
} from 'lucide-react';
import StatusBadge from '../StatusBadge';

function getStatusVariant(status) {
  if (status === 'reviewed') return 'emerald';
  if (status === 'submitted') return 'blue';
  return 'amber';
}

export default function DailyLogList({
  logs,
  pagination,
  loading,
  error,
  openingLogId,
  onRetry,
  onOpenLog,
  onPageChange,
}) {
  if (loading) {
    return (
      <div className="bg-white rounded-xl border border-[#E5E0D5] p-10 text-center shadow-xs">
        <div className="inline-flex items-center gap-2.5 text-sm font-medium text-[#647067]">
          <Loader2 className="w-5 h-5 animate-spin text-[#1B4332]" aria-hidden="true" />
          <span>Loading daily logs...</span>
        </div>
      </div>
    );
  }

  if (error) {
    return (
      <div className="bg-white rounded-xl border border-red-200 p-8 text-center shadow-xs">
        <p className="text-sm font-medium text-red-700">{error}</p>
        <button
          type="button"
          onClick={onRetry}
          className="mt-4 inline-flex items-center gap-2 rounded-lg border border-[#E5E0D5] bg-white px-4 py-2 text-sm font-medium text-[#252525] hover:bg-[#F2EFE9]"
        >
          <RefreshCw className="w-4 h-4" aria-hidden="true" />
          Retry
        </button>
      </div>
    );
  }

  if (!logs || logs.length === 0) {
    return (
      <div className="bg-white rounded-xl border border-[#E5E0D5] p-10 text-center shadow-xs">
        <div className="mx-auto mb-3 w-11 h-11 rounded-xl bg-[#E8F3EC] text-[#1B4332] flex items-center justify-center">
          <ClipboardList className="w-5 h-5" aria-hidden="true" />
        </div>
        <h2 className="text-base font-semibold text-[#252525]">
          No daily logs found
        </h2>
        <p className="mt-1.5 text-sm text-[#647067] max-w-md mx-auto">
          Use New Daily Log to record classroom attendance, topics taught, and student observations.
        </p>
      </div>
    );
  }

  function renderActionButton(log) {
    const isOpening = openingLogId === log.id;
    const isDraft = log.status === 'draft';
    return (
      <button
        type="button"
        disabled={isOpening}
        onClick={() => onOpenLog(log.id)}
        className="inline-flex items-center gap-1.5 rounded-lg border border-[#E5E0D5] bg-white px-2.5 py-1.5 text-xs font-medium text-[#252525] hover:bg-[#F2EFE9] disabled:opacity-50"
      >
        {isOpening ? (
          <Loader2 className="w-3.5 h-3.5 animate-spin" aria-hidden="true" />
        ) : isDraft ? (
          <Edit2 className="w-3.5 h-3.5" aria-hidden="true" />
        ) : (
          <Eye className="w-3.5 h-3.5" aria-hidden="true" />
        )}
        <span>{isDraft ? 'Edit Draft' : 'View'}</span>
      </button>
    );
  }

  return (
    <div className="bg-white rounded-xl border border-[#E5E0D5] shadow-xs overflow-hidden">
      <div className="hidden md:block overflow-x-auto">
        <table className="w-full text-left border-collapse">
          <thead>
            <tr className="border-b border-[#E5E0D5] bg-[#F2EFE9] text-xs font-semibold uppercase tracking-wider text-[#647067]">
              <th className="py-3 px-4">Date</th>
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
                  {renderActionButton(log)}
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
              {renderActionButton(log)}
            </div>
          </div>
        ))}
      </div>

      {pagination && pagination.totalItems > 0 && (
        <div className="border-t border-[#E5E0D5] bg-[#F2EFE9]/70 px-4 py-3 flex flex-wrap items-center justify-between gap-3 text-xs text-[#647067]">
          <span>
            Page {pagination.page} of {pagination.totalPages} ({pagination.totalItems}{' '}
            {pagination.totalItems === 1 ? 'log' : 'logs'})
          </span>
          <div className="inline-flex items-center gap-2">
            <button
              type="button"
              disabled={!pagination.hasPrevPage}
              onClick={() => onPageChange(pagination.page - 1)}
              className="inline-flex items-center gap-1 rounded-lg border border-[#E5E0D5] bg-white px-2.5 py-1.5 font-medium text-[#252525] hover:bg-[#F2EFE9] disabled:opacity-50"
            >
              <ChevronLeft className="w-3.5 h-3.5" aria-hidden="true" />
              <span>Previous</span>
            </button>
            <button
              type="button"
              disabled={!pagination.hasNextPage}
              onClick={() => onPageChange(pagination.page + 1)}
              className="inline-flex items-center gap-1 rounded-lg border border-[#E5E0D5] bg-white px-2.5 py-1.5 font-medium text-[#252525] hover:bg-[#F2EFE9] disabled:opacity-50"
            >
              <span>Next</span>
              <ChevronRight className="w-3.5 h-3.5" aria-hidden="true" />
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
