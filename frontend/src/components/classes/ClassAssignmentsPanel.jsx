import { useCallback, useEffect, useState } from 'react';
import { Loader2, RefreshCw, UserPlus, X } from 'lucide-react';
import StatusBadge from '../StatusBadge';
import {
  getClassAssignments,
  assignTeacherToClass,
  updateClassAssignment,
} from '../../services/classService';
import { getTeachers } from '../../services/teacherService';

export default function ClassAssignmentsPanel({ classItem, onClose }) {
  const [assignments, setAssignments] = useState([]);
  const [teachers, setTeachers] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [feedback, setFeedback] = useState(null);

  const [selectedTeacherUid, setSelectedTeacherUid] = useState('');
  const [isClassTeacher, setIsClassTeacher] = useState(false);
  const [isAssigning, setIsAssigning] = useState(false);
  const [updatingTeacherUid, setUpdatingTeacherUid] = useState(null);
  const [confirmUnassignUid, setConfirmUnassignUid] = useState(null);

  const loadData = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const [assignList, teacherList] = await Promise.all([
        getClassAssignments(classItem.id),
        getTeachers(),
      ]);
      setAssignments(assignList);
      setTeachers(teacherList.filter((t) => t.isActive));
    } catch (err) {
      setError(err?.message || 'Failed to load class assignments.');
    } finally {
      setLoading(false);
    }
  }, [classItem.id]);

  useEffect(() => {
    loadData();
  }, [loadData]);

  const activelyAssignedUids = new Set(
    assignments.filter((a) => a.isActive).map((a) => a.teacherUid)
  );
  const availableTeachers = teachers.filter(
    (t) => !activelyAssignedUids.has(t.uid)
  );

  async function handleAssign(event) {
    event.preventDefault();
    if (!selectedTeacherUid) return;

    setFeedback(null);
    setIsAssigning(true);
    try {
      await assignTeacherToClass(classItem.id, {
        teacherUid: selectedTeacherUid,
        isClassTeacher,
      });
      setSelectedTeacherUid('');
      setIsClassTeacher(false);
      await loadData();
      setFeedback({
        type: 'success',
        message: 'Teacher assigned to class successfully.',
      });
    } catch (err) {
      setFeedback({
        type: 'error',
        message: err?.message || 'Unable to assign teacher.',
      });
    } finally {
      setIsAssigning(false);
    }
  }

  async function handleUpdateAssignment(teacherUid, updates, successMsg) {
    setFeedback(null);
    setUpdatingTeacherUid(teacherUid);
    try {
      await updateClassAssignment(classItem.id, teacherUid, updates);
      await loadData();
      setFeedback({ type: 'success', message: successMsg });
    } catch (err) {
      setFeedback({
        type: 'error',
        message: err?.message || 'Unable to update assignment.',
      });
    } finally {
      setUpdatingTeacherUid(null);
      setConfirmUnassignUid(null);
    }
  }

  const classLabel = `${classItem.name}${
    classItem.section ? ` - ${classItem.section}` : ''
  } (${classItem.academicYear})`;

  return (
    <div className="bg-white rounded-xl border border-[#E5E0D5] p-5 sm:p-6 shadow-xs space-y-5">
      <div className="flex items-start justify-between gap-3">
        <div>
          <div className="flex items-center gap-2 flex-wrap">
            <h2 className="text-base font-semibold text-[#252525]">
              Teacher Assignments â€” {classLabel}
            </h2>
            <StatusBadge variant={classItem.isActive ? 'emerald' : 'slate'}>
              {classItem.isActive ? 'Active Class' : 'Inactive Class'}
            </StatusBadge>
          </div>
          <p className="mt-0.5 text-xs text-[#647067]">
            Assign active teachers to this class and designate a class teacher.
          </p>
        </div>

        <button
          type="button"
          onClick={onClose}
          className="p-1.5 rounded-lg text-[#647067] hover:text-[#252525] hover:bg-[#F2EFE9]"
          aria-label="Close assignments panel"
        >
          <X className="w-4 h-4" aria-hidden="true" />
        </button>
      </div>

      {feedback && (
        <div
          role="status"
          className={`rounded-lg border px-3.5 py-2.5 text-sm ${
            feedback.type === 'success'
              ? 'border-emerald-200 bg-emerald-50 text-emerald-800'
              : 'border-red-200 bg-red-50 text-red-700'
          }`}
        >
          {feedback.message}
        </div>
      )}

      {!classItem.isActive && (
        <div className="rounded-lg border border-amber-200 bg-amber-50 px-3.5 py-2.5 text-xs text-amber-800">
          This class is inactive. Activate the class before adding or reactivating teacher assignments.
        </div>
      )}

      {loading ? (
        <div className="py-6 text-center text-sm text-[#647067] inline-flex items-center justify-center gap-2 w-full">
          <Loader2 className="w-4 h-4 animate-spin text-[#1B4332]" aria-hidden="true" />
          <span>Loading assignments...</span>
        </div>
      ) : error ? (
        <div className="rounded-lg border border-red-200 bg-red-50 p-4 text-center">
          <p className="text-sm text-red-700">{error}</p>
          <button
            type="button"
            onClick={loadData}
            className="mt-3 inline-flex items-center gap-1.5 rounded-lg border border-[#E5E0D5] bg-white px-3 py-1.5 text-xs font-medium text-[#252525] hover:bg-[#F2EFE9]"
          >
            <RefreshCw className="w-3.5 h-3.5" aria-hidden="true" />
            Retry
          </button>
        </div>
      ) : (
        <>
          {/* Assign Teacher Form */}
          {classItem.isActive && (
            <form
              onSubmit={handleAssign}
              className="rounded-lg border border-[#E5E0D5] bg-[#F2EFE9]/70 p-4 space-y-3"
            >
              <div className="grid grid-cols-1 sm:grid-cols-12 gap-3 items-end">
                <div className="sm:col-span-6">
                  <label
                    htmlFor="assign-teacher-select"
                    className="block text-xs font-medium text-[#252525] mb-1"
                  >
                    Select Active Teacher
                  </label>
                  <select
                    id="assign-teacher-select"
                    value={selectedTeacherUid}
                    onChange={(e) => setSelectedTeacherUid(e.target.value)}
                    disabled={isAssigning || availableTeachers.length === 0}
                    className="w-full rounded-lg border border-[#E5E0D5] bg-white px-3 py-2 text-sm text-[#252525] focus:border-[#1B4332] focus:outline-none focus:ring-2 focus:ring-[#1B4332]/20 disabled:bg-[#F2EFE9]"
                  >
                    <option value="">
                      {availableTeachers.length === 0
                        ? 'No unassigned active teachers available'
                        : 'Choose a teacher...'}
                    </option>
                    {availableTeachers.map((t) => (
                      <option key={t.uid} value={t.uid}>
                        {t.displayName} ({t.email})
                      </option>
                    ))}
                  </select>
                </div>

                <div className="sm:col-span-3 flex items-center h-9">
                  <label className="inline-flex items-center gap-2 text-sm text-[#252525] cursor-pointer">
                    <input
                      type="checkbox"
                      checked={isClassTeacher}
                      onChange={(e) => setIsClassTeacher(e.target.checked)}
                      disabled={isAssigning}
                      className="rounded border-[#E5E0D5] text-[#1B4332] focus:ring-[#1B4332]"
                    />
                    <span>Class Teacher</span>
                  </label>
                </div>

                <div className="sm:col-span-3">
                  <button
                    type="submit"
                    disabled={!selectedTeacherUid || isAssigning}
                    className="w-full inline-flex items-center justify-center gap-1.5 rounded-lg bg-[#1B4332] px-3 py-2 text-sm font-medium text-white hover:bg-[#143326] disabled:opacity-50 disabled:cursor-not-allowed"
                  >
                    {isAssigning ? (
                      <Loader2 className="w-4 h-4 animate-spin" aria-hidden="true" />
                    ) : (
                      <UserPlus className="w-4 h-4" aria-hidden="true" />
                    )}
                    <span>Assign</span>
                  </button>
                </div>
              </div>
            </form>
          )}

          {/* Assignment List */}
          {assignments.length === 0 ? (
            <p className="text-sm text-[#647067] py-3 text-center">
              No teachers have been assigned to this class yet.
            </p>
          ) : (
            <div className="divide-y divide-[#E5E0D5] border border-[#E5E0D5] rounded-lg">
              {assignments.map((item) => {
                const isUpdating = updatingTeacherUid === item.teacherUid;
                return (
                  <div
                    key={item.id}
                    className="p-3.5 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3"
                  >
                    <div className="min-w-0">
                      <div className="flex items-center gap-2 flex-wrap">
                        <span className="text-sm font-medium text-[#252525]">
                          {item.teacher?.displayName || 'Teacher'}
                        </span>
                        <StatusBadge
                          variant={item.isActive ? 'emerald' : 'slate'}
                        >
                          {item.isActive ? 'Assigned' : 'Unassigned'}
                        </StatusBadge>
                        {item.isClassTeacher && item.isActive && (
                          <StatusBadge variant="blue">Class Teacher</StatusBadge>
                        )}
                      </div>
                      <p className="text-xs text-[#647067] mt-0.5 truncate">
                        {item.teacher?.email}
                      </p>
                    </div>

                    <div className="flex items-center gap-2 flex-wrap shrink-0">
                      {item.isActive && (
                        <button
                          type="button"
                          disabled={isUpdating}
                          onClick={() =>
                            handleUpdateAssignment(
                              item.teacherUid,
                              { isClassTeacher: !item.isClassTeacher },
                              item.isClassTeacher
                                ? 'Removed class teacher designation.'
                                : 'Marked as class teacher.'
                            )
                          }
                          className="rounded-lg border border-[#E5E0D5] bg-white px-2.5 py-1 text-xs font-medium text-[#252525] hover:bg-[#F2EFE9] disabled:opacity-50"
                        >
                          {item.isClassTeacher
                            ? 'Remove Class Teacher'
                            : 'Set Class Teacher'}
                        </button>
                      )}

                      {item.isActive && confirmUnassignUid === item.teacherUid ? (
                        <div className="inline-flex items-center gap-1.5">
                          <button
                            type="button"
                            disabled={isUpdating}
                            onClick={() =>
                              handleUpdateAssignment(
                                item.teacherUid,
                                { isActive: false },
                                'Teacher unassigned from class.'
                              )
                            }
                            className="rounded-lg bg-red-600 px-2.5 py-1 text-xs font-medium text-white hover:bg-red-700 disabled:opacity-50"
                          >
                            Confirm
                          </button>
                          <button
                            type="button"
                            disabled={isUpdating}
                            onClick={() => setConfirmUnassignUid(null)}
                            className="rounded-lg border border-[#E5E0D5] bg-white px-2.5 py-1 text-xs font-medium text-[#252525] hover:bg-[#F2EFE9]"
                          >
                            Cancel
                          </button>
                        </div>
                      ) : item.isActive ? (
                        <button
                          type="button"
                          disabled={isUpdating}
                          onClick={() => setConfirmUnassignUid(item.teacherUid)}
                          className="rounded-lg border border-red-200 bg-red-50 px-2.5 py-1 text-xs font-medium text-red-700 hover:bg-red-100 disabled:opacity-50"
                        >
                          Unassign
                        </button>
                      ) : (
                        <button
                          type="button"
                          disabled={isUpdating || !classItem.isActive}
                          onClick={() =>
                            handleUpdateAssignment(
                              item.teacherUid,
                              { isActive: true },
                              'Teacher reassigned to class.'
                            )
                          }
                          className="rounded-lg border border-emerald-200 bg-emerald-50 px-2.5 py-1 text-xs font-medium text-emerald-700 hover:bg-emerald-100 disabled:opacity-50"
                        >
                          Reassign
                        </button>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </>
      )}
    </div>
  );
}
