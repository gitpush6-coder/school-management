import { useRef, useState } from 'react';
import { Printer, RotateCcw, Upload, X } from 'lucide-react';
import {
  CLASS_OPTIONS,
  SUBJECT_OPTIONS,
  WORKSHEET_TYPES,
  LANGUAGE_OPTIONS,
} from './worksheetConfig';

const ALLOWED_LOGO_TYPES = ['image/png', 'image/jpeg', 'image/svg+xml'];
const MAX_LOGO_SIZE_BYTES = 2 * 1024 * 1024; // 2 MB

export default function WorksheetForm({
  config,
  onChange,
  onLogoChange,
  onRemoveLogo,
  onReset,
  onPrint,
}) {
  const fileInputRef = useRef(null);
  const [logoError, setLogoError] = useState('');

  function handleFieldChange(field, value) {
    onChange({ ...config, [field]: value });
  }

  function handleFileSelect(event) {
    const file = event.target.files?.[0];
    if (!file) return;

    if (!ALLOWED_LOGO_TYPES.includes(file.type)) {
      setLogoError('Please upload a PNG, JPG, or SVG image.');
      event.target.value = '';
      return;
    }

    if (file.size > MAX_LOGO_SIZE_BYTES) {
      setLogoError('Logo file must be 2 MB or smaller.');
      event.target.value = '';
      return;
    }

    setLogoError('');
    onLogoChange(file);
  }

  function handleClearLogo() {
    setLogoError('');
    if (fileInputRef.current) {
      fileInputRef.current.value = '';
    }
    onRemoveLogo();
  }

  function handleResetClick() {
    setLogoError('');
    if (fileInputRef.current) {
      fileInputRef.current.value = '';
    }
    onReset();
  }

  return (
    <form
      onSubmit={(e) => {
        e.preventDefault();
        onPrint();
      }}
      className="bg-white rounded-xl border border-slate-200 p-5 sm:p-6 shadow-xs space-y-5 print:hidden"
    >
      <div>
        <h2 className="text-base font-semibold text-slate-900">
          Worksheet Settings
        </h2>
        <p className="mt-1 text-xs text-slate-500">
          Configure class, subject, activity type, and language to update the A4 preview.
        </p>
      </div>

      {/* Class & Subject */}
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
        <div>
          <label
            htmlFor="worksheet-class"
            className="block text-sm font-medium text-slate-700 mb-1.5"
          >
            Class / Age Group
          </label>
          <select
            id="worksheet-class"
            value={config.classLevel}
            onChange={(e) => handleFieldChange('classLevel', e.target.value)}
            className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 focus:border-blue-600 focus:outline-none focus:ring-2 focus:ring-blue-600/20"
          >
            {CLASS_OPTIONS.map((cls) => (
              <option key={cls} value={cls}>
                {cls}
              </option>
            ))}
          </select>
        </div>

        <div>
          <label
            htmlFor="worksheet-subject"
            className="block text-sm font-medium text-slate-700 mb-1.5"
          >
            Subject
          </label>
          <select
            id="worksheet-subject"
            value={config.subject}
            onChange={(e) => handleFieldChange('subject', e.target.value)}
            className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 focus:border-blue-600 focus:outline-none focus:ring-2 focus:ring-blue-600/20"
          >
            {SUBJECT_OPTIONS.map((subj) => (
              <option key={subj} value={subj}>
                {subj}
              </option>
            ))}
          </select>
        </div>
      </div>

      {/* Custom Subject if Other */}
      {config.subject === 'Other' && (
        <div>
          <label
            htmlFor="custom-subject"
            className="block text-sm font-medium text-slate-700 mb-1.5"
          >
            Custom Subject
          </label>
          <input
            id="custom-subject"
            type="text"
            value={config.customSubject}
            onChange={(e) => handleFieldChange('customSubject', e.target.value)}
            placeholder="Enter subject name"
            className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm text-slate-900 placeholder:text-slate-400 focus:border-blue-600 focus:outline-none focus:ring-2 focus:ring-blue-600/20"
          />
        </div>
      )}

      {/* Topic */}
      <div>
        <label
          htmlFor="worksheet-topic"
          className="block text-sm font-medium text-slate-700 mb-1.5"
        >
          Topic <span className="text-red-600">*</span>
        </label>
        <input
          id="worksheet-topic"
          type="text"
          required
          value={config.topic}
          onChange={(e) => handleFieldChange('topic', e.target.value)}
          placeholder="e.g., Alphabets, Numbers, Animals, Shapes, Fruits"
          className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm text-slate-900 placeholder:text-slate-400 focus:border-blue-600 focus:outline-none focus:ring-2 focus:ring-blue-600/20"
        />
      </div>

      {/* Worksheet Type */}
      <div>
        <span className="block text-sm font-medium text-slate-700 mb-2">
          Worksheet Type
        </span>
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
          {WORKSHEET_TYPES.map((type) => {
            const Icon = type.icon;
            const isSelected = config.worksheetType === type.id;
            return (
              <button
                key={type.id}
                type="button"
                onClick={() => handleFieldChange('worksheetType', type.id)}
                aria-pressed={isSelected}
                className={`text-left rounded-xl border p-3 transition-colors flex items-start gap-3 ${
                  isSelected
                    ? 'border-blue-600 bg-blue-50/70 ring-1 ring-blue-600'
                    : 'border-slate-200 bg-white hover:border-slate-300 hover:bg-slate-50'
                }`}
              >
                <div
                  className={`w-8 h-8 rounded-lg flex items-center justify-center shrink-0 ${
                    isSelected
                      ? 'bg-blue-700 text-white'
                      : 'bg-slate-100 text-slate-600'
                  }`}
                >
                  <Icon className="w-4 h-4" aria-hidden="true" />
                </div>
                <div className="min-w-0">
                  <p
                    className={`text-sm font-medium ${
                      isSelected ? 'text-blue-900' : 'text-slate-900'
                    }`}
                  >
                    {type.label}
                  </p>
                  <p className="text-xs text-slate-500 leading-snug mt-0.5">
                    {type.description}
                  </p>
                </div>
              </button>
            );
          })}
        </div>
      </div>

      {/* Language */}
      <div>
        <span className="block text-sm font-medium text-slate-700 mb-2">
          Language
        </span>
        <div className="grid grid-cols-3 gap-2">
          {LANGUAGE_OPTIONS.map((lang) => {
            const isSelected = config.language === lang.code;
            return (
              <button
                key={lang.code}
                type="button"
                onClick={() => handleFieldChange('language', lang.code)}
                aria-pressed={isSelected}
                className={`rounded-lg border px-3 py-2 text-sm font-medium transition-colors ${
                  isSelected
                    ? 'border-blue-600 bg-blue-700 text-white'
                    : 'border-slate-300 bg-white text-slate-700 hover:bg-slate-50'
                }`}
              >
                {lang.label}
              </button>
            );
          })}
        </div>
      </div>

      {/* Optional School Branding */}
      <div className="pt-4 border-t border-slate-200 space-y-4">
        <p className="text-xs font-semibold uppercase tracking-wider text-slate-500">
          School Branding (Optional)
        </p>

        <div>
          <label
            htmlFor="school-name"
            className="block text-sm font-medium text-slate-700 mb-1.5"
          >
            School Name
          </label>
          <input
            id="school-name"
            type="text"
            value={config.schoolName}
            onChange={(e) => handleFieldChange('schoolName', e.target.value)}
            placeholder="Enter school name for header"
            className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm text-slate-900 placeholder:text-slate-400 focus:border-blue-600 focus:outline-none focus:ring-2 focus:ring-blue-600/20"
          />
        </div>

        <div>
          <label
            htmlFor="school-logo"
            className="block text-sm font-medium text-slate-700 mb-1.5"
          >
            School Logo (PNG, JPG, SVG)
          </label>
          <div className="flex flex-wrap items-center gap-3">
            <label
              htmlFor="school-logo"
              className="inline-flex items-center gap-2 rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50 cursor-pointer"
            >
              <Upload className="w-4 h-4 text-slate-500" aria-hidden="true" />
              <span>{config.logoUrl ? 'Change Logo' : 'Upload Logo'}</span>
            </label>
            <input
              ref={fileInputRef}
              id="school-logo"
              type="file"
              accept=".png,.jpg,.jpeg,.svg,image/png,image/jpeg,image/svg+xml"
              onChange={handleFileSelect}
              className="sr-only"
            />

            {config.logoUrl && (
              <div className="flex items-center gap-2 rounded-lg border border-slate-200 bg-slate-50 px-2.5 py-1.5">
                <img
                  src={config.logoUrl}
                  alt="Uploaded school logo preview"
                  className="w-6 h-6 object-contain rounded"
                />
                <span className="text-xs text-slate-600 max-w-[140px] truncate">
                  {config.logoName}
                </span>
                <button
                  type="button"
                  onClick={handleClearLogo}
                  className="p-0.5 text-slate-400 hover:text-slate-700"
                  aria-label="Remove logo"
                >
                  <X className="w-3.5 h-3.5" aria-hidden="true" />
                </button>
              </div>
            )}
          </div>
          {logoError && (
            <p className="mt-1.5 text-xs text-red-600" role="alert">
              {logoError}
            </p>
          )}
        </div>
      </div>

      {/* Actions */}
      <div className="pt-4 border-t border-slate-200 flex flex-wrap items-center justify-between gap-3">
        <button
          type="button"
          onClick={handleResetClick}
          className="inline-flex items-center gap-2 rounded-lg border border-slate-300 bg-white px-4 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50 transition-colors"
        >
          <RotateCcw className="w-4 h-4" aria-hidden="true" />
          Reset
        </button>

        <button
          type="submit"
          className="inline-flex items-center gap-2 rounded-lg bg-blue-700 px-4 py-2 text-sm font-medium text-white hover:bg-blue-800 transition-colors"
        >
          <Printer className="w-4 h-4" aria-hidden="true" />
          Print / Save as PDF
        </button>
      </div>
    </form>
  );
}
