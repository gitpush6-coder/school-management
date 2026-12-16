import { useState } from 'react';
import { BookOpen, Loader2, Save, X } from 'lucide-react';

const CLASS_NAMES = [
  'Nursery',
  'LKG',
  'UKG',
  'Class 1',
  'Class 2',
  'Class 3',
  'Class 4',
];

const SECTIONS = [
  { value: '', label: 'None' },
  { value: 'A', label: 'Section A' },
  { value: 'B', label: 'Section B' },
];

export default function ClassForm({
  initialClass = null,
  defaultAcademicYear = '',
  onSubmit,
  onCancel,
}) {
  const isEditing = Boolean(initialClass);

  const [name, setName] = useState(initialClass?.name || 'Nursery');
  const [section, setSection] = useState(initialClass?.section || '');
  const [academicYear, setAcademicYear] = useState(
    initialClass?.academicYear || defaultAcademicYear || ''
  );
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [formError, setFormError] = useState('');

  async function handleSubmit(event) {
    event.preventDefault();
    setFormError('');

    const cleanYear = academicYear.trim();
    if (!cleanYear || cleanYear.length < 4) {
      setFormError('Please enter a valid academic year (e.g., 2026-2027).');
      return;
    }

    setIsSubmitting(true);
    try {
      await onSubmit({
        name,
        section,
        academicYear: cleanYear,
      });
    } catch (err) {
      setFormError(err?.message || 'Unable to save class.');
    } finally {
      setIsSubmitting(false);
    }
  }

  return (
    <div className="bg-white rounded-xl border border-[#E5E0D5] p-5 sm:p-6 shadow-xs">
      <div className="flex items-center justify-between gap-3 mb-4">
        <div>
          <h2 className="text-base font-semibold text-[#252525]">
            {isEditing ? 'Edit Class' : 'Create Class'}
          </h2>
          <p className="mt-0.5 text-xs text-[#647067]">
            {isEditing
              ? 'Update class name, section, or academic year.'
              : 'Add a class from Nursery through Class 4 for the school.'}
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

      <form onSubmit={handleSubmit} className="space-y-4">
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
          <div>
            <label
              htmlFor="class-name"
              className="block text-sm font-medium text-[#252525] mb-1.5"
            >
              Class Name <span className="text-red-600">*</span>
            </label>
            <select
              id="class-name"
              value={name}
              onChange={(e) => setName(e.target.value)}
              disabled={isSubmitting}
              className="w-full rounded-lg border border-[#E5E0D5] bg-white px-3 py-2 text-sm text-[#252525] focus:border-[#1B4332] focus:outline-none focus:ring-2 focus:ring-[#1B4332]/20 disabled:bg-[#F2EFE9]"
            >
              {CLASS_NAMES.map((item) => (
                <option key={item} value={item}>
                  {item}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label
              htmlFor="class-section"
              className="block text-sm font-medium text-[#252525] mb-1.5"
            >
              Section
            </label>
            <select
              id="class-section"
              value={section}
              onChange={(e) => setSection(e.target.value)}
              disabled={isSubmitting}
              className="w-full rounded-lg border border-[#E5E0D5] bg-white px-3 py-2 text-sm text-[#252525] focus:border-[#1B4332] focus:outline-none focus:ring-2 focus:ring-[#1B4332]/20 disabled:bg-[#F2EFE9]"
            >
              {SECTIONS.map((sec) => (
                <option key={sec.label} value={sec.value}>
                  {sec.label}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label
              htmlFor="class-year"
              className="block text-sm font-medium text-[#252525] mb-1.5"
            >
              Academic Year <span className="text-red-600">*</span>
            </label>
            <input
              id="class-year"
              type="text"
              required
              value={academicYear}
              onChange={(e) => setAcademicYear(e.target.value)}
              placeholder="e.g., 2026-2027"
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
                  <BookOpen className="w-4 h-4" aria-hidden="true" />
                )}
                <span>{isEditing ? 'Save Changes' : 'Create Class'}</span>
              </>
            )}
          </button>
        </div>
      </form>
    </div>
  );
}
