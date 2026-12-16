import { useState } from 'react';
import { GraduationCap, Loader2, Save, X } from 'lucide-react';

export default function StudentForm({
  initialStudent = null,
  activeClasses = [],
  onSubmit,
  onCancel,
}) {
  const isEditing = Boolean(initialStudent);

  const [fullName, setFullName] = useState(initialStudent?.fullName || '');
  const [admissionNumber, setAdmissionNumber] = useState(
    initialStudent?.admissionNumber || ''
  );
  const [classId, setClassId] = useState(
    initialStudent?.classId || activeClasses[0]?.id || ''
  );
  const [rollNumber, setRollNumber] = useState(
    initialStudent?.rollNumber ? String(initialStudent.rollNumber) : ''
  );
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [formError, setFormError] = useState('');

  async function handleSubmit(event) {
    event.preventDefault();
    setFormError('');

    const cleanName = fullName.trim();
    const cleanAdm = admissionNumber.trim();
    const parsedRoll = Number(rollNumber);

    if (!cleanName) {
      setFormError('Student full name is required.');
      return;
    }

    if (!cleanAdm) {
      setFormError('Admission number is required.');
      return;
    }

    if (!classId) {
      setFormError('Please select an active class.');
      return;
    }

    if (!Number.isInteger(parsedRoll) || parsedRoll < 1) {
      setFormError('Roll number must be a positive whole number.');
      return;
    }

    setIsSubmitting(true);
    try {
      await onSubmit({
        fullName: cleanName,
        admissionNumber: cleanAdm,
        classId,
        rollNumber: parsedRoll,
      });
    } catch (err) {
      setFormError(err?.message || 'Unable to save student record.');
    } finally {
      setIsSubmitting(false);
    }
  }

  return (
    <div className="bg-white rounded-xl border border-[#E5E0D5] p-5 sm:p-6 shadow-xs">
      <div className="flex items-center justify-between gap-3 mb-4">
        <div>
          <h2 className="text-base font-semibold text-[#252525]">
            {isEditing ? 'Edit Student' : 'Add Student'}
          </h2>
          <p className="mt-0.5 text-xs text-[#647067]">
            {isEditing
              ? 'Update student details, roll number, or transfer to another active class.'
              : 'Enroll a student into an active class with a unique admission number.'}
          </p>
        </div>
        <button
          type="button"
          onClick={onCancel}
          className="p-1.5 rounded-lg text-[#647067] hover:text-[#252525] hover:bg-[#F2EFE9]"
          aria-label="Close form"
        >
          <X className="w-4 h-4" aria-hidden="true" />
        </button>
      </div>

      {formError && (
        <div
          role="alert"
          className="mb-4 rounded-lg border border-red-200 bg-red-50 px-3.5 py-2.5 text-sm text-red-700"
        >
          {formError}
        </div>
      )}

      {activeClasses.length === 0 ? (
        <div className="rounded-lg border border-amber-200 bg-amber-50 px-4 py-3 text-sm text-amber-800">
          No active classes are available. Create or activate a class before enrolling students.
        </div>
      ) : (
        <form onSubmit={handleSubmit} className="space-y-4">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label
                htmlFor="student-full-name"
                className="block text-sm font-medium text-[#252525] mb-1.5"
              >
                Student Full Name <span className="text-red-600">*</span>
              </label>
              <input
                id="student-full-name"
                type="text"
                required
                value={fullName}
                onChange={(e) => setFullName(e.target.value)}
                placeholder="Enter student full name"
                disabled={isSubmitting}
                className="w-full rounded-lg border border-[#E5E0D5] px-3 py-2 text-sm text-[#252525] placeholder:text-[#647067]/70 focus:border-[#1B4332] focus:outline-none focus:ring-2 focus:ring-[#1B4332]/20 disabled:bg-[#F2EFE9]"
              />
            </div>

            <div>
              <label
                htmlFor="student-admission-number"
                className="block text-sm font-medium text-[#252525] mb-1.5"
              >
                Admission Number <span className="text-red-600">*</span>
              </label>
              <input
                id="student-admission-number"
                type="text"
                required
                value={admissionNumber}
                onChange={(e) => setAdmissionNumber(e.target.value)}
                placeholder="e.g., ADM-2026-001"
                disabled={isSubmitting}
                className="w-full rounded-lg border border-[#E5E0D5] px-3 py-2 text-sm text-[#252525] placeholder:text-[#647067]/70 focus:border-[#1B4332] focus:outline-none focus:ring-2 focus:ring-[#1B4332]/20 disabled:bg-[#F2EFE9]"
              />
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label
                htmlFor="student-class"
                className="block text-sm font-medium text-[#252525] mb-1.5"
              >
                Class <span className="text-red-600">*</span>
              </label>
              <select
                id="student-class"
                required
                value={classId}
                onChange={(e) => setClassId(e.target.value)}
                disabled={isSubmitting}
                className="w-full rounded-lg border border-[#E5E0D5] bg-white px-3 py-2 text-sm text-[#252525] focus:border-[#1B4332] focus:outline-none focus:ring-2 focus:ring-[#1B4332]/20 disabled:bg-[#F2EFE9]"
              >
                <option value="">Select an active class...</option>
                {activeClasses.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.name}
                    {c.section ? ` - ${c.section}` : ''} ({c.academicYear})
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label
                htmlFor="student-roll-number"
                className="block text-sm font-medium text-[#252525] mb-1.5"
              >
                Roll Number <span className="text-red-600">*</span>
              </label>
              <input
                id="student-roll-number"
                type="number"
                required
                min={1}
                step={1}
                value={rollNumber}
                onChange={(e) => setRollNumber(e.target.value)}
                placeholder="e.g., 1"
                disabled={isSubmitting}
                className="w-full rounded-lg border border-[#E5E0D5] px-3 py-2 text-sm text-[#252525] placeholder:text-[#647067]/70 focus:border-[#1B4332] focus:outline-none focus:ring-2 focus:ring-[#1B4332]/20 disabled:bg-[#F2EFE9]"
              />
            </div>
          </div>

          <div className="pt-2 flex flex-wrap items-center justify-end gap-3">
            <button
              type="button"
              onClick={onCancel}
              disabled={isSubmitting}
              className="rounded-lg border border-[#E5E0D5] bg-white px-4 py-2 text-sm font-medium text-[#252525] hover:bg-[#F2EFE9] disabled:opacity-50"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={isSubmitting}
              className="inline-flex items-center gap-2 rounded-lg bg-[#1B4332] px-4 py-2 text-sm font-medium text-white hover:bg-[#143326] disabled:opacity-60 disabled:cursor-not-allowed transition-colors"
            >
              {isSubmitting ? (
                <>
                  <Loader2 className="w-4 h-4 animate-spin" aria-hidden="true" />
                  <span>Saving...</span>
                </>
              ) : (
                <>
                  {isEditing ? (
                    <Save className="w-4 h-4" aria-hidden="true" />
                  ) : (
                    <GraduationCap className="w-4 h-4" aria-hidden="true" />
                  )}
                  <span>{isEditing ? 'Save Changes' : 'Add Student'}</span>
                </>
              )}
            </button>
          </div>
        </form>
      )}
    </div>
  );
}
