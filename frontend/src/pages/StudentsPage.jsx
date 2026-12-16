import { useCallback, useEffect, useState } from 'react';
import { GraduationCap, RefreshCw } from 'lucide-react';
import PageHeader from '../components/PageHeader';
import StudentForm from '../components/students/StudentForm';
import StudentTable from '../components/students/StudentTable';
import { getClasses } from '../services/classService';
import {
  getStudents,
  createStudent,
  updateStudent,
  updateStudentStatus,
} from '../services/studentService';

export default function StudentsPage() {
  const [students, setStudents] = useState([]);
  const [pagination, setPagination] = useState(null);
  const [activeClasses, setActiveClasses] = useState([]);
  const [allClasses, setAllClasses] = useState([]);

  const [page, setPage] = useState(1);
  const [classFilter, setClassFilter] = useState('');
  const [statusFilter, setStatusFilter] = useState('');

  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState('');
  const [feedback, setFeedback] = useState(null);

  const [showCreateForm, setShowCreateForm] = useState(false);
  const [editingStudent, setEditingStudent] = useState(null);
  const [updatingStudentId, setUpdatingStudentId] = useState(null);

  const fetchClassesList = useCallback(async () => {
    try {
      const list = await getClasses();
      setAllClasses(list);
      setActiveClasses(list.filter((c) => c.isActive));
    } catch {
      // Class dropdown errors are surfaced cleanly if needed
    }
  }, []);

  const fetchStudentsList = useCallback(async () => {
    setLoading(true);
    setLoadError('');
    try {
      const result = await getStudents({
        page,
        pageSize: 20,
        classId: classFilter,
        status: statusFilter,
      });
      setStudents(result.students);
      setPagination(result.pagination);
    } catch (err) {
      setLoadError(err?.message || 'Failed to load students.');
    } finally {
      setLoading(false);
    }
  }, [page, classFilter, statusFilter]);

  useEffect(() => {
    fetchClassesList();
  }, [fetchClassesList]);

  useEffect(() => {
    fetchStudentsList();
  }, [fetchStudentsList]);

  async function handleCreateStudent(payload) {
    setFeedback(null);
    await createStudent(payload);
    setShowCreateForm(false);
    setPage(1);
    await fetchStudentsList();
    setFeedback({
      type: 'success',
      message: `Student ${payload.fullName} enrolled successfully.`,
    });
  }

  async function handleUpdateStudent(payload) {
    if (!editingStudent) return;
    setFeedback(null);
    await updateStudent(editingStudent.id, payload);
    setEditingStudent(null);
    await fetchStudentsList();
    setFeedback({
      type: 'success',
      message: 'Student record updated successfully.',
    });
  }

  async function handleToggleStatus(studentId, isActive) {
    setFeedback(null);
    setUpdatingStudentId(studentId);
    try {
      await updateStudentStatus(studentId, isActive);
      await fetchStudentsList();
      setFeedback({
        type: 'success',
        message: `Student ${isActive ? 'activated' : 'deactivated'} successfully.`,
      });
    } catch (err) {
      setFeedback({
        type: 'error',
        message: err?.message || 'Failed to update student status.',
      });
    } finally {
      setUpdatingStudentId(null);
    }
  }

  return (
    <div className="space-y-6">
      <PageHeader
        title="Students"
        subtitle="Enroll, manage, and transfer student records across active school classes."
        action={
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={fetchStudentsList}
              disabled={loading}
              className="inline-flex items-center gap-1.5 rounded-lg border border-[#E5E0D5] bg-white px-3 py-2 text-sm font-medium text-[#252525] hover:bg-[#F2EFE9] disabled:opacity-50"
            >
              <RefreshCw className="w-4 h-4" aria-hidden="true" />
              <span className="hidden sm:inline">Refresh</span>
            </button>
            {!showCreateForm && !editingStudent && (
              <button
                type="button"
                onClick={() => {
                  setFeedback(null);
                  setShowCreateForm(true);
                }}
                className="inline-flex items-center gap-2 rounded-lg bg-[#1B4332] px-4 py-2 text-sm font-medium text-white hover:bg-[#143326] transition-colors"
              >
                <GraduationCap className="w-4 h-4" aria-hidden="true" />
                <span>Add Student</span>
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
        <StudentForm
          activeClasses={activeClasses}
          onSubmit={handleCreateStudent}
          onCancel={() => setShowCreateForm(false)}
        />
      )}

      {editingStudent && (
        <StudentForm
          key={editingStudent.id}
          initialStudent={editingStudent}
          activeClasses={activeClasses}
          onSubmit={handleUpdateStudent}
          onCancel={() => setEditingStudent(null)}
        />
      )}

      {/* Filters */}
      <div className="bg-white rounded-xl border border-[#E5E0D5] p-4 shadow-xs grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
        <div>
          <label
            htmlFor="filter-class"
            className="block text-xs font-medium text-[#647067] mb-1"
          >
            Filter by Class
          </label>
          <select
            id="filter-class"
            value={classFilter}
            onChange={(e) => {
              setClassFilter(e.target.value);
              setPage(1);
            }}
            className="w-full rounded-lg border border-[#E5E0D5] bg-white px-3 py-2 text-sm text-[#252525] focus:border-[#1B4332] focus:outline-none focus:ring-2 focus:ring-[#1B4332]/20"
          >
            <option value="">All Classes</option>
            {allClasses.map((c) => (
              <option key={c.id} value={c.id}>
                {c.name}
                {c.section ? ` - ${c.section}` : ''} ({c.academicYear})
              </option>
            ))}
          </select>
        </div>

        <div>
          <label
            htmlFor="filter-status"
            className="block text-xs font-medium text-[#647067] mb-1"
          >
            Filter by Status
          </label>
          <select
            id="filter-status"
            value={statusFilter}
            onChange={(e) => {
              setStatusFilter(e.target.value);
              setPage(1);
            }}
            className="w-full rounded-lg border border-[#E5E0D5] bg-white px-3 py-2 text-sm text-[#252525] focus:border-[#1B4332] focus:outline-none focus:ring-2 focus:ring-[#1B4332]/20"
          >
            <option value="">All Statuses</option>
            <option value="active">Active</option>
            <option value="inactive">Inactive</option>
          </select>
        </div>
      </div>

      <StudentTable
        students={students}
        pagination={pagination}
        loading={loading}
        error={loadError}
        updatingStudentId={updatingStudentId}
        onRetry={fetchStudentsList}
        onEdit={(student) => {
          setFeedback(null);
          setShowCreateForm(false);
          setEditingStudent(student);
        }}
        onToggleStatus={handleToggleStatus}
        onPageChange={setPage}
      />
    </div>
  );
}
