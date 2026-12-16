import { useState } from 'react';
import { BookOpen, Edit2, Loader2, RefreshCw, Users } from 'lucide-react';
import StatusBadge from '../StatusBadge';

export default function ClassTable({
  classes,
  loading,
  error,
  updatingClassId,
  onRetry,
  onEdit,
  onManageAssignments,
  onToggleStatus,
}) {
  const [confirmDeactivateId, setConfirmDeactivateId] = useState(null);

  if (loading) {
    return (
      <div className="bg-white rounded-xl border border-[#E5E0D5] p-10 text-center shadow-xs">
        <div className="inline-flex items-center gap-2.5 text-sm font-medium text-[#647067]">
          <Loader2 className="w-5 h-5 animate-spin text-[#1B4332]" aria-hidden="true" />
          <span>Loading classes...</span>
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

  if (!classes || classes.length === 0) {
    return (
      <div className="bg-white rounded-xl border border-[#E5E0D5] p-10 text-center shadow-xs">
        <div className="mx-auto mb-3 w-11 h-11 rounded-xl bg-[#E8F3EC] text-[#1B4332] flex items-center justify-center">
          <BookOpen className="w-5 h-5" aria-hidden="true" />
        </div>
        <h2 className="text-base font-semibold text-[#252525]">
          No classes created yet
        </h2>
        <p className="mt-1.5 text-sm text-[#647067] max-w-md mx-auto">
          Use the Create Class button to add Nursery through Class 4 sections.
        </p>
      </div>
    );
  }

  function renderActions(item) {
    const isUpdating = updatingClassId === item.id;

    return (
      <div className="inline-flex items-center justify-end gap-2 flex-wrap">
        <button
          type="button"
          onClick={() => onManageAssignments(item)}
          className="inline-flex items-center gap-1 rounded-lg border border-[#2D6A4F]/25 bg-[#E8F3EC] px-2.5 py-1.5 text-xs font-medium text-[#1B4332] hover:bg-[#D5EAD9]"
        >
          <Users className="w-3.5 h-3.5" aria-hidden="true" />
          <span>Teachers</span>
        </button>

        <button
          type="button"
          onClick={() => onEdit(item)}
          className="inline-flex items-center gap-1 rounded-lg border border-[#E5E0D5] bg-white px-2.5 py-1.5 text-xs font-medium text-[#252525] hover:bg-[#F2EFE9]"
        >
          <Edit2 className="w-3.5 h-3.5" aria-hidden="true" />
          <span>Edit</span>
        </button>

        {item.isActive && confirmDeactivateId === item.id ? (
          <div className="inline-flex items-center gap-1.5">
            <button
              type="button"
              disabled={isUpdating}
              onClick={() => {
                setConfirmDeactivateId(null);
                onToggleStatus(item.id, false);
              }}
              className="rounded-lg bg-red-600 px-2.5 py-1.5 text-xs font-medium text-white hover:bg-red-700 disabled:opacity-60"
            >
              Confirm
            </button>
            <button
              type="button"
              disabled={isUpdating}
              onClick={() => setConfirmDeactivateId(null)}
              className="rounded-lg border border-[#E5E0D5] bg-white px-2.5 py-1.5 text-xs font-medium text-[#252525] hover:bg-[#F2EFE9]"
            >
              Cancel
            </button>
          </div>
        ) : (
          <button
            type="button"
            disabled={isUpdating}
            onClick={() => {
              if (item.isActive) {
                setConfirmDeactivateId(item.id);
              } else {
                onToggleStatus(item.id, true);
              }
            }}
            className={`inline-flex items-center gap-1 rounded-lg border px-2.5 py-1.5 text-xs font-medium transition-colors disabled:opacity-60 ${
              item.isActive
                ? 'border-red-200 bg-red-50 text-red-700 hover:bg-red-100'
                : 'border-emerald-200 bg-emerald-50 text-emerald-700 hover:bg-emerald-100'
            }`}
          >
            {isUpdating && (
              <Loader2 className="w-3.5 h-3.5 animate-spin" aria-hidden="true" />
            )}
            <span>{item.isActive ? 'Deactivate' : 'Activate'}</span>
          </button>
        )}
      </div>
    );
  }

  return (
    <div className="bg-white rounded-xl border border-[#E5E0D5] shadow-xs overflow-hidden">
      {/* Desktop Table */}
      <div className="hidden md:block overflow-x-auto">
        <table className="w-full text-left border-collapse">
          <thead>
            <tr className="border-b border-[#E5E0D5] bg-[#F2EFE9] text-xs font-semibold uppercase tracking-wider text-[#647067]">
              <th className="py-3 px-4">Class</th>
              <th className="py-3 px-4">Section</th>
              <th className="py-3 px-4">Academic Year</th>
              <th className="py-3 px-4">Status</th>
              <th className="py-3 px-4 text-right">Actions</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-[#E5E0D5] text-sm">
            {classes.map((item) => (
              <tr key={item.id} className="hover:bg-[#F8F6F1]/70">
                <td className="py-3.5 px-4 font-medium text-[#252525]">
                  {item.name}
                </td>
                <td className="py-3.5 px-4 text-[#647067]">
                  {item.section || 'â€”'}
                </td>
                <td className="py-3.5 px-4 text-[#647067]">
                  {item.academicYear}
                </td>
                <td className="py-3.5 px-4">
                  <StatusBadge variant={item.isActive ? 'emerald' : 'slate'}>
                    {item.isActive ? 'Active' : 'Inactive'}
                  </StatusBadge>
                </td>
                <td className="py-3.5 px-4 text-right">{renderActions(item)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      {/* Mobile Cards */}
      <div className="md:hidden divide-y divide-[#E5E0D5]">
        {classes.map((item) => (
          <div key={item.id} className="p-4 space-y-3">
            <div className="flex items-start justify-between gap-3">
              <div>
                <p className="text-sm font-semibold text-[#252525]">
                  {item.name}
                  {item.section ? ` â€” Section ${item.section}` : ''}
                </p>
                <p className="text-xs text-[#647067] mt-0.5">
                  Academic Year: {item.academicYear}
                </p>
              </div>
              <StatusBadge variant={item.isActive ? 'emerald' : 'slate'}>
                {item.isActive ? 'Active' : 'Inactive'}
              </StatusBadge>
            </div>
            <div className="pt-1">{renderActions(item)}</div>
          </div>
        ))}
      </div>
    </div>
  );
}
