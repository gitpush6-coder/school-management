import { useState } from 'react';
import { Loader2, RefreshCw, Users } from 'lucide-react';
import StatusBadge from '../StatusBadge';

function formatDate(isoString) {
  if (!isoString) return 'â€”';
  const date = new Date(isoString);
  if (Number.isNaN(date.getTime())) return 'â€”';
  return date.toLocaleDateString(undefined, {
    year: 'numeric',
    month: 'short',
    day: 'numeric',
  });
}

export default function TeacherTable({
  teachers,
  loading,
  error,
  updatingUid,
  onRetry,
  onToggleStatus,
}) {
  const [confirmingUid, setConfirmingUid] = useState(null);

  if (loading) {
    return (
      <div className="bg-white rounded-xl border border-[#E5E0D5] p-10 text-center shadow-xs">
        <div className="inline-flex items-center gap-2.5 text-sm font-medium text-[#647067]">
          <Loader2 className="w-5 h-5 animate-spin text-[#1B4332]" aria-hidden="true" />
          <span>Loading teacher accounts...</span>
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

  if (!teachers || teachers.length === 0) {
    return (
      <div className="bg-white rounded-xl border border-[#E5E0D5] p-10 text-center shadow-xs">
        <div className="mx-auto mb-3 w-11 h-11 rounded-xl bg-[#E8F3EC] text-[#1B4332] flex items-center justify-center">
          <Users className="w-5 h-5" aria-hidden="true" />
        </div>
        <h2 className="text-base font-semibold text-[#252525]">
          No teacher accounts yet
        </h2>
        <p className="mt-1.5 text-sm text-[#647067] max-w-md mx-auto">
          Use the Add Teacher button to create your first teacher account.
        </p>
      </div>
    );
  }

  function renderAction(teacher) {
    const isUpdating = updatingUid === teacher.uid;

    if (teacher.isActive && confirmingUid === teacher.uid) {
      return (
        <div className="inline-flex items-center gap-2">
          <button
            type="button"
            disabled={isUpdating}
            onClick={() => {
              setConfirmingUid(null);
              onToggleStatus(teacher.uid, false);
            }}
            className="rounded-lg bg-red-600 px-2.5 py-1 text-xs font-medium text-white hover:bg-red-700 disabled:opacity-60"
          >
            Confirm
          </button>
          <button
            type="button"
            disabled={isUpdating}
            onClick={() => setConfirmingUid(null)}
            className="rounded-lg border border-[#E5E0D5] bg-white px-2.5 py-1 text-xs font-medium text-[#252525] hover:bg-[#F2EFE9]"
          >
            Cancel
          </button>
        </div>
      );
    }

    return (
      <button
        type="button"
        disabled={isUpdating}
        onClick={() => {
          if (teacher.isActive) {
            setConfirmingUid(teacher.uid);
          } else {
            onToggleStatus(teacher.uid, true);
          }
        }}
        className={`inline-flex items-center gap-1.5 rounded-lg border px-3 py-1.5 text-xs font-medium transition-colors disabled:opacity-60 ${
          teacher.isActive
            ? 'border-red-200 bg-red-50 text-red-700 hover:bg-red-100'
            : 'border-emerald-200 bg-emerald-50 text-emerald-700 hover:bg-emerald-100'
        }`}
      >
        {isUpdating && <Loader2 className="w-3.5 h-3.5 animate-spin" aria-hidden="true" />}
        <span>{teacher.isActive ? 'Deactivate' : 'Activate'}</span>
      </button>
    );
  }

  return (
    <div className="bg-white rounded-xl border border-[#E5E0D5] shadow-xs overflow-hidden">
      {/* Desktop Table */}
      <div className="hidden md:block overflow-x-auto">
        <table className="w-full text-left border-collapse">
          <thead>
            <tr className="border-b border-[#E5E0D5] bg-[#F2EFE9] text-xs font-semibold uppercase tracking-wider text-[#647067]">
              <th className="py-3 px-4">Name</th>
              <th className="py-3 px-4">Email</th>
              <th className="py-3 px-4">Status</th>
              <th className="py-3 px-4">Created</th>
              <th className="py-3 px-4 text-right">Action</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-[#E5E0D5] text-sm">
            {teachers.map((teacher) => (
              <tr key={teacher.uid} className="hover:bg-[#F8F6F1]/70">
                <td className="py-3.5 px-4 font-medium text-[#252525]">
                  {teacher.displayName || 'â€”'}
                </td>
                <td className="py-3.5 px-4 text-[#647067]">{teacher.email}</td>
                <td className="py-3.5 px-4">
                  <StatusBadge variant={teacher.isActive ? 'emerald' : 'slate'}>
                    {teacher.isActive ? 'Active' : 'Inactive'}
                  </StatusBadge>
                </td>
                <td className="py-3.5 px-4 text-[#647067]">
                  {formatDate(teacher.createdAt)}
                </td>
                <td className="py-3.5 px-4 text-right">{renderAction(teacher)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      {/* Mobile Cards */}
      <div className="md:hidden divide-y divide-[#E5E0D5]">
        {teachers.map((teacher) => (
          <div key={teacher.uid} className="p-4 space-y-3">
            <div className="flex items-start justify-between gap-3">
              <div className="min-w-0">
                <p className="text-sm font-semibold text-[#252525] truncate">
                  {teacher.displayName || 'â€”'}
                </p>
                <p className="text-xs text-[#647067] truncate mt-0.5">
                  {teacher.email}
                </p>
              </div>
              <StatusBadge variant={teacher.isActive ? 'emerald' : 'slate'}>
                {teacher.isActive ? 'Active' : 'Inactive'}
              </StatusBadge>
            </div>
            <div className="flex items-center justify-between gap-3 pt-1">
              <span className="text-xs text-[#647067]">
                Created: {formatDate(teacher.createdAt)}
              </span>
              {renderAction(teacher)}
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}
