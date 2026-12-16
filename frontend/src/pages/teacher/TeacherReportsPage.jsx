import { useCallback, useEffect, useState } from 'react';
import { FileText, Loader2, Printer, RefreshCw, Search } from 'lucide-react';
import PageHeader from '../../components/PageHeader';
import MonthlyReportPreview from '../../components/reports/MonthlyReportPreview';
import { getTeacherClasses } from '../../services/classService';
import { getTeacherStudents } from '../../services/studentService';
import { getTeacherMonthlyReport } from '../../services/reportService';
import {
  REPORT_LANGUAGES,
  getCurrentMonthString,
} from '../../utils/monthlyReportHelpers';

export default function TeacherReportsPage() {
  const [classes, setClasses] = useState([]);
  const [loadingClasses, setLoadingClasses] = useState(true);
  const [classesError, setClassesError] = useState('');

  const [classId, setClassId] = useState('');
  const [students, setStudents] = useState([]);
  const [loadingStudents, setLoadingStudents] = useState(false);
  const [studentsError, setStudentsError] = useState('');

  const [studentId, setStudentId] = useState('');
  const [month, setMonth] = useState(getCurrentMonthString);
  const [language, setLanguage] = useState('en-IN');

  const [report, setReport] = useState(null);
  const [loadingReport, setLoadingReport] = useState(false);
  const [reportError, setReportError] = useState('');
  const [monthlySummary, setMonthlySummary] = useState('');

  const loadClasses = useCallback(async () => {
    setLoadingClasses(true);
    setClassesError('');
    try {
      const list = await getTeacherClasses();
      const activeList = (list || []).filter((c) => c.isActive !== false);
      setClasses(activeList);
    } catch (err) {
      setClassesError(err?.message || 'Unable to load your assigned classes.');
    } finally {
      setLoadingClasses(false);
    }
  }, []);

  useEffect(() => {
    loadClasses();
  }, [loadClasses]);

  useEffect(() => {
    if (!classId) {
      setStudents([]);
      setStudentsError('');
      setLoadingStudents(false);
      return;
    }

    let cancelled = false;
    async function loadStudents() {
      setLoadingStudents(true);
      setStudentsError('');
      try {
        const list = await getTeacherStudents(classId);
        if (!cancelled) {
          setStudents((list || []).filter((s) => s.isActive !== false));
        }
      } catch (err) {
        if (!cancelled) {
          setStudents([]);
          setStudentsError(
            err?.message || 'Unable to load students for this class.'
          );
        }
      } finally {
        if (!cancelled) {
          setLoadingStudents(false);
        }
      }
    }

    loadStudents();
    return () => {
      cancelled = true;
    };
  }, [classId]);

  function handleClassChange(nextClassId) {
    setClassId(nextClassId);
    setStudentId('');
    setReport(null);
    setReportError('');
    setMonthlySummary('');
  }

  async function handleLoadReport(e) {
    e.preventDefault();
    if (!classId || !studentId || !month) {
      setReportError('Please select a class, student, and reporting month.');
      return;
    }

    setLoadingReport(true);
    setReportError('');
    setMonthlySummary('');
    try {
      const data = await getTeacherMonthlyReport({
        classId,
        studentId,
        month,
      });
      setReport(data);
    } catch (err) {
      setReport(null);
      setReportError(
        err?.message || 'Unable to load monthly report data for this student.'
      );
    } finally {
      setLoadingReport(false);
    }
  }

  function handlePrint() {
    if (!report) return;
    window.print();
  }

  return (
    <div className="space-y-6 print:space-y-0">
      <div className="print:hidden">
        <PageHeader
          title="Student Progress Reports"
          subtitle="Prepare individual monthly progress reports from finalized Daily Logs and print or save as A4 PDF."
          action={
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={loadClasses}
                disabled={loadingClasses}
                className="inline-flex items-center gap-1.5 rounded-lg border border-[#E5E0D5] bg-white px-3 py-2 text-sm font-medium text-[#252525] hover:bg-[#F2EFE9] disabled:opacity-50"
              >
                <RefreshCw className="w-4 h-4" aria-hidden="true" />
                <span>Refresh</span>
              </button>
              <button
                type="button"
                disabled={!report}
                onClick={handlePrint}
                className="inline-flex items-center gap-2 rounded-lg bg-emerald-700 px-4 py-2 text-sm font-medium text-white hover:bg-emerald-800 disabled:opacity-50 disabled:cursor-not-allowed transition-colors"
              >
                <Printer className="w-4 h-4" aria-hidden="true" />
                <span>Print / Save PDF</span>
              </button>
            </div>
          }
        />
      </div>

      {classesError && (
        <div
          role="alert"
          className="print:hidden rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700"
        >
          {classesError}
        </div>
      )}

      {/* Selection Form */}
      <form
        onSubmit={handleLoadReport}
        className="print:hidden bg-white rounded-xl border border-[#E5E0D5] p-5 shadow-xs space-y-4"
      >
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          <div>
            <label
              htmlFor="report-class"
              className="block text-sm font-medium text-[#252525] mb-1.5"
            >
              Class <span className="text-red-600">*</span>
            </label>
            <select
              id="report-class"
              value={classId}
              disabled={loadingClasses}
              onChange={(e) => handleClassChange(e.target.value)}
              className="w-full rounded-lg border border-[#E5E0D5] bg-white px-3 py-2 text-sm text-[#252525] focus:border-[#1B4332] focus:outline-none focus:ring-2 focus:ring-[#1B4332]/20 disabled:bg-[#F2EFE9]"
            >
              <option value="">
                {loadingClasses
                  ? 'Loading classes...'
                  : classes.length === 0
                    ? 'No assigned classes'
                    : 'Select class...'}
              </option>
              {classes.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.name}
                  {c.section ? ` - ${c.section}` : ''} ({c.academicYear})
                </option>
              ))}
            </select>
          </div>

          <div>
            <label
              htmlFor="report-student"
              className="block text-sm font-medium text-[#252525] mb-1.5"
            >
              Student <span className="text-red-600">*</span>
            </label>
            <select
              id="report-student"
              value={studentId}
              disabled={!classId || loadingStudents || students.length === 0}
              onChange={(e) => {
                setStudentId(e.target.value);
                setReportError('');
                setMonthlySummary('');
              }}
              className="w-full rounded-lg border border-[#E5E0D5] bg-white px-3 py-2 text-sm text-[#252525] focus:border-[#1B4332] focus:outline-none focus:ring-2 focus:ring-[#1B4332]/20 disabled:bg-[#F2EFE9]"
            >
              <option value="">
                {!classId
                  ? 'Select class first...'
                  : loadingStudents
                    ? 'Loading students...'
                    : students.length === 0
                      ? 'No active students'
                      : 'Select student...'}
              </option>
              {students.map((s) => (
                <option key={s.id} value={s.id}>
                  {s.rollNumber}. {s.fullName}
                </option>
              ))}
            </select>
            {studentsError && (
              <p className="mt-1 text-xs text-red-600">{studentsError}</p>
            )}
          </div>

          <div>
            <label
              htmlFor="report-month"
              className="block text-sm font-medium text-[#252525] mb-1.5"
            >
              Reporting Month <span className="text-red-600">*</span>
            </label>
            <input
              id="report-month"
              type="month"
              value={month}
              onChange={(e) => {
                setMonth(e.target.value);
                setReportError('');
              }}
              className="w-full rounded-lg border border-[#E5E0D5] px-3 py-2 text-sm text-[#252525] focus:border-[#1B4332] focus:outline-none focus:ring-2 focus:ring-[#1B4332]/20"
            />
          </div>

          <div>
            <label
              htmlFor="report-language"
              className="block text-sm font-medium text-[#252525] mb-1.5"
            >
              Report Language
            </label>
            <select
              id="report-language"
              value={language}
              onChange={(e) => setLanguage(e.target.value)}
              className="w-full rounded-lg border border-[#E5E0D5] bg-white px-3 py-2 text-sm text-[#252525] focus:border-[#1B4332] focus:outline-none focus:ring-2 focus:ring-[#1B4332]/20"
            >
              {REPORT_LANGUAGES.map((lang) => (
                <option key={lang.code} value={lang.code}>
                  {lang.label}
                </option>
              ))}
            </select>
          </div>
        </div>

        <div className="flex justify-end">
          <button
            type="submit"
            disabled={loadingReport || !classId || !studentId || !month}
            className="inline-flex items-center gap-2 rounded-lg bg-[#1B4332] px-4 py-2 text-sm font-medium text-white hover:bg-[#143326] disabled:opacity-50 disabled:cursor-not-allowed transition-colors"
          >
            {loadingReport ? (
              <Loader2 className="w-4 h-4 animate-spin" aria-hidden="true" />
            ) : (
              <Search className="w-4 h-4" aria-hidden="true" />
            )}
            <span>{loadingReport ? 'Loading Report...' : 'Load Report'}</span>
          </button>
        </div>
      </form>

      {reportError && (
        <div
          role="alert"
          className="print:hidden rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700"
        >
          {reportError}
        </div>
      )}

      {!report && !loadingReport && !reportError && (
        <div className="print:hidden bg-white rounded-xl border border-[#E5E0D5] p-10 text-center shadow-xs">
          <div className="mx-auto mb-3 w-11 h-11 rounded-xl bg-[#E8F3EC] text-[#1B4332] flex items-center justify-center">
            <FileText className="w-5 h-5" aria-hidden="true" />
          </div>
          <h2 className="text-base font-semibold text-[#252525]">
            Select a Student and Month
          </h2>
          <p className="mt-1.5 text-sm text-[#647067] max-w-md mx-auto">
            Choose an assigned class, active student, and reporting month above, then click Load Report to preview and print the monthly progress report.
          </p>
        </div>
      )}

      {report && (
        <MonthlyReportPreview
          report={report}
          language={language}
          monthlySummary={monthlySummary}
          onChangeSummary={setMonthlySummary}
        />
      )}
    </div>
  );
}
