import StatusBadge from '../StatusBadge';
import WorksheetActivitySample from './WorksheetActivitySample';
import { LANGUAGE_OPTIONS, LOCALIZED_TEXT } from './worksheetConfig';

export default function WorksheetPreview({ config }) {
  const t = LOCALIZED_TEXT[config.language] || LOCALIZED_TEXT.en;
  const languageLabel =
    LANGUAGE_OPTIONS.find((l) => l.code === config.language)?.label || 'English';

  const resolvedSubject =
    config.subject === 'Other'
      ? config.customSubject.trim() || 'Other'
      : config.subject;

  const activityTitle = t.typeTitles[config.worksheetType] || t.typeTitles.coloring;
  const worksheetTitle = config.topic.trim()
    ? `${config.topic.trim()} — ${activityTitle}`
    : `${t.topicFallback} — ${activityTitle}`;

  const schoolHeading = config.schoolName.trim() || t.schoolPlaceholder;

  return (
    <div className="space-y-3">
      {/* Sample Preview Notice (Hidden when printing) */}
      <div className="flex flex-wrap items-center justify-between gap-2 bg-white rounded-xl border border-slate-200 px-4 py-3 print:hidden">
        <div className="flex items-center gap-2">
          <StatusBadge variant="amber">Sample Layout Preview</StatusBadge>
          <span className="text-xs text-slate-600">
            Static layout preview for formatting and print checks (A4).
          </span>
        </div>
        <span className="text-xs font-medium text-slate-500">210 × 297 mm</span>
      </div>

      {/* Printable A4 Sheet */}
      <div
        lang={config.language}
        className="font-worksheet bg-white border border-slate-300 rounded-lg shadow-sm p-6 sm:p-8 w-full max-w-[210mm] mx-auto min-h-[260mm] flex flex-col justify-between print:border-0 print:rounded-none print:shadow-none print:p-0 print:max-w-none print:min-h-0"
      >
        <div className="space-y-5">
          {/* School Header */}
          <div className="border-b-2 border-slate-800 pb-4 flex items-center justify-between gap-4">
            <div className="flex items-center gap-3 min-w-0">
              {config.logoUrl && (
                <img
                  src={config.logoUrl}
                  alt="School logo"
                  className="w-12 h-12 object-contain shrink-0"
                />
              )}
              <div className="min-w-0">
                <h2 className="text-lg sm:text-xl font-bold text-slate-900 truncate">
                  {schoolHeading}
                </h2>
                <p className="text-xs text-slate-600 mt-0.5">
                  {t.classLabel}: {config.classLevel} &bull; {t.subjectLabel}:{' '}
                  {resolvedSubject} &bull; {languageLabel}
                </p>
              </div>
            </div>
          </div>

          {/* Student Info Row */}
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 text-sm text-slate-800 pt-1">
            <div className="sm:col-span-2 flex items-end gap-2">
              <span className="font-medium shrink-0">{t.studentNameLabel}:</span>
              <div className="flex-1 border-b border-slate-400 h-5" />
            </div>
            <div className="flex items-end gap-2">
              <span className="font-medium shrink-0">{t.dateLabel}:</span>
              <div className="flex-1 border-b border-slate-400 h-5" />
            </div>
          </div>

          {/* Worksheet Title & Instructions */}
          <div className="bg-slate-50 border border-slate-200 rounded-lg p-3.5 space-y-1 print:bg-white">
            <h3 className="text-base sm:text-lg font-bold text-slate-900">
              {worksheetTitle}
            </h3>
            <p className="text-xs sm:text-sm text-slate-700">
              {t.instructions[config.worksheetType]}
            </p>
          </div>

          {/* Sample Activity Body */}
          <WorksheetActivitySample
            worksheetType={config.worksheetType}
            language={config.language}
          />
        </div>

        {/* Subtle Sheet Footer */}
        <div className="pt-6 mt-6 border-t border-slate-200 flex items-center justify-between text-[11px] text-slate-400">
          <span>{schoolHeading}</span>
          <span>
            {config.classLevel} &bull; {resolvedSubject}
          </span>
        </div>
      </div>
    </div>
  );
}
