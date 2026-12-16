import { useState } from 'react';
import {
  CheckCircle2,
  Loader2,
  RotateCcw,
  X,
  XCircle,
} from 'lucide-react';
import StatusBadge from '../StatusBadge';

function getStatusVariant(status) {
  if (status === 'reviewed') return 'emerald';
  if (status === 'submitted') return 'blue';
  return 'amber';
}

function formatDateTime(isoString) {
  if (!isoString) return 'â€”';
  const date = new Date(isoString);
  if (Number.isNaN(date.getTime())) return 'â€”';
  return date.toLocaleString(undefined, {
    year: 'numeric',
    month: 'short',
    day: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  });
}

export default function AdminLogDetail({
  log,
  onReview,
  onReopen,
  onClose,
}) {
  const [isReviewing, setIsReviewing] = useState(false);
  const [showReopenBox, setShowReopenBox] = useState(false);
  const [reopenReason, setReopenReason] = useState('');
  const [isReopening, setIsReopening] = useState(false);
  const [actionError, setActionError] = useState('');

  const canReview = log.status === 'submitted';
  const canReopen = log.status === 'submitted' || log.status === 'reviewed';

  async function handleReviewClick() {
    setActionError('');
    setIsReviewing(true);
    try {
      await onReview(log.id);
    } catch (err) {
      setActionError(err?.message || 'Unable to mark log as reviewed.');
    } finally {
      setIsReviewing(false);
    }
  }

  async function handleConfirmReopen(event) {
    event.preventDefault();
    setActionError('');
    setIsReopening(true);
    try {
      await onReopen(log.id, reopenReason.trim());
      setShowReopenBox(false);
      setReopenReason('');
    } catch (err) {
      setActionError(err?.message || 'Unable to reopen daily log.');
    } finally {
      setIsReopening(false);
    }
  }

  const summary = log.attendanceSummary || {
    totalStudents: 0,
    presentCount: 0,
    absentCount: 0,
  };

  return (
    <div className="bg-white rounded-xl border border-[#E5E0D5] p-5 sm:p-6 shadow-xs space-y-6">
      {/* Header */}
      <div className="flex items-start justify-between gap-3">
        <div>
          <div className="flex items-center gap-2 flex-wrap">
            <h2 className="text-base sm:text-lg font-semibold text-[#252525]">
              {log.className}
              {log.classSection ? ` - ${log.classSection}` : ''} &bull;{' '}
              {log.logDate}
            </h2>
            <StatusBadge variant={getStatusVariant(log.status)}>
              {log.status}
            </StatusBadge>
          </div>
          <p className="mt-1 text-xs text-[#647067]">
            Teacher: <strong>{log.teacherName || 'Teacher'}</strong>
            {log.teacherEmail ? ` (${log.teacherEmail})` : ''}
          </p>
        </div>

        <button
          type="button"
          onClick={onClose}
          className="p-1.5 rounded-lg text-[#647067] hover:text-[#252525] hover:bg-[#F2EFE9]"
          aria-label="Close log details"
        >
          <X className="w-4 h-4" aria-hidden="true" />
        </button>
      </div>

      {actionError && (
        <div
          role="alert"
          className="rounded-lg border border-red-200 bg-red-50 px-3.5 py-2.5 text-sm text-red-700"
        >
          {actionError}
        </div>
      )}

      {log.status === 'draft' && (
        <div className="rounded-lg border border-amber-200 bg-amber-50 px-3.5 py-2.5 text-xs text-amber-800">
          This log is currently a draft. Teachers must submit a daily log before it can be reviewed.
        </div>
      )}

      {/* Lesson Details */}
      <div className="space-y-4 pt-4 border-t border-[#E5E0D5]">
        <h3 className="text-xs font-semibold uppercase tracking-wider text-[#647067]">
          Classroom Details
        </h3>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-4 text-sm">
          <div className="bg-[#F2EFE9] rounded-lg border border-[#E5E0D5] p-3.5">
            <p className="text-xs font-medium text-[#647067] mb-1">
              Topics Taught
            </p>
            <p className="text-[#252525] whitespace-pre-wrap">
              {log.topicsTaught || 'â€”'}
            </p>
          </div>

          <div className="bg-[#F2EFE9] rounded-lg border border-[#E5E0D5] p-3.5">
            <p className="text-xs font-medium text-[#647067] mb-1">
              Activities Conducted
            </p>
            <p className="text-[#252525] whitespace-pre-wrap">
              {log.activities || 'â€”'}
            </p>
          </div>

          <div className="bg-[#F2EFE9] rounded-lg border border-[#E5E0D5] p-3.5">
            <p className="text-xs font-medium text-[#647067] mb-1">
              Homework Assigned
            </p>
            <p className="text-[#252525] whitespace-pre-wrap">
              {log.homework || 'â€”'}
            </p>
          </div>

          <div className="bg-[#F2EFE9] rounded-lg border border-[#E5E0D5] p-3.5">
            <p className="text-xs font-medium text-[#647067] mb-1">
              General Notes
            </p>
            <p className="text-[#252525] whitespace-pre-wrap">
              {log.notes || 'â€”'}
            </p>
          </div>
        </div>
      </div>

      {/* Attendance */}
      <div className="space-y-3 pt-4 border-t border-[#E5E0D5]">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h3 className="text-xs font-semibold uppercase tracking-wider text-[#647067]">
            Student Attendance
          </h3>
          <div className="flex items-center gap-3 text-xs font-medium">
            <span className="text-[#252525]">
              Total: <strong>{summary.totalStudents}</strong>
            </span>
            <span className="text-emerald-700">
              Present: <strong>{summary.presentCount}</strong>
            </span>
            <span className="text-red-700">
              Absent: <strong>{summary.absentCount}</strong>
            </span>
          </div>
        </div>

        {!log.attendance || log.attendance.length === 0 ? (
          <p className="text-xs text-[#647067]">No attendance records.</p>
        ) : (
          <div className="border border-[#E5E0D5] rounded-lg divide-y divide-[#E5E0D5] max-h-64 overflow-y-auto">
            {log.attendance.map((item) => (
              <div
                key={item.id}
                className="px-3.5 py-2.5 flex items-center justify-between gap-3 text-sm"
              >
                <div className="min-w-0">
                  <span className="font-medium text-[#252525]">
                    {item.rollNumber}. {item.fullName}
                  </span>
                  {item.admissionNumber && (
                    <span className="ml-2 text-xs text-[#647067]">
                      ({item.admissionNumber})
                    </span>
                  )}
                </div>
                <span
                  className={`inline-flex items-center gap-1 text-xs font-medium px-2 py-0.5 rounded-full border ${
                    item.status === 'present'
                      ? 'border-emerald-200 bg-emerald-50 text-emerald-700'
                      : 'border-red-200 bg-red-50 text-red-700'
                  }`}
                >
                  {item.status === 'present' ? (
                    <CheckCircle2 className="w-3.5 h-3.5" aria-hidden="true" />
                  ) : (
                    <XCircle className="w-3.5 h-3.5" aria-hidden="true" />
                  )}
                  <span>{item.status === 'present' ? 'Present' : 'Absent'}</span>
                </span>
              </div>
            ))}
          </div>
        )}
      </div>

      {/* Student Observations */}
      <div className="space-y-3 pt-4 border-t border-[#E5E0D5]">
        <h3 className="text-xs font-semibold uppercase tracking-wider text-[#647067]">
          Individual Student Observations
        </h3>
        {!log.observations || log.observations.length === 0 ? (
          <p className="text-xs text-[#647067]">
            No individual student observations recorded.
          </p>
        ) : (
          <div className="border border-[#E5E0D5] rounded-lg divide-y divide-[#E5E0D5]">
            {log.observations.map((obs) => (
              <div key={obs.id} className="p-3 text-sm">
                <p className="font-medium text-[#252525]">
                  {obs.rollNumber}. {obs.fullName}
                </p>
                <p className="text-[#647067] mt-0.5 whitespace-pre-wrap">
                  {obs.observationText}
                </p>
              </div>
            ))}
          </div>
        )}
      </div>

      {/* Review & Reopen Audit Metadata */}
      {(log.reviewedAt || log.reopenedAt) && (
        <div className="space-y-2 pt-4 border-t border-[#E5E0D5] text-xs text-[#647067]">
          <h3 className="font-semibold uppercase tracking-wider text-[#647067]">
            Audit Metadata
          </h3>
          {log.reviewedAt && (
            <p>
              {log.status === 'reviewed' ? 'Reviewed' : 'Last reviewed'} by{' '}
              <strong>{log.reviewedByName || log.reviewedByUid}</strong> on{' '}
              {formatDateTime(log.reviewedAt)}
            </p>
          )}
          {log.reopenedAt && (
            <p>
              Reopened by{' '}
              <strong>{log.reopenedByName || log.reopenedByUid}</strong> on{' '}
              {formatDateTime(log.reopenedAt)}
              {log.reopenReason ? ` â€” Reason: "${log.reopenReason}"` : ''}
            </p>
          )}
        </div>
      )}

      {/* Reopen Confirmation Box */}
      {showReopenBox && canReopen && (
        <form
          onSubmit={handleConfirmReopen}
          className="rounded-lg border border-amber-200 bg-amber-50/70 p-4 space-y-3"
        >
          <p className="text-sm font-medium text-[#252525]">
            Reopen this daily log for teacher correction?
          </p>
          <p className="text-xs text-[#647067]">
            The log will return to Draft status so the teacher can update and resubmit it. Existing attendance and observations will be preserved.
          </p>
          <div>
            <label
              htmlFor="reopen-reason"
              className="block text-xs font-medium text-[#252525] mb-1"
            >
              Correction Note / Reason (Optional)
            </label>
            <input
              id="reopen-reason"
              type="text"
              maxLength={500}
              value={reopenReason}
              onChange={(e) => setReopenReason(e.target.value)}
              disabled={isReopening}
              placeholder="e.g., Please update Roll No. 4 attendance"
              className="w-full rounded-lg border border-[#E5E0D5] bg-white px-3 py-2 text-sm text-[#252525] placeholder:text-[#647067]/70 focus:border-[#1B4332] focus:outline-none focus:ring-2 focus:ring-[#1B4332]/20"
            />
          </div>
          <div className="flex items-center justify-end gap-2">
            <button
              type="button"
              disabled={isReopening}
              onClick={() => {
                setShowReopenBox(false);
                setReopenReason('');
              }}
              className="rounded-lg border border-[#E5E0D5] bg-white px-3 py-1.5 text-xs font-medium text-[#252525] hover:bg-[#F2EFE9]"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={isReopening}
              className="inline-flex items-center gap-1.5 rounded-lg bg-amber-700 px-3 py-1.5 text-xs font-medium text-white hover:bg-amber-800 disabled:opacity-60"
            >
              {isReopening && (
                <Loader2 className="w-3.5 h-3.5 animate-spin" aria-hidden="true" />
              )}
              <span>Confirm Reopen</span>
            </button>
          </div>
        </form>
      )}

      {/* Actions */}
      <div className="pt-4 border-t border-[#E5E0D5] flex flex-wrap items-center justify-end gap-3">
        <button
          type="button"
          onClick={onClose}
          disabled={isReviewing || isReopening}
          className="rounded-lg border border-[#E5E0D5] bg-white px-4 py-2 text-sm font-medium text-[#252525] hover:bg-[#F2EFE9] disabled:opacity-50"
        >
          Close
        </button>

        {canReopen && !showReopenBox && (
          <button
            type="button"
            disabled={isReviewing}
            onClick={() => setShowReopenBox(true)}
            className="inline-flex items-center gap-1.5 rounded-lg border border-amber-300 bg-amber-50 px-4 py-2 text-sm font-medium text-amber-800 hover:bg-amber-100 disabled:opacity-50"
          >
            <RotateCcw className="w-4 h-4" aria-hidden="true" />
            <span>Reopen for Correction</span>
          </button>
        )}

        {canReview && (
          <button
            type="button"
            disabled={isReviewing || isReopening}
            onClick={handleReviewClick}
            className="inline-flex items-center gap-1.5 rounded-lg bg-emerald-700 px-4 py-2 text-sm font-medium text-white hover:bg-emerald-800 disabled:opacity-60 transition-colors"
          >
            {isReviewing ? (
              <Loader2 className="w-4 h-4 animate-spin" aria-hidden="true" />
            ) : (
              <CheckCircle2 className="w-4 h-4" aria-hidden="true" />
            )}
            <span>Mark as Reviewed</span>
          </button>
        )}
      </div>
    </div>
  );
}
