import { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  ArrowRight,
  BookOpen,
  Building2,
  CalendarDays,
  CheckCircle2,
  Info,
  Loader2,
  RefreshCw,
  Save,
  Server,
  ShieldCheck,
  Users,
} from 'lucide-react';
import PageHeader from '../components/PageHeader';
import StatCard from '../components/StatCard';
import StatusBadge from '../components/StatusBadge';
import {
  getAdminSettings,
  updateAdminSettings,
} from '../services/settingsService';

const WEEKDAY_LABELS = {
  monday: 'Monday',
  tuesday: 'Tuesday',
  wednesday: 'Wednesday',
  thursday: 'Thursday',
  friday: 'Friday',
  saturday: 'Saturday',
};

const INITIAL_FORM = {
  schoolName: 'Aasha School',
  tagline: '',
  address: '',
  phone: '',
  email: '',
  currentAcademicYear: '',
};

export default function SettingsPage() {
  const [form, setForm] = useState(INITIAL_FORM);
  const [hasSavedSettings, setHasSavedSettings] = useState(false);
  const [userAccessSummary, setUserAccessSummary] = useState({
    adminCount: 0,
    activeTeacherCount: 0,
    inactiveTeacherCount: 0,
    activeClassCount: 0,
  });
  const [timetableLocks, setTimetableLocks] = useState({
    days: [],
    initializedCount: 0,
    totalDays: 6,
  });
  const [systemInfo, setSystemInfo] = useState({
    environment: '',
    firebaseProjectId: '',
    backendVersion: '',
    firebasePlan: 'Spark (Free)',
    serviceAccountConfigured: false,
  });

  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState('');
  const [isSaving, setIsSaving] = useState(false);
  const [saveFeedback, setSaveFeedback] = useState(null);

  const loadSettings = useCallback(async () => {
    setLoading(true);
    setLoadError('');
    try {
      const data = await getAdminSettings();
      setForm({
        schoolName: data.settings.schoolName || 'Aasha School',
        tagline: data.settings.tagline || '',
        address: data.settings.address || '',
        phone: data.settings.phone || '',
        email: data.settings.email || '',
        currentAcademicYear: data.settings.currentAcademicYear || '',
      });
      setHasSavedSettings(Boolean(data.settings.hasSavedSettings));
      setUserAccessSummary(data.userAccessSummary);
      setTimetableLocks(data.timetableLocks);
      setSystemInfo(data.systemInfo);
    } catch (err) {
      setLoadError(err?.message || 'Unable to load settings.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadSettings();
  }, [loadSettings]);

  function updateField(key, value) {
    setForm((prev) => ({ ...prev, [key]: value }));
    if (saveFeedback) setSaveFeedback(null);
  }

  async function handleSubmit(event) {
    event.preventDefault();
    if (isSaving) return;
    setSaveFeedback(null);

    if (!form.schoolName.trim()) {
      setSaveFeedback({
        type: 'error',
        message: 'School name is required.',
      });
      return;
    }

    setIsSaving(true);
    try {
      const saved = await updateAdminSettings({
        schoolName: form.schoolName.trim(),
        tagline: form.tagline.trim(),
        address: form.address.trim(),
        phone: form.phone.trim(),
        email: form.email.trim(),
        currentAcademicYear: form.currentAcademicYear.trim(),
      });
      setForm({
        schoolName: saved?.schoolName || form.schoolName.trim(),
        tagline: saved?.tagline || '',
        address: saved?.address || '',
        phone: saved?.phone || '',
        email: saved?.email || '',
        currentAcademicYear: saved?.currentAcademicYear || '',
      });
      setHasSavedSettings(true);
      setSaveFeedback({
        type: 'success',
        message: 'School and academic settings saved successfully.',
      });
    } catch (err) {
      // Preserve unsaved form values on error
      setSaveFeedback({
        type: 'error',
        message: err?.message || 'Unable to save settings.',
      });
    } finally {
      setIsSaving(false);
    }
  }

  return (
    <div className="space-y-6">
      <PageHeader
        title="Settings"
        subtitle="Manage school profile, default academic year, access overview, and system status."
        action={
          <button
            type="button"
            onClick={loadSettings}
            disabled={loading || isSaving}
            className="inline-flex items-center gap-1.5 rounded-lg border border-[#E5E0D5] bg-white px-3 py-2 text-sm font-medium text-[#252525] hover:bg-[#F2EFE9] disabled:opacity-50"
          >
            <RefreshCw className="w-4 h-4 text-[#647067]" aria-hidden="true" />
            <span>Refresh</span>
          </button>
        }
      />

      {loading ? (
        <div className="bg-white rounded-xl border border-[#E5E0D5] p-10 text-center shadow-xs">
          <div className="inline-flex items-center gap-2.5 text-sm font-medium text-[#647067]">
            <Loader2 className="w-5 h-5 animate-spin text-[#1B4332]" aria-hidden="true" />
            <span>Loading application settings...</span>
          </div>
        </div>
      ) : loadError ? (
        <div
          role="alert"
          className="bg-white rounded-xl border border-red-200 p-8 text-center shadow-xs"
        >
          <p className="text-sm font-medium text-red-700">{loadError}</p>
          <button
            type="button"
            onClick={loadSettings}
            className="mt-4 inline-flex items-center gap-2 rounded-lg border border-[#E5E0D5] bg-white px-4 py-2 text-sm font-medium text-[#252525] hover:bg-[#F2EFE9]"
          >
            <RefreshCw className="w-4 h-4" aria-hidden="true" />
            <span>Retry</span>
          </button>
        </div>
      ) : (
        <div className="space-y-6">
          {!hasSavedSettings && (
            <div
              role="note"
              className="rounded-xl border border-[#B4832E]/35 bg-[#FEF7E6] px-4 py-3 text-sm text-[#855B10] flex items-start gap-2.5"
            >
              <Info className="w-4 h-4 shrink-0 mt-0.5" aria-hidden="true" />
              <p>
                School settings have not been saved to Firestore yet. Default values are shown below—click <strong>Save Settings</strong> to save them.
              </p>
            </div>
          )}

          {saveFeedback && (
            <div
              role={saveFeedback.type === 'error' ? 'alert' : 'status'}
              className={`rounded-xl border px-4 py-3 text-sm flex items-center gap-2 ${
                saveFeedback.type === 'success'
                  ? 'border-[#2D6A4F]/30 bg-[#E8F3EC] text-[#1B4332]'
                  : 'border-red-200 bg-red-50 text-red-700'
              }`}
            >
              {saveFeedback.type === 'success' && (
                <CheckCircle2 className="w-4 h-4 shrink-0" aria-hidden="true" />
              )}
              <span>{saveFeedback.message}</span>
            </div>
          )}

          {/* Sections 1 & 2: Editable School Profile & Academic Settings */}
          <form onSubmit={handleSubmit} className="space-y-6">
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
              {/* School Profile */}
              <section className="lg:col-span-7 bg-white rounded-xl border border-[#E5E0D5] p-5 sm:p-6 shadow-xs space-y-4">
                <div className="flex items-center gap-2.5 pb-3 border-b border-[#E5E0D5]">
                  <div className="w-8 h-8 rounded-lg bg-[#E8F3EC] text-[#1B4332] flex items-center justify-center">
                    <Building2 className="w-4 h-4" aria-hidden="true" />
                  </div>
                  <div>
                    <h2 className="text-base font-semibold text-[#252525]">
                      School Profile
                    </h2>
                    <p className="text-xs text-[#647067]">
                      Official school identity and contact details.
                    </p>
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div className="sm:col-span-2">
                    <label
                      htmlFor="settings-school-name"
                      className="block text-sm font-medium text-[#252525] mb-1.5"
                    >
                      School Name <span className="text-red-600">*</span>
                    </label>
                    <input
                      id="settings-school-name"
                      type="text"
                      required
                      maxLength={120}
                      value={form.schoolName}
                      disabled={isSaving}
                      onChange={(e) => updateField('schoolName', e.target.value)}
                      placeholder="Aasha School"
                      className="w-full rounded-lg border border-[#E5E0D5] bg-white px-3.5 py-2 text-sm text-[#252525] focus:border-[#1B4332] focus:outline-none focus:ring-2 focus:ring-[#1B4332]/20 disabled:bg-[#F2EFE9]"
                    />
                  </div>

                  <div className="sm:col-span-2">
                    <label
                      htmlFor="settings-tagline"
                      className="block text-sm font-medium text-[#252525] mb-1.5"
                    >
                      Tagline
                    </label>
                    <input
                      id="settings-tagline"
                      type="text"
                      maxLength={160}
                      value={form.tagline}
                      disabled={isSaving}
                      onChange={(e) => updateField('tagline', e.target.value)}
                      placeholder="Optional school motto or tagline"
                      className="w-full rounded-lg border border-[#E5E0D5] bg-white px-3.5 py-2 text-sm text-[#252525] focus:border-[#1B4332] focus:outline-none focus:ring-2 focus:ring-[#1B4332]/20 disabled:bg-[#F2EFE9]"
                    />
                  </div>

                  <div className="sm:col-span-2">
                    <label
                      htmlFor="settings-address"
                      className="block text-sm font-medium text-[#252525] mb-1.5"
                    >
                      Address
                    </label>
                    <textarea
                      id="settings-address"
                      rows={2}
                      maxLength={300}
                      value={form.address}
                      disabled={isSaving}
                      onChange={(e) => updateField('address', e.target.value)}
                      placeholder="School street address, city, state"
                      className="w-full rounded-lg border border-[#E5E0D5] bg-white px-3.5 py-2 text-sm text-[#252525] focus:border-[#1B4332] focus:outline-none focus:ring-2 focus:ring-[#1B4332]/20 disabled:bg-[#F2EFE9]"
                    />
                  </div>

                  <div>
                    <label
                      htmlFor="settings-phone"
                      className="block text-sm font-medium text-[#252525] mb-1.5"
                    >
                      Phone
                    </label>
                    <input
                      id="settings-phone"
                      type="text"
                      maxLength={30}
                      value={form.phone}
                      disabled={isSaving}
                      onChange={(e) => updateField('phone', e.target.value)}
                      placeholder="Optional contact number"
                      className="w-full rounded-lg border border-[#E5E0D5] bg-white px-3.5 py-2 text-sm text-[#252525] focus:border-[#1B4332] focus:outline-none focus:ring-2 focus:ring-[#1B4332]/20 disabled:bg-[#F2EFE9]"
                    />
                  </div>

                  <div>
                    <label
                      htmlFor="settings-email"
                      className="block text-sm font-medium text-[#252525] mb-1.5"
                    >
                      Email
                    </label>
                    <input
                      id="settings-email"
                      type="email"
                      maxLength={120}
                      value={form.email}
                      disabled={isSaving}
                      onChange={(e) => updateField('email', e.target.value)}
                      placeholder="office@example.com"
                      className="w-full rounded-lg border border-[#E5E0D5] bg-white px-3.5 py-2 text-sm text-[#252525] focus:border-[#1B4332] focus:outline-none focus:ring-2 focus:ring-[#1B4332]/20 disabled:bg-[#F2EFE9]"
                    />
                  </div>
                </div>
              </section>

              {/* Academic Settings */}
              <section className="lg:col-span-5 bg-white rounded-xl border border-[#E5E0D5] p-5 sm:p-6 shadow-xs space-y-4">
                <div className="flex items-center gap-2.5 pb-3 border-b border-[#E5E0D5]">
                  <div className="w-8 h-8 rounded-lg bg-[#E8F3EC] text-[#1B4332] flex items-center justify-center">
                    <BookOpen className="w-4 h-4" aria-hidden="true" />
                  </div>
                  <div>
                    <h2 className="text-base font-semibold text-[#252525]">
                      Academic Settings
                    </h2>
                    <p className="text-xs text-[#647067]">
                      Default academic year for newly created classes.
                    </p>
                  </div>
                </div>

                <div>
                  <label
                    htmlFor="settings-academic-year"
                    className="block text-sm font-medium text-[#252525] mb-1.5"
                  >
                    Current Academic Year
                  </label>
                  <input
                    id="settings-academic-year"
                    type="text"
                    maxLength={20}
                    value={form.currentAcademicYear}
                    disabled={isSaving}
                    onChange={(e) =>
                      updateField('currentAcademicYear', e.target.value)
                    }
                    placeholder="e.g., 2026-2027"
                    className="w-full rounded-lg border border-[#E5E0D5] bg-white px-3.5 py-2 text-sm text-[#252525] focus:border-[#1B4332] focus:outline-none focus:ring-2 focus:ring-[#1B4332]/20 disabled:bg-[#F2EFE9]"
                  />
                  <p className="mt-2 text-xs text-[#647067] leading-relaxed">
                    Used as the default academic year when creating new classes if no explicit year is entered. Existing classes are not altered.
                  </p>
                </div>

                <div className="pt-3 border-t border-[#E5E0D5] flex justify-end">
                  <button
                    type="submit"
                    disabled={isSaving}
                    className="inline-flex items-center gap-2 rounded-lg bg-[#1B4332] px-4 py-2.5 text-sm font-medium text-white hover:bg-[#143326] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#1B4332] focus-visible:ring-offset-2 disabled:opacity-60 disabled:cursor-not-allowed transition-colors"
                  >
                    {isSaving ? (
                      <Loader2 className="w-4 h-4 animate-spin" aria-hidden="true" />
                    ) : (
                      <Save className="w-4 h-4" aria-hidden="true" />
                    )}
                    <span>{isSaving ? 'Saving...' : 'Save Settings'}</span>
                  </button>
                </div>
              </section>
            </div>
          </form>

          {/* Section 3: User & Access Overview */}
          <section className="space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <Users className="w-4 h-4 text-[#1B4332]" aria-hidden="true" />
                <h2 className="text-base font-semibold text-[#252525]">
                  User & Access Overview
                </h2>
              </div>
              <div className="flex items-center gap-3 text-xs font-medium">
                <Link
                  to="/admin/teachers"
                  className="inline-flex items-center gap-1 text-[#1B4332] hover:text-[#143326]"
                >
                  <span>Manage Teachers</span>
                  <ArrowRight className="w-3.5 h-3.5" aria-hidden="true" />
                </Link>
                <Link
                  to="/admin/classes"
                  className="inline-flex items-center gap-1 text-[#1B4332] hover:text-[#143326]"
                >
                  <span>Manage Classes</span>
                  <ArrowRight className="w-3.5 h-3.5" aria-hidden="true" />
                </Link>
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
              <StatCard
                label="Admin Accounts"
                value={userAccessSummary.adminCount}
                icon={ShieldCheck}
              />
              <StatCard
                label="Active Teachers"
                value={userAccessSummary.activeTeacherCount}
                icon={Users}
              />
              <StatCard
                label="Inactive Teachers"
                value={userAccessSummary.inactiveTeacherCount}
                icon={Users}
              />
              <StatCard
                label="Active Classes"
                value={userAccessSummary.activeClassCount}
                icon={BookOpen}
              />
            </div>
          </section>

          {/* Sections 4 & 5: Timetable Locks & System Information */}
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6 items-start">
            {/* Timetable Lock Status */}
            <section className="bg-white rounded-xl border border-[#E5E0D5] p-5 sm:p-6 shadow-xs space-y-4">
              <div className="flex items-center justify-between gap-2 pb-3 border-b border-[#E5E0D5]">
                <div className="flex items-center gap-2.5">
                  <div className="w-8 h-8 rounded-lg bg-[#E8F3EC] text-[#1B4332] flex items-center justify-center">
                    <CalendarDays className="w-4 h-4" aria-hidden="true" />
                  </div>
                  <div>
                    <h2 className="text-base font-semibold text-[#252525]">
                      Timetable Lock Status
                    </h2>
                    <p className="text-xs text-[#647067]">
                      Monday–Saturday concurrency locks (Sunday excluded).
                    </p>
                  </div>
                </div>
                <StatusBadge
                  variant={
                    timetableLocks.initializedCount === timetableLocks.totalDays
                      ? 'green'
                      : 'gold'
                  }
                >
                  {timetableLocks.initializedCount} / {timetableLocks.totalDays} Ready
                </StatusBadge>
              </div>

              <div className="grid grid-cols-2 sm:grid-cols-3 gap-2.5">
                {timetableLocks.days.map((day) => (
                  <div
                    key={day.dayOfWeek}
                    className="rounded-lg border border-[#E5E0D5] bg-[#F8F6F1]/60 px-3 py-2.5 flex items-center justify-between gap-2"
                  >
                    <span className="text-xs font-medium text-[#252525]">
                      {WEEKDAY_LABELS[day.dayOfWeek] || day.dayOfWeek}
                    </span>
                    <StatusBadge variant={day.initialized ? 'green' : 'gold'}>
                      {day.initialized ? 'Active' : 'Missing'}
                    </StatusBadge>
                  </div>
                ))}
              </div>
            </section>

            {/* System Information */}
            <section className="bg-white rounded-xl border border-[#E5E0D5] p-5 sm:p-6 shadow-xs space-y-4">
              <div className="flex items-center gap-2.5 pb-3 border-b border-[#E5E0D5]">
                <div className="w-8 h-8 rounded-lg bg-[#E8F3EC] text-[#1B4332] flex items-center justify-center">
                  <Server className="w-4 h-4" aria-hidden="true" />
                </div>
                <div>
                  <h2 className="text-base font-semibold text-[#252525]">
                    System Information
                  </h2>
                  <p className="text-xs text-[#647067]">
                    Read-only runtime and Firebase configuration summary.
                  </p>
                </div>
              </div>

              <dl className="divide-y divide-[#E5E0D5] text-sm">
                <div className="py-2.5 flex items-center justify-between gap-3">
                  <dt className="text-[#647067]">Environment</dt>
                  <dd className="font-medium text-[#252525]">
                    {systemInfo.environment || 'development'}
                  </dd>
                </div>
                <div className="py-2.5 flex items-center justify-between gap-3">
                  <dt className="text-[#647067]">Firebase Project ID</dt>
                  <dd className="font-medium text-[#252525] truncate">
                    {systemInfo.firebaseProjectId || '—'}
                  </dd>
                </div>
                <div className="py-2.5 flex items-center justify-between gap-3">
                  <dt className="text-[#647067]">Backend Version</dt>
                  <dd className="font-medium text-[#252525]">
                    {systemInfo.backendVersion || '—'}
                  </dd>
                </div>
                <div className="py-2.5 flex items-center justify-between gap-3">
                  <dt className="text-[#647067]">Firebase Plan</dt>
                  <dd className="font-medium text-[#252525]">
                    {systemInfo.firebasePlan || 'Spark (Free)'}
                  </dd>
                </div>
                <div className="py-2.5 flex items-center justify-between gap-3">
                  <dt className="text-[#647067]">Admin SDK Status</dt>
                  <dd>
                    <StatusBadge
                      variant={
                        systemInfo.serviceAccountConfigured ? 'green' : 'gold'
                      }
                    >
                      {systemInfo.serviceAccountConfigured
                        ? 'Configured'
                        : 'Not Configured'}
                    </StatusBadge>
                  </dd>
                </div>
              </dl>
            </section>
          </div>
        </div>
      )}
    </div>
  );
}
