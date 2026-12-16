import { useCallback, useEffect, useState } from 'react';
import { BookOpen, Loader2, RefreshCw } from 'lucide-react';
import PageHeader from '../../components/PageHeader';
import StatusBadge from '../../components/StatusBadge';
import { getTeacherClasses } from '../../services/classService';

export default function TeacherClassesPage() {
  const [classes, setClasses] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const loadClasses = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const list = await getTeacherClasses();
      setClasses(list);
    } catch (err) {
      setError(err?.message || 'Failed to load assigned classes.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadClasses();
  }, [loadClasses]);

  return (
    <div className="space-y-6">
      <PageHeader
        title="My Classes"
        subtitle="View active classes and grade sections assigned to you."
        action={
          <button
            type="button"
            onClick={loadClasses}
            disabled={loading}
            className="inline-flex items-center gap-1.5 rounded-lg border border-[#E5E0D5] bg-white px-3 py-2 text-sm font-medium text-[#252525] hover:bg-[#F2EFE9] disabled:opacity-50"
          >
            <RefreshCw className="w-4 h-4" aria-hidden="true" />
            <span>Refresh</span>
          </button>
        }
      />

      {loading ? (
        <div className="bg-white rounded-xl border border-[#E5E0D5] p-10 text-center shadow-xs">
          <div className="inline-flex items-center gap-2.5 text-sm font-medium text-[#647067]">
            <Loader2 className="w-5 h-5 animate-spin text-[#1B4332]" aria-hidden="true" />
            <span>Loading your assigned classes...</span>
          </div>
        </div>
      ) : error ? (
        <div className="bg-white rounded-xl border border-red-200 p-8 text-center shadow-xs">
          <p className="text-sm font-medium text-red-700">{error}</p>
          <button
            type="button"
            onClick={loadClasses}
            className="mt-4 inline-flex items-center gap-2 rounded-lg border border-[#E5E0D5] bg-white px-4 py-2 text-sm font-medium text-[#252525] hover:bg-[#F2EFE9]"
          >
            <RefreshCw className="w-4 h-4" aria-hidden="true" />
            Retry
          </button>
        </div>
      ) : classes.length === 0 ? (
        <div className="bg-white rounded-xl border border-[#E5E0D5] p-10 text-center shadow-xs">
          <div className="mx-auto mb-3 w-11 h-11 rounded-xl bg-[#E8F3EC] text-[#1B4332] flex items-center justify-center">
            <BookOpen className="w-5 h-5" aria-hidden="true" />
          </div>
          <h2 className="text-base font-semibold text-[#252525]">
            No classes assigned yet
          </h2>
          <p className="mt-1.5 text-sm text-[#647067] max-w-md mx-auto">
            Your assigned classes will appear here once the school administrator assigns classes to your account.
          </p>
        </div>
      ) : (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4 sm:gap-5">
          {classes.map((item) => (
            <div
              key={item.id}
              className="bg-white rounded-xl border border-[#E5E0D5] p-5 shadow-xs space-y-3"
            >
              <div className="flex items-start justify-between gap-2">
                <div className="w-10 h-10 rounded-lg bg-[#E8F3EC] text-[#1B4332] flex items-center justify-center shrink-0">
                  <BookOpen className="w-5 h-5" aria-hidden="true" />
                </div>
                {item.isClassTeacher && (
                  <StatusBadge variant="blue">Class Teacher</StatusBadge>
                )}
              </div>

              <div>
                <h2 className="text-base font-semibold text-[#252525]">
                  {item.name}
                  {item.section ? ` â€” Section ${item.section}` : ''}
                </h2>
                <p className="mt-1 text-sm text-[#647067]">
                  Academic Year: {item.academicYear}
                </p>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
