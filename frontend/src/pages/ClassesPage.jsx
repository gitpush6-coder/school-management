import { useCallback, useEffect, useState } from 'react';
import { BookOpen, RefreshCw } from 'lucide-react';
import PageHeader from '../components/PageHeader';
import ClassForm from '../components/classes/ClassForm';
import ClassTable from '../components/classes/ClassTable';
import ClassAssignmentsPanel from '../components/classes/ClassAssignmentsPanel';
import {
  getClasses,
  createClass,
  updateClass,
  updateClassStatus,
} from '../services/classService';
import { getAdminSettings } from '../services/settingsService';

export default function ClassesPage() {
  const [classes, setClasses] = useState([]);
  const [defaultAcademicYear, setDefaultAcademicYear] = useState('');
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState('');
  const [feedback, setFeedback] = useState(null);

  const [showCreateForm, setShowCreateForm] = useState(false);
  const [editingClass, setEditingClass] = useState(null);
  const [assigningClass, setAssigningClass] = useState(null);
  const [updatingClassId, setUpdatingClassId] = useState(null);

  const fetchClasses = useCallback(async () => {
    setLoading(true);
    setLoadError('');
    try {
      const list = await getClasses();
      setClasses(list);
    } catch (err) {
      setLoadError(err?.message || 'Failed to load classes.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    fetchClasses();
    getAdminSettings()
      .then((data) => {
        setDefaultAcademicYear(data?.settings?.currentAcademicYear || '');
      })
      .catch(() => {
        // Non-blocking: class creation still works with manual academicYear
      });
  }, [fetchClasses]);

  async function handleCreateClass(payload) {
    setFeedback(null);
    await createClass(payload);
    setShowCreateForm(false);
    await fetchClasses();
    setFeedback({
      type: 'success',
      message: `Class ${payload.name}${payload.section ? ` - ${payload.section}` : ''} created.`,
    });
  }

  async function handleUpdateClass(payload) {
    if (!editingClass) return;
    setFeedback(null);
    const updated = await updateClass(editingClass.id, payload);
    setEditingClass(null);
    await fetchClasses();
    if (assigningClass?.id === updated?.id) {
      setAssigningClass(updated);
    }
    setFeedback({
      type: 'success',
      message: 'Class details updated successfully.',
    });
  }

  async function handleToggleStatus(classId, isActive) {
    setFeedback(null);
    setUpdatingClassId(classId);
    try {
      const updated = await updateClassStatus(classId, isActive);
      setClasses((prev) =>
        prev.map((item) =>
          item.id === classId
            ? { ...item, isActive: updated?.isActive ?? isActive }
            : item
        )
      );
      if (assigningClass?.id === classId) {
        setAssigningClass((prev) =>
          prev ? { ...prev, isActive: updated?.isActive ?? isActive } : prev
        );
      }
      setFeedback({
        type: 'success',
        message: `Class ${isActive ? 'activated' : 'deactivated'} successfully.`,
      });
    } catch (err) {
      setFeedback({
        type: 'error',
        message: err?.message || 'Failed to update class status.',
      });
    } finally {
      setUpdatingClassId(null);
    }
  }

  return (
    <div className="space-y-6">
      <PageHeader
        title="Classes"
        subtitle="Organize grade levels, sections, and teacher assignments from Nursery through Class 4."
        action={
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={fetchClasses}
              disabled={loading}
              className="inline-flex items-center gap-1.5 rounded-lg border border-[#E5E0D5] bg-white px-3 py-2 text-sm font-medium text-[#252525] hover:bg-[#F2EFE9] disabled:opacity-50"
            >
              <RefreshCw className="w-4 h-4" aria-hidden="true" />
              <span className="hidden sm:inline">Refresh</span>
            </button>
            {!showCreateForm && !editingClass && (
              <button
                type="button"
                onClick={() => {
                  setFeedback(null);
                  setAssigningClass(null);
                  setShowCreateForm(true);
                }}
                className="inline-flex items-center gap-2 rounded-lg bg-[#1B4332] px-4 py-2 text-sm font-medium text-white hover:bg-[#143326] transition-colors"
              >
                <BookOpen className="w-4 h-4" aria-hidden="true" />
                <span>Create Class</span>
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

      {showCreateForm && (
        <ClassForm
          defaultAcademicYear={defaultAcademicYear}
          onSubmit={handleCreateClass}
          onCancel={() => setShowCreateForm(false)}
        />
      )}

      {editingClass && (
        <ClassForm
          key={editingClass.id}
          initialClass={editingClass}
          onSubmit={handleUpdateClass}
          onCancel={() => setEditingClass(null)}
        />
      )}

      {assigningClass && (
        <ClassAssignmentsPanel
          key={assigningClass.id}
          classItem={assigningClass}
          onClose={() => setAssigningClass(null)}
        />
      )}

      <ClassTable
        classes={classes}
        loading={loading}
        error={loadError}
        updatingClassId={updatingClassId}
        onRetry={fetchClasses}
        onEdit={(item) => {
          setFeedback(null);
          setShowCreateForm(false);
          setAssigningClass(null);
          setEditingClass(item);
        }}
        onManageAssignments={(item) => {
          setFeedback(null);
          setShowCreateForm(false);
          setEditingClass(null);
          setAssigningClass(item);
        }}
        onToggleStatus={handleToggleStatus}
      />
    </div>
  );
}
