import { AlertTriangle } from 'lucide-react';
import {
  formatAttendancePercentage,
  formatMonthLabel,
  getReportLabels,
} from '../../utils/monthlyReportHelpers';

export default function MonthlyReportPreview({
  report,
  language = 'en-IN',
  monthlySummary = '',
  onChangeSummary,
}) {
  if (!report) return null;

  const labels = getReportLabels(language);
  const { student, classInfo, month, attendance, topicsCovered, activities, observations } =
    report;

  const classLabel = classInfo?.section
    ? `${classInfo.name} - ${classInfo.section}`
    : classInfo?.name || '';

  return (
    <article className="font-worksheet bg-white rounded-xl border border-[#E5E0D5] p-6 sm:p-8 shadow-xs space-y-6 print:border-0 print:rounded-none print:shadow-none print:p-2">
      {/* Header */}
      <header className="border-b-2 border-[#252525] pb-4 flex flex-col sm:flex-row sm:items-end sm:justify-between gap-2">
        <div>
          <h2 className="text-xl font-bold text-[#252525]">
            {labels.reportTitle}
          </h2>
          <p className="text-sm text-[#647067] mt-0.5">
            {classLabel}
            {classInfo?.academicYear ? ` (${classInfo.academicYear})` : ''}
          </p>
        </div>
        <div className="text-sm text-[#252525] font-medium">
          {labels.reportingMonth}: {formatMonthLabel(month)}
        </div>
      </header>

      {/* Student Info */}
      <section className="space-y-2">
        <h3 className="text-xs font-bold uppercase tracking-wider text-[#647067]">
          {labels.studentInfo}
        </h3>
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 rounded-lg border border-[#E5E0D5] bg-[#F2EFE9]/70 p-3.5 text-sm print:bg-white">
          <div>
            <span className="text-xs text-[#647067] block">{labels.studentName}</span>
            <span className="font-semibold text-[#252525]">{student?.fullName}</span>
          </div>
          <div>
            <span className="text-xs text-[#647067] block">{labels.className}</span>
            <span className="font-semibold text-[#252525]">{classLabel}</span>
          </div>
          <div>
            <span className="text-xs text-[#647067] block">{labels.rollNumber}</span>
            <span className="font-semibold text-[#252525]">{student?.rollNumber}</span>
          </div>
        </div>
      </section>

      {/* Attendance Summary */}
      <section className="space-y-2.5">
        <h3 className="text-xs font-bold uppercase tracking-wider text-[#647067]">
          {labels.attendanceSummary}
        </h3>
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 text-sm">
          <div className="rounded-lg border border-[#E5E0D5] p-3">
            <span className="text-xs text-[#647067] block">{labels.recordedDays}</span>
            <span className="text-lg font-bold text-[#252525]">
              {attendance?.totalRecordedDays ?? 0}
            </span>
          </div>
          <div className="rounded-lg border border-emerald-200 bg-emerald-50/50 p-3 print:bg-white">
            <span className="text-xs text-emerald-700 block">{labels.presentDays}</span>
            <span className="text-lg font-bold text-emerald-800">
              {attendance?.presentDays ?? 0}
            </span>
          </div>
          <div className="rounded-lg border border-red-200 bg-red-50/50 p-3 print:bg-white">
            <span className="text-xs text-red-700 block">{labels.absentDays}</span>
            <span className="text-lg font-bold text-red-800">
              {attendance?.absentDays ?? 0}
            </span>
          </div>
          <div className="rounded-lg border border-[#2D6A4F]/25 bg-[#E8F3EC]/50 p-3 print:bg-white">
            <span className="text-xs text-[#1B4332] block">{labels.attendanceRate}</span>
            <span className="text-lg font-bold text-[#1B4332]">
              {formatAttendancePercentage(
                attendance?.attendancePercentage,
                labels.notAvailable
              )}
            </span>
          </div>
        </div>

        {attendance?.conflictCount > 0 && (
          <div
            role="alert"
            className="rounded-lg border border-amber-300 bg-amber-50 p-3 text-xs text-amber-900 flex items-start gap-2 print:bg-white"
          >
            <AlertTriangle className="w-4 h-4 text-amber-700 shrink-0 mt-0.5" aria-hidden="true" />
            <div>
              <p className="font-semibold">{labels.conflictTitle}</p>
              <p className="mt-0.5">{labels.conflictBody}</p>
              <p className="mt-1 font-medium">
                {attendance.conflictDates.join(', ')}
              </p>
            </div>
          </div>
        )}
      </section>

      {/* Topics Covered */}
      <section className="space-y-2">
        <h3 className="text-xs font-bold uppercase tracking-wider text-[#647067]">
          {labels.topicsCovered}
        </h3>
        {topicsCovered && topicsCovered.length > 0 ? (
          <ul className="divide-y divide-[#E5E0D5] border border-[#E5E0D5] rounded-lg text-sm">
            {topicsCovered.map((item, idx) => (
              <li key={`${item.logDate}-${idx}`} className="px-3.5 py-2 flex gap-3">
                <span className="text-xs font-medium text-[#647067] shrink-0 pt-0.5">
                  {item.logDate}
                </span>
                <span className="text-[#252525] whitespace-pre-wrap">{item.text}</span>
              </li>
            ))}
          </ul>
        ) : (
          <p className="text-sm text-[#647067] italic">{labels.noTopics}</p>
        )}
      </section>

      {/* Classroom Activities */}
      <section className="space-y-2">
        <h3 className="text-xs font-bold uppercase tracking-wider text-[#647067]">
          {labels.activities}
        </h3>
        {activities && activities.length > 0 ? (
          <ul className="divide-y divide-[#E5E0D5] border border-[#E5E0D5] rounded-lg text-sm">
            {activities.map((item, idx) => (
              <li key={`${item.logDate}-${idx}`} className="px-3.5 py-2 flex gap-3">
                <span className="text-xs font-medium text-[#647067] shrink-0 pt-0.5">
                  {item.logDate}
                </span>
                <span className="text-[#252525] whitespace-pre-wrap">{item.text}</span>
              </li>
            ))}
          </ul>
        ) : (
          <p className="text-sm text-[#647067] italic">{labels.noActivities}</p>
        )}
      </section>

      {/* Student-Specific Observations */}
      <section className="space-y-2">
        <h3 className="text-xs font-bold uppercase tracking-wider text-[#647067]">
          {labels.observations}
        </h3>
        {observations && observations.length > 0 ? (
          <ul className="divide-y divide-[#E5E0D5] border border-[#E5E0D5] rounded-lg text-sm">
            {observations.map((obs, idx) => (
              <li key={`${obs.logDate}-${idx}`} className="px-3.5 py-2 flex gap-3">
                <span className="text-xs font-medium text-[#647067] shrink-0 pt-0.5">
                  {obs.logDate}
                </span>
                <span className="text-[#252525] whitespace-pre-wrap">
                  {obs.observationText}
                </span>
              </li>
            ))}
          </ul>
        ) : (
          <p className="text-sm text-[#647067] italic">{labels.noObservations}</p>
        )}
      </section>

      {/* Editable Teacher Monthly Summary */}
      <section className="space-y-2">
        <label
          htmlFor="report-monthly-summary"
          className="block text-xs font-bold uppercase tracking-wider text-[#647067]"
        >
          {labels.monthlySummary}
        </label>
        <textarea
          id="report-monthly-summary"
          rows={4}
          autoComplete="off"
          value={monthlySummary}
          onChange={(e) => onChangeSummary(e.target.value)}
          placeholder={labels.summaryPlaceholder}
          className="w-full rounded-lg border border-[#E5E0D5] px-3.5 py-2.5 text-sm text-[#252525] leading-relaxed placeholder:text-[#647067]/70 focus:border-[#1B4332] focus:outline-none focus:ring-2 focus:ring-[#1B4332]/20 print:hidden"
        />
        <div className="hidden print:block rounded-lg border border-[#E5E0D5] p-3 min-h-[72px] text-sm text-[#252525] whitespace-pre-wrap">
          {monthlySummary.trim() ? monthlySummary : labels.noSummaryPrint}
        </div>
      </section>

      {/* Signature Area */}
      <footer className="pt-8 border-t border-[#E5E0D5] flex items-end justify-between text-xs text-[#647067]">
        <div>
          <p className="border-t border-[#647067] pt-1.5 min-w-[140px]">
            {labels.dateLabel}
          </p>
        </div>
        <div className="text-right">
          <p className="border-t border-[#647067] pt-1.5 min-w-[180px]">
            {labels.teacherSignature}
          </p>
        </div>
      </footer>
    </article>
  );
}
