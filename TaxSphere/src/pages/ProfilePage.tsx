import React, { useEffect, useState } from 'react';
import {
  AlertCircle,
  ArrowRight,
  Check,
  Download,
  Loader2,
  LogOut,
  RotateCcw,
  Save,
  ShieldCheck,
} from 'lucide-react';
import { useFinance } from '../context/FinanceContext';
import { DEMO_ACCOUNTS } from '../data/demoData';
import { storageApi } from '../services/api';
import { PWAInstallButton } from '../components/PWAControls';
import { PersonalFinanceStatusBanner } from '../components/PersonalFinanceStatusBanner';
import { maskPAN } from '../utils/formatters';

export const ProfilePage: React.FC = () => {
  const {
    state,
    session,
    isLoadingPersonalFinance,
    personalFinanceError,
    profileInitialized,
    reloadPersonalFinance,
    saveProfile,
    resetDemoData,
    regenerateDemoData,
    signOutToAuth,
  } = useFinance();
  const [form, setForm] = useState(state.profile);
  const [isSaving, setIsSaving] = useState(false);
  const [saveError, setSaveError] = useState<string | null>(null);
  const [saved, setSaved] = useState(false);
  const [showFullPan, setShowFullPan] = useState(false);
  const [avatarFailed, setAvatarFailed] = useState(false);

  useEffect(() => {
    setForm(state.profile);
    setAvatarFailed(false);
  }, [state.profile]);

  const validateProfileForm = (): string | null => {
    const trimmedName = form.fullName.trim();
    if (trimmedName.length < 2 || trimmedName.length > 120) {
      return 'Full name must be between 2 and 120 characters.';
    }
    const pan = form.pan.trim().toUpperCase();
    if (pan && !/^[A-Z]{5}[0-9]{4}[A-Z]$/.test(pan)) {
      return 'PAN must be a valid 10-character Indian PAN (e.g. ZZZTS1234D).';
    }
    const phone = form.phone.trim();
    if (phone && !/^\+?[0-9][0-9\s-]{8,18}[0-9]$/.test(phone)) {
      return 'Phone number must be 10 to 20 valid characters.';
    }
    const uan = form.uan.trim();
    if (uan && !/^[0-9]{12}$/.test(uan)) {
      return 'UAN must be a 12-digit number.';
    }
    const tan = form.employerTan.trim().toUpperCase();
    if (tan && !/^[A-Z]{4}[0-9]{5}[A-Z]$/.test(tan)) {
      return 'Employer TAN must be a valid 10-character Indian TAN (e.g. ZZZT12345A).';
    }
    return null;
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaveError(null);
    setSaved(false);
    const validationError = validateProfileForm();
    if (validationError) {
      setSaveError(validationError);
      return;
    }

    setIsSaving(true);
    try {
      await saveProfile(form);
      setSaved(true);
      setTimeout(() => setSaved(false), 3000);
    } catch (err) {
      setSaveError(err instanceof Error ? err.message : 'Failed to save profile to PostgreSQL.');
    } finally {
      setIsSaving(false);
    }
  };

  const handleDownloadJsonBackup = () => {
    const blob = new Blob([JSON.stringify(state, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `TaxSphere_${state.persona}_Backup_${state.selectedFY.replace(/\s+/g, '_')}.json`;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
  };

  const preservedLegacy = !state.isDemoData ? storageApi.loadLegacyState(state.persona) : null;

  const handleDownloadLegacyBackup = () => {
    if (!preservedLegacy) return;
    const blob = new Blob([JSON.stringify(preservedLegacy, null, 2)], {
      type: 'application/json',
    });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `TaxSphere_${state.persona}_Legacy_v2_Preserved.json`;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
  };

  const roleCode = state.persona === 'corporate' ? '02' : state.persona === 'gig' ? '01B' : '01A';

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div className="flex items-start gap-4">
          <span className="font-condensed text-5xl font-bold leading-none text-white/95 select-none">
            {roleCode}
          </span>
          <div>
            <p className="text-xs font-medium text-white/75">
              Account Profile &amp; Workspace Settings
            </p>
            <h1 className="mt-1 text-2xl sm:text-3xl font-bold text-white font-display">
              Profile &amp; Settings
            </h1>
            <p className="mt-1 text-sm text-white/80">
              Manage your tax identity, organization/gig metadata, workspace mode, and local backups.
            </p>
          </div>
        </div>
        <div className="flex items-center gap-2">
          <PWAInstallButton />
        </div>
      </div>

      <PersonalFinanceStatusBanner
        isLoading={isLoadingPersonalFinance}
        loadError={personalFinanceError}
        onRetry={() => void reloadPersonalFinance()}
      />

      {/* Quick Demo Persona Switcher */}
      <section className="glass-card rounded-3xl p-5 sm:p-6">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 mb-4">
          <div>
            <h2 className="text-sm font-bold text-[#141316] font-display">
              Seeded Demo Accounts (Backend Authenticated)
            </h2>
            <p className="text-xs text-[#524C48]">
              Signed in as <span className="font-mono-num font-semibold">{session.email || state.profile.email}</span>. Switching to another account requires signing out and authenticating via Spring Boot.
            </p>
          </div>
          <button
            type="button"
            onClick={signOutToAuth}
            className="text-xs font-semibold text-[#141316] hover:underline cursor-pointer whitespace-nowrap"
          >
            Sign Out to Switch Account →
          </button>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
          {DEMO_ACCOUNTS.map((acc) => {
            const active = state.isDemoData && state.persona === acc.persona;
            return (
              <button
                key={acc.persona}
                type="button"
                onClick={signOutToAuth}
                className={`text-left rounded-2xl p-4 border transition-all cursor-pointer flex items-center justify-between gap-3 ${
                  active
                    ? 'bg-[#141316] text-white border-transparent shadow-md'
                    : 'bg-white/80 hover:bg-white border-black/10 text-[#141316]'
                }`}
              >
                <div className="min-w-0">
                  <div className="flex items-center gap-2">
                    <span className="font-condensed text-lg font-bold">{acc.indexCode}</span>
                    <span className="text-xs font-bold truncate">{acc.shortLabel}</span>
                  </div>
                  <p
                    className={`text-[11px] font-mono-num truncate mt-1 ${
                      active ? 'text-white/75' : 'text-[#6B625B]'
                    }`}
                  >
                    {acc.email}
                  </p>
                </div>
                <ArrowRight className={`w-4 h-4 shrink-0 ${active ? 'text-[#F4D3A1]' : 'text-[#141316]'}`} />
              </button>
            );
          })}
        </div>
      </section>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* Left Identity Card */}
        <div className="lg:col-span-4 space-y-5">
          <div className="glass-card-lavender rounded-3xl p-6 text-center">
            <div className="w-24 h-24 rounded-3xl mx-auto overflow-hidden border-2 border-white shadow-md bg-[#E6DDD2] flex items-center justify-center">
              {!avatarFailed && state.profile.avatarUrl ? (
                <img
                  src={state.profile.avatarUrl}
                  alt={state.profile.fullName}
                  referrerPolicy="no-referrer"
                  onError={() => setAvatarFailed(true)}
                  className="w-full h-full object-cover"
                />
              ) : (
                <span className="text-2xl font-bold text-[#141316]">
                  {state.profile.fullName
                    .split(' ')
                    .map((s) => s[0])
                    .join('')
                    .slice(0, 2)}
                </span>
              )}
            </div>
            <h2 className="mt-4 text-lg font-bold text-[#141316] font-display">
              {state.profile.fullName}
            </h2>
            <p className="text-xs text-[#524C48]">{state.profile.designation}</p>
            <p className="text-xs text-[#B46927] font-semibold mt-0.5">
              {state.profile.employerName}
            </p>

            <div className="mt-5 pt-4 border-t border-black/10 text-xs space-y-2 text-left">
              <div className="flex justify-between">
                <span className="text-[#6B625B]">PAN Number</span>
                <button
                  type="button"
                  onClick={() => setShowFullPan((v) => !v)}
                  className="font-mono-num font-semibold text-[#141316] hover:underline cursor-pointer"
                >
                  {showFullPan ? state.profile.pan : maskPAN(state.profile.pan)}
                </button>
              </div>
              {state.persona === 'corporate' && (
                <>
                  <div className="flex justify-between gap-2">
                    <span className="text-[#6B625B]">GSTIN</span>
                    <span className="font-mono-num font-semibold text-[#141316] truncate">
                      {state.corporate.gstin}
                    </span>
                  </div>
                  <div className="flex justify-between gap-2">
                    <span className="text-[#6B625B]">CIN</span>
                    <span className="font-mono-num font-semibold text-[#141316] truncate">
                      {state.corporate.cin}
                    </span>
                  </div>
                </>
              )}
              {state.persona === 'gig' && (
                <div className="flex justify-between">
                  <span className="text-[#6B625B]">Tax Scheme</span>
                  <span className="font-semibold text-[#141316]">
                    {state.gig.presumptiveScheme === '44ADA'
                      ? 'Sec 44ADA (50%)'
                      : state.gig.presumptiveScheme === '44AD'
                      ? 'Sec 44AD (6%)'
                      : 'Regular Books'}
                  </span>
                </div>
              )}
              <div className="flex justify-between">
                <span className="text-[#6B625B]">Tax Residency</span>
                <span className="font-semibold text-[#141316]">{state.profile.residencyStatus}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-[#6B625B]">Active Persona</span>
                <span className="font-semibold text-[#B46927] capitalize">{state.persona}</span>
              </div>
            </div>
          </div>

          <div className="glass-card rounded-3xl p-5 space-y-3">
            <h3 className="text-sm font-bold text-[#141316] font-display flex items-center gap-2">
              <ShieldCheck className="w-4 h-4 text-[#B46927]" />
              Data Controls &amp; Session
            </h3>
            <p className="text-xs text-[#524C48] leading-relaxed">
              {state.isDemoData
                ? `Active workspace is synthetic Demo Mode (seed #${state.demoSeed ?? 'default'}). Resetting or regenerating only affects demo storage and never deletes non-demo user records.`
                : 'Active workspace is a non-demo user account stored separately from synthetic demo datasets.'}
            </p>
            <div className="space-y-2 pt-1">
              <button
                type="button"
                onClick={handleDownloadJsonBackup}
                className="w-full flex items-center justify-center gap-2 rounded-full bg-white hover:bg-black/5 border border-black/15 py-2 text-xs font-semibold text-[#141316] cursor-pointer"
              >
                <Download className="w-3.5 h-3.5" />
                Export Full Financial Backup (JSON)
              </button>
              {preservedLegacy && (
                <button
                  type="button"
                  onClick={handleDownloadLegacyBackup}
                  className="w-full flex items-center justify-center gap-2 rounded-full bg-amber-50 hover:bg-amber-100 border border-amber-200 py-2 text-xs font-semibold text-amber-900 cursor-pointer"
                >
                  <Download className="w-3.5 h-3.5" />
                  Export Preserved Pre-Update Data (v2)
                </button>
              )}
              {state.isDemoData && (
                <>
                  <button
                    type="button"
                    onClick={() => resetDemoData()}
                    className="w-full flex items-center justify-center gap-2 rounded-full bg-white hover:bg-black/5 border border-black/15 py-2 text-xs font-semibold text-[#141316] cursor-pointer"
                  >
                    <RotateCcw className="w-3.5 h-3.5" />
                    Reset Default Seed Demo Data
                  </button>
                  <button
                    type="button"
                    onClick={() => regenerateDemoData()}
                    className="w-full flex items-center justify-center gap-2 rounded-full bg-white hover:bg-black/5 border border-black/15 py-2 text-xs font-semibold text-[#141316] cursor-pointer"
                  >
                    <RotateCcw className="w-3.5 h-3.5" />
                    Regenerate Synthetic Demo (New Seed)
                  </button>
                </>
              )}
              <button
                type="button"
                onClick={signOutToAuth}
                className="w-full flex items-center justify-center gap-2 rounded-full bg-rose-50 hover:bg-rose-100 border border-rose-200 py-2 text-xs font-semibold text-rose-800 cursor-pointer"
              >
                <LogOut className="w-3.5 h-3.5" />
                Sign Out to Login Portal
              </button>
            </div>
          </div>
        </div>

        {/* Right Editable Profile Form */}
        <form onSubmit={handleSave} className="lg:col-span-8 glass-card rounded-3xl p-6 space-y-6">
          <div className="flex items-center justify-between gap-2">
            <div>
              <h2 className="text-base font-bold text-[#141316] font-display">
                {state.persona === 'corporate'
                  ? 'Authorized Signatory & Entity Information'
                  : 'Personal & Tax Identity Information'}
              </h2>
              <p className="text-xs text-[#524C48]">
                Displayed across your Dashboard, Statements, and ITR Preparation views.
              </p>
              {!profileInitialized && !isLoadingPersonalFinance && !personalFinanceError && (
                <p className="text-[11px] text-amber-800 mt-1">
                  Profile not yet initialized in PostgreSQL — save your details on the right to persist them.
                </p>
              )}
            </div>
            {saved && (
              <span className="inline-flex items-center gap-1 text-xs font-semibold text-emerald-800">
                <Check className="w-4 h-4" />
                Saved to PostgreSQL
              </span>
            )}
          </div>

          {saveError && (
            <div
              role="alert"
              className="rounded-2xl bg-rose-50 border border-rose-200 px-4 py-3 flex items-start gap-2 text-xs text-rose-900"
            >
              <AlertCircle className="w-4 h-4 text-rose-700 shrink-0 mt-0.5" />
              <span>{saveError}</span>
            </div>
          )}

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-semibold text-[#3E3936] mb-1">Full Name</label>
              <input
                type="text"
                required
                value={form.fullName}
                onChange={(e) => setForm((p) => ({ ...p, fullName: e.target.value }))}
                className="w-full min-h-[42px] rounded-xl glass-subcard px-3.5 py-2 text-sm text-[#141316]"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-[#3E3936] mb-1">
                Account Email <span className="text-[10px] font-normal text-[#6B625B]">(Login ID · Read-only)</span>
              </label>
              <input
                type="email"
                readOnly
                value={form.email}
                className="w-full min-h-[42px] rounded-xl glass-subcard px-3.5 py-2 text-sm text-[#524C48] bg-black/5 cursor-not-allowed"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-[#3E3936] mb-1">Phone</label>
              <input
                type="text"
                value={form.phone}
                onChange={(e) => setForm((p) => ({ ...p, phone: e.target.value }))}
                className="w-full min-h-[42px] rounded-xl glass-subcard px-3.5 py-2 text-sm font-mono-num text-[#141316]"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-[#3E3936] mb-1">PAN Number</label>
              <input
                type="text"
                maxLength={10}
                value={form.pan}
                onChange={(e) => setForm((p) => ({ ...p, pan: e.target.value.toUpperCase() }))}
                className="w-full min-h-[42px] rounded-xl glass-subcard px-3.5 py-2 text-sm font-mono-num text-[#141316]"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-[#3E3936] mb-1">Date of Birth / Inc.</label>
              <input
                type="date"
                value={form.dateOfBirth}
                onChange={(e) => setForm((p) => ({ ...p, dateOfBirth: e.target.value }))}
                className="w-full min-h-[42px] rounded-xl glass-subcard px-3.5 py-2 text-sm font-mono-num text-[#141316]"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-[#3E3936] mb-1">City</label>
              <input
                type="text"
                value={form.city}
                onChange={(e) => setForm((p) => ({ ...p, city: e.target.value }))}
                className="w-full min-h-[42px] rounded-xl glass-subcard px-3.5 py-2 text-sm text-[#141316]"
              />
            </div>
          </div>

          <div className="pt-4 border-t border-black/10">
            <h3 className="text-sm font-bold text-[#141316] font-display mb-3">
              Organization &amp; Tax Preferences
            </h3>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label className="block text-xs font-semibold text-[#3E3936] mb-1">
                  {state.persona === 'corporate'
                    ? 'Company Name'
                    : state.persona === 'gig'
                    ? 'Studio / Practice Name'
                    : 'Employer Name'}
                </label>
                <input
                  type="text"
                  value={form.employerName}
                  onChange={(e) => setForm((p) => ({ ...p, employerName: e.target.value }))}
                  className="w-full min-h-[42px] rounded-xl glass-subcard px-3.5 py-2 text-sm text-[#141316]"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-[#3E3936] mb-1">
                  Role / Designation
                </label>
                <input
                  type="text"
                  value={form.designation}
                  onChange={(e) => setForm((p) => ({ ...p, designation: e.target.value }))}
                  className="w-full min-h-[42px] rounded-xl glass-subcard px-3.5 py-2 text-sm text-[#141316]"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-[#3E3936] mb-1">
                  EPFO UAN <span className="text-[10px] font-normal text-[#6B625B]">(Optional 12 digits)</span>
                </label>
                <input
                  type="text"
                  maxLength={12}
                  value={form.uan}
                  onChange={(e) => setForm((p) => ({ ...p, uan: e.target.value.replace(/\D/g, '') }))}
                  placeholder="12-digit UAN"
                  className="w-full min-h-[42px] rounded-xl glass-subcard px-3.5 py-2 text-sm font-mono-num text-[#141316]"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-[#3E3936] mb-1">TAN Number</label>
                <input
                  type="text"
                  value={form.employerTan}
                  onChange={(e) =>
                    setForm((p) => ({ ...p, employerTan: e.target.value.toUpperCase() }))
                  }
                  className="w-full min-h-[42px] rounded-xl glass-subcard px-3.5 py-2 text-sm font-mono-num text-[#141316]"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-[#3E3936] mb-1">
                  Preferred Tax Regime
                </label>
                <select
                  value={form.preferredRegime}
                  onChange={(e) =>
                    setForm((p) => ({ ...p, preferredRegime: e.target.value as 'new' | 'old' }))
                  }
                  className="w-full min-h-[42px] rounded-xl glass-subcard px-3.5 py-2 text-sm text-[#141316]"
                >
                  <option value="new">New Tax Regime (u/s 115BAC)</option>
                  <option value="old">Old Tax Regime (With Exemptions &amp; 80C/80D)</option>
                </select>
              </div>
              <div>
                <label className="block text-xs font-semibold text-[#3E3936] mb-1">
                  Residency Status
                </label>
                <select
                  value={form.residencyStatus}
                  onChange={(e) =>
                    setForm((p) => ({
                      ...p,
                      residencyStatus: e.target.value as 'Resident' | 'RNOR' | 'NRI',
                    }))
                  }
                  className="w-full min-h-[42px] rounded-xl glass-subcard px-3.5 py-2 text-sm text-[#141316]"
                >
                  <option value="Resident">Resident &amp; Ordinarily Resident</option>
                  <option value="RNOR">Resident Not Ordinarily Resident (RNOR)</option>
                  <option value="NRI">Non-Resident Indian (NRI)</option>
                </select>
              </div>
            </div>
          </div>

          <div className="pt-4 border-t border-black/10 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <label className="inline-flex items-center gap-2 text-xs font-medium text-[#3E3936] cursor-pointer">
              <input
                type="checkbox"
                checked={form.isMetroCity}
                onChange={(e) => setForm((p) => ({ ...p, isMetroCity: e.target.checked }))}
                className="rounded border-black/30 text-[#141316]"
              />
              <span>Metro city residence (Mumbai / Delhi / Kolkata / Chennai)</span>
            </label>
            <button
              type="submit"
              disabled={isSaving || isLoadingPersonalFinance}
              className="inline-flex items-center justify-center gap-2 rounded-full glass-pill-active px-6 py-2.5 text-xs font-semibold text-white cursor-pointer disabled:opacity-60 disabled:cursor-not-allowed"
            >
              {isSaving ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Save className="w-3.5 h-3.5" />}
              {isSaving ? 'Saving…' : 'Save Profile Settings'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};
