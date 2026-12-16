import { useCallback, useEffect, useState } from 'react';
import { GraduationCap, Loader2, RefreshCw } from 'lucide-react';
import PageHeader from '../../components/PageHeader';
import { getTeacherClasses } from '../../services/classService';
import { getTeacherStudents } from '../../services/studentService';

export default function TeacherStudentsPage() {
  const [classes, setClasses] = useState([]);
  const [selectedClassId, setSelectedClassId] = useState('');
  const [students, setStudents] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const loadRoster = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const [assignedClasses, studentList] = await Promise.all([
        getTeacherClasses(),
        getTeacherStudents(selectedClassId),
      ]);
      setClasses(assignedClasses);
      setStudents(studentList);
    } catch (err) {
      setError(err?.message || 'Failed to load student roster.');
    } finally {
      setLoading(false);
    }
  }, [selectedClassId]);

  useEffect(() => {
    loadRoster();
  }, [loadRoster]);

  return (
    <div className="space-y-6">
      <PageHeader
        title="My Students"
        subtitle="View active students enrolled in your assigned classes."
        action={
          <button
            type="button"
            onClick={loadRoster}
            disabled={loading}
            className="inline-flex items-center gap-1.5 rounded-lg border border-[#E5E0D5] bg-white px-3 py-2 text-sm font-medium text-[#252525] hover:bg-[#F2EFE9] disabled:opacity-50"
          >
            <RefreshCw className="w-4 h-4" aria-hidden="true" />
            <span>Refresh</span>
          </button>
        }
      />

      {/* Class Filter */}
      {classes.length > 0 && (
        <div className="bg-white rounded-xl border border-[#E5E0D5] p-4 shadow-xs max-w-sm">
          <label
            htmlFor="teacher-student-class-filter"
            className="block text-xs font-medium text-[#647067] mb-1"
          >
            Filter by Assigned Class
          </label>
          <select
            id="teacher-student-class-filter"
            value={selectedClassId}
            onChange={(e) => setSelectedClassId(e.target.value)}
            className="w-full rounded-lg border border-[#E5E0D5] bg-white px-3 py-2 text-sm text-[#252525] focus:border-[#1B4332] focus:outline-none focus:ring-2 focus:ring-[#1B4332]/20"
          >
            <option value="">All Assigned Classes</option>
            {classes.map((c) => (
              <option key={c.id} value={c.id}>
                {c.name}
                {c.section ? ` - ${c.section}` : ''} ({c.academicYear})
              </option>
            ))}
          </select>
        </div>
      )}

      {loading ? (
        <div className="bg-white rounded-xl border border-[#E5E0D5] p-10 text-center shadow-xs">
          <div className="inline-flex items-center gap-2.5 text-sm font-medium text-[#647067]">
            <Loader2 className="w-5 h-5 animate-spin text-[#1B4332]" aria-hidden="true" />
            <span>Loading your student roster...</span>
          </div>
        </div>
      ) : error ? (
        <div className="bg-white rounded-xl border border-red-200 p-8 text-center shadow-xs">
          <p className="text-sm font-medium text-red-700">{error}</p>
          <button
            type="button"
            onClick={loadRoster}
            className="mt-4 inline-flex items-center gap-2 rounded-lg border border-[#E5E0D5] bg-white px-4 py-2 text-sm font-medium text-[#252525] hover:bg-[#F2EFE9]"
          >
            <RefreshCw className="w-4 h-4" aria-hidden="true" />
            Retry
          </button>
        </div>
      ) : students.length === 0 ? (
        <div className="bg-white rounded-xl border border-[#E5E0D5] p-10 text-center shadow-xs">
          <div className="mx-auto mb-3 w-11 h-11 rounded-xl bg-[#E8F3EC] text-[#1B4332] flex items-center justify-center">
            <GraduationCap className="w-5 h-5" aria-hidden="true" />
          </div>
          <h2 className="text-base font-semibold text-[#252525]">
            No students to display
          </h2>
          <p className="mt-1.5 text-sm text-[#647067] max-w-md mx-auto">
            Active students in your assigned classes will appear here.
          </p>
        </div>
      ) : (
        <div className="bg-white rounded-xl border border-[#E5E0D5] shadow-xs overflow-hidden">
          <div className="hidden md:block overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-[#E5E0D5] bg-[#F2EFE9] text-xs font-semibold uppercase tracking-wider text-[#647067]">
                  <th className="py-3 px-4">Roll No.</th>
                  <th className="py-3 px-4">Student Name</th>
                  <th className="py-3 px-4">Admission No.</th>
                  <th className="py-3 px-4">Class</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#E5E0D5] text-sm">
                {students.map((student) => (
                  <tr key={student.id} className="hover:bg-[#F8F6F1]/70">
                    <td className="py-3.5 px-4 font-medium text-[#252525]">
                      {student.rollNumber}
                    </td>
                    <td className="py-3.5 px-4 font-medium text-[#252525]">
                      {student.fullName}
                    </td>
                    <td className="py-3.5 px-4 text-[#647067]">
                      {student.admissionNumber}
                    </td>
                    <td className="py-3.5 px-4 text-[#647067]">
                      {student.className}
                      {student.classSection ? ` - ${student.classSection}` : ''}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          <div className="md:hidden divide-y divide-[#E5E0D5]">
            {students.map((student) => (
              <div key={student.id} className="p-4 space-y-1">
                <div className="flex items-center justify-between gap-2">
                  <p className="text-sm font-semibold text-[#252525]">
                    {student.fullName}
                  </p>
                  <span className="text-xs font-medium text-[#647067]">
                    Roll #{student.rollNumber}
                  </span>
                </div>
                <p className="text-xs text-[#647067]">
                  Adm: {student.admissionNumber}
                </p>
                <p className="text-xs text-[#647067]">
                  {student.className}
                  {student.classSection ? ` - ${student.classSection}` : ''}
                </p>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}
