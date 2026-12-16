import { useState } from 'react';
import {
  ChevronLeft,
  ChevronRight,
  Edit2,
  GraduationCap,
  Loader2,
  RefreshCw,
} from 'lucide-react';
import StatusBadge from '../StatusBadge';

export default function StudentTable({
  students,
  pagination,
  loading,
  error,
  updatingStudentId,
  onRetry,
  onEdit,
  onToggleStatus,
  onPageChange,
}) {
  const [confirmDeactivateId, setConfirmDeactivateId] = useState(null);

  if (loading) {
    return (
      <div className="bg-white rounded-xl border border-[#E5E0D5] p-10 text-center shadow-xs">
        <div className="inline-flex items-center gap-2.5 text-sm font-medium text-[#647067]">
          <Loader2 className="w-5 h-5 animate-spin text-[#1B4332]" aria-hidden="true" />
          <span>Loading students...</span>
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

  if (!students || students.length === 0) {
    return (
      <div className="bg-white rounded-xl border border-[#E5E0D5] p-10 text-center shadow-xs">
        <div className="mx-auto mb-3 w-11 h-11 rounded-xl bg-[#E8F3EC] text-[#1B4332] flex items-center justify-center">
          <GraduationCap className="w-5 h-5" aria-hidden="true" />
        </div>
        <h2 className="text-base font-semibold text-[#252525]">
          No students found
        </h2>
        <p className="mt-1.5 text-sm text-[#647067] max-w-md mx-auto">
          No student records match the current selection. Use Add Student to enroll a student.
        </p>
      </div>
    );
  }

  function formatClassLabel(s) {
    if (!s.className) return 'â€”';
    return `${s.className}${s.classSection ? ` - ${s.classSection}` : ''}`;
  }

  function renderActions(student) {
    const isUpdating = updatingStudentId === student.id;

    return (
      <div className="inline-flex items-center justify-end gap-2 flex-wrap">
        <button
          type="button"
          onClick={() => onEdit(student)}
          className="inline-flex items-center gap-1 rounded-lg border border-[#E5E0D5] bg-white px-2.5 py-1.5 text-xs font-medium text-[#252525] hover:bg-[#F2EFE9]"
        >
          <Edit2 className="w-3.5 h-3.5" aria-hidden="true" />
          <span>Edit</span>
        </button>

        {student.isActive && confirmDeactivateId === student.id ? (
          <div className="inline-flex items-center gap-1.5">
            <button
              type="button"
              disabled={isUpdating}
              onClick={() => {
                setConfirmDeactivateId(null);
                onToggleStatus(student.id, false);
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
              if (student.isActive) {
                setConfirmDeactivateId(student.id);
              } else {
                onToggleStatus(student.id, true);
              }
            }}
            className={`inline-flex items-center gap-1 rounded-lg border px-2.5 py-1.5 text-xs font-medium transition-colors disabled:opacity-60 ${
              student.isActive
                ? 'border-red-200 bg-red-50 text-red-700 hover:bg-red-100'
                : 'border-emerald-200 bg-emerald-50 text-emerald-700 hover:bg-emerald-100'
            }`}
          >
            {isUpdating && (
              <Loader2 className="w-3.5 h-3.5 animate-spin" aria-hidden="true" />
            )}
            <span>{student.isActive ? 'Deactivate' : 'Activate'}</span>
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
              <th className="py-3 px-4">Full Name</th>
              <th className="py-3 px-4">Admission No.</th>
              <th className="py-3 px-4">Class</th>
              <th className="py-3 px-4">Roll No.</th>
              <th className="py-3 px-4">Status</th>
              <th className="py-3 px-4 text-right">Actions</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-[#E5E0D5] text-sm">
            {students.map((student) => (
              <tr key={student.id} className="hover:bg-[#F8F6F1]/70">
                <td className="py-3.5 px-4 font-medium text-[#252525]">
                  {student.fullName}
                </td>
                <td className="py-3.5 px-4 text-[#647067]">
                  {student.admissionNumber}
                </td>
                <td className="py-3.5 px-4 text-[#647067]">
                  {formatClassLabel(student)}
                </td>
                <td className="py-3.5 px-4 text-[#647067]">
                  {student.rollNumber}
                </td>
                <td className="py-3.5 px-4">
                  <StatusBadge variant={student.isActive ? 'emerald' : 'slate'}>
                    {student.isActive ? 'Active' : 'Inactive'}
                  </StatusBadge>
                </td>
                <td className="py-3.5 px-4 text-right">
                  {renderActions(student)}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      {/* Mobile Cards */}
      <div className="md:hidden divide-y divide-[#E5E0D5]">
        {students.map((student) => (
          <div key={student.id} className="p-4 space-y-3">
            <div className="flex items-start justify-between gap-3">
              <div className="min-w-0">
                <p className="text-sm font-semibold text-[#252525] truncate">
                  {student.fullName}
                </p>
                <p className="text-xs text-[#647067] mt-0.5">
                  Adm: {student.admissionNumber} &bull; Roll: {student.rollNumber}
                </p>
                <p className="text-xs text-[#647067] mt-0.5">
                  Class: {formatClassLabel(student)}
                </p>
              </div>
              <StatusBadge variant={student.isActive ? 'emerald' : 'slate'}>
                {student.isActive ? 'Active' : 'Inactive'}
              </StatusBadge>
            </div>
            <div className="pt-1">{renderActions(student)}</div>
          </div>
        ))}
      </div>

      {/* Pagination Footer */}
      {pagination && pagination.totalItems > 0 && (
        <div className="border-t border-[#E5E0D5] bg-[#F2EFE9]/70 px-4 py-3 flex flex-wrap items-center justify-between gap-3 text-xs text-[#647067]">
          <span>
            Page {pagination.page} of {pagination.totalPages} ({pagination.totalItems}{' '}
            {pagination.totalItems === 1 ? 'student' : 'students'})
          </span>
          <div className="inline-flex items-center gap-2">
            <button
              type="button"
              disabled={!pagination.hasPrevPage}
              onClick={() => onPageChange(pagination.page - 1)}
              className="inline-flex items-center gap-1 rounded-lg border border-[#E5E0D5] bg-white px-2.5 py-1.5 font-medium text-[#252525] hover:bg-[#F2EFE9] disabled:opacity-50 disabled:cursor-not-allowed"
            >
              <ChevronLeft className="w-3.5 h-3.5" aria-hidden="true" />
              <span>Previous</span>
            </button>
            <button
              type="button"
              disabled={!pagination.hasNextPage}
              onClick={() => onPageChange(pagination.page + 1)}
              className="inline-flex items-center gap-1 rounded-lg border border-[#E5E0D5] bg-white px-2.5 py-1.5 font-medium text-[#252525] hover:bg-[#F2EFE9] disabled:opacity-50 disabled:cursor-not-allowed"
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
