import { useCallback, useEffect, useState } from 'react';
import { RefreshCw, UserPlus } from 'lucide-react';
import PageHeader from '../components/PageHeader';
import CreateTeacherForm from '../components/teachers/CreateTeacherForm';
import TeacherTable from '../components/teachers/TeacherTable';
import {
  getTeachers,
  createTeacher,
  updateTeacherStatus,
} from '../services/teacherService';

export default function TeachersPage() {
  const [teachers, setTeachers] = useState([]);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState('');
  const [actionFeedback, setActionFeedback] = useState(null);
  const [showCreateForm, setShowCreateForm] = useState(false);
  const [updatingUid, setUpdatingUid] = useState(null);

  const fetchTeachers = useCallback(async () => {
    setLoading(true);
    setLoadError('');
    try {
      const list = await getTeachers();
      setTeachers(list);
    } catch (err) {
      setLoadError(err?.message || 'Failed to load teacher accounts.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    fetchTeachers();
  }, [fetchTeachers]);

  async function handleCreateTeacher(payload) {
    setActionFeedback(null);
    const created = await createTeacher(payload);
    if (created) {
      setTeachers((prev) => [created, ...prev]);
    } else {
      await fetchTeachers();
    }
    setShowCreateForm(false);
    setActionFeedback({
      type: 'success',
      message: `Teacher account created for ${payload.displayName}.`,
    });
  }

  async function handleToggleStatus(uid, isActive) {
    setActionFeedback(null);
    setUpdatingUid(uid);
    try {
      const updated = await updateTeacherStatus(uid, isActive);
      setTeachers((prev) =>
        prev.map((item) =>
          item.uid === uid ? { ...item, isActive: updated?.isActive ?? isActive } : item
        )
      );
      setActionFeedback({
        type: 'success',
        message: `Teacher account ${isActive ? 'activated' : 'deactivated'} successfully.`,
      });
    } catch (err) {
      setActionFeedback({
        type: 'error',
        message: err?.message || 'Failed to update teacher status.',
      });
    } finally {
      setUpdatingUid(null);
    }
  }

  return (
    <div className="space-y-6">
      <PageHeader
        title="Teachers"
        subtitle="Create and manage teacher accounts for your school."
        action={
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={fetchTeachers}
              disabled={loading}
              className="inline-flex items-center gap-1.5 rounded-lg border border-[#E5E0D5] bg-white px-3 py-2 text-sm font-medium text-[#252525] hover:bg-[#F2EFE9] disabled:opacity-50"
            >
              <RefreshCw className="w-4 h-4" aria-hidden="true" />
              <span className="hidden sm:inline">Refresh</span>
            </button>
            {!showCreateForm && (
              <button
                type="button"
                onClick={() => {
                  setActionFeedback(null);
                  setShowCreateForm(true);
                }}
                className="inline-flex items-center gap-2 rounded-lg bg-[#1B4332] px-4 py-2 text-sm font-medium text-white hover:bg-[#143326] transition-colors"
              >
                <UserPlus className="w-4 h-4" aria-hidden="true" />
                <span>Add Teacher</span>
              </button>
            )}
          </div>
        }
      />

      {actionFeedback && (
        <div
          role="status"
          className={`rounded-lg border px-4 py-3 text-sm ${
            actionFeedback.type === 'success'
              ? 'border-emerald-200 bg-emerald-50 text-emerald-800'
              : 'border-red-200 bg-red-50 text-red-700'
          }`}
        >
          {actionFeedback.message}
        </div>
      )}

      {showCreateForm && (
        <CreateTeacherForm
          onSubmit={handleCreateTeacher}
          onCancel={() => setShowCreateForm(false)}
        />
      )}

      <TeacherTable
        teachers={teachers}
        loading={loading}
        error={loadError}
        updatingUid={updatingUid}
        onRetry={fetchTeachers}
        onToggleStatus={handleToggleStatus}
      />
    </div>
  );
}
