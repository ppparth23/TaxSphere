import React, { useEffect, useState } from 'react';
import {
  Bar,
  BarChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { Check, Download, Loader2, Plus, Printer, Save, Trash2 } from 'lucide-react';
import { useFinance } from '../context/FinanceContext';
import { GigIncomeStream, GigProfileData } from '../types/finance';
import { downloadCSV, formatINR, formatINRCompact } from '../utils/formatters';
import { TaxInputsAccessBanner } from '../components/TaxInputsAccessBanner';
import { TaxCalculationStatusNotice } from '../components/TaxCalculationStatusNotice';

const CHART_TOOLTIP_STYLE = {
  borderRadius: 14,
  border: '1px solid rgba(20, 19, 22, 0.12)',
  backgroundColor: 'rgba(252, 250, 247, 0.96)',
  fontSize: 12,
  color: '#141316',
};

export const SalaryPage: React.FC = () => {
  const {
    state,
    selectedTaxYear,
    isSupportedTaxYear,
    unsupportedTaxYearMessage,
    setFinancialYear,
    calculationStatus,
    calculationError,
    refreshCalculations,
    grantUserConsent,
    grantOrganizationConsent,
    isLoadingTaxInputs,
    salaryInitialized,
    gigProfileInitialized,
    corporateSummaryInitialized,
    hasPersonalAdvisoryConsent,
    hasGigProcessingConsent,
    hasCorporateConsent,
    selectedOrganization,
    canEditCorporateTaxInputs,
    salarySummary,
    taxComparison,
    gigTaxSummary,
    corporateTaxSummary,
    updateSalary,
    updateProfile,
    updateGigProfile,
    addGigStream,
    deleteGigStream,
    addGigExpense,
    deleteGigExpense,
    updateCorporateData,
    addCorporateDepartment,
    deleteCorporateDepartment,
  } = useFinance();

  const effectiveCalcStatus = !isSupportedTaxYear ? 'unsupported_year' : calculationStatus;
  const effectiveCalcError =
    (!isSupportedTaxYear ? unsupportedTaxYearMessage : calculationError) ?? null;

  const handleGrantCalcConsent = async () => {
    if (state.persona === 'corporate' && selectedOrganization) {
      await grantOrganizationConsent(
        selectedOrganization.id,
        'CORPORATE_RECONCILIATION',
        'Explicit consent granted from Salary & Income page'
      );
      return;
    }
    await grantUserConsent(
      state.persona === 'gig' ? 'GIG_TAX_PROCESSING' : 'PERSONAL_TAX_ADVISORY',
      'Explicit consent granted from Salary & Income page'
    );
  };

  const [form, setForm] = useState(state.salary);
  const [gigForm, setGigForm] = useState({
    professionTitle: state.gig.professionTitle,
    presumptiveScheme: state.gig.presumptiveScheme,
    gstRegistered: state.gig.gstRegistered,
    gstThreshold: state.gig.gstThreshold,
  });
  const [corpForm, setCorpForm] = useState({
    companyName: state.corporate.companyName,
    cin: state.corporate.cin,
    gstin: state.corporate.gstin,
    tan: state.corporate.tan,
    previousYearRevenue: state.corporate.previousYearRevenue,
    annualGrossRevenue: state.corporate.annualGrossRevenue,
    annualOperatingExpenses: state.corporate.annualOperatingExpenses,
    annualDepreciationITAct: state.corporate.annualDepreciationITAct,
    annualInterestExpense: state.corporate.annualInterestExpense,
  });
  const [savedNotice, setSavedNotice] = useState(false);
  const [isSavingPrimary, setIsSavingPrimary] = useState(false);
  const [isSavingSecondary, setIsSavingSecondary] = useState(false);
  const [isSavingTertiary, setIsSavingTertiary] = useState(false);
  const [deletingId, setDeletingId] = useState<string | null>(null);
  const [actionError, setActionError] = useState<string | null>(null);

  // Gig new stream & expense form state
  const [newStream, setNewStream] = useState<Omit<GigIncomeStream, 'id'>>({
    clientOrPlatform: '',
    streamType: 'Freelance Retainer',
    monthlyAvgPayout: 45_000,
    ytdReceived: 3_15_000,
    tdsDeductedRate: 10,
    tdsSection: '194J',
    gstApplicable: false,
  });

  const [newExpense, setNewExpense] = useState({
    category: 'Software & Cloud',
    description: '',
    annualAmount: 24_000,
    deductiblePercent: 100,
  });

  // Corporate new department form state
  const [newDept, setNewDept] = useState({
    department: '',
    headcount: 8,
    monthlyGrossPayroll: 6_40_000,
    monthlyTds192: 64_000,
    monthlyEmployerPf: 36_000,
  });

  useEffect(() => {
    setForm(state.salary);
  }, [state.salary]);

  useEffect(() => {
    setGigForm({
      professionTitle: state.gig.professionTitle,
      presumptiveScheme: state.gig.presumptiveScheme,
      gstRegistered: state.gig.gstRegistered,
      gstThreshold: state.gig.gstThreshold,
    });
  }, [state.gig]);

  useEffect(() => {
    setCorpForm({
      companyName: state.corporate.companyName,
      cin: state.corporate.cin,
      gstin: state.corporate.gstin,
      tan: state.corporate.tan,
      previousYearRevenue: state.corporate.previousYearRevenue,
      annualGrossRevenue: state.corporate.annualGrossRevenue,
      annualOperatingExpenses: state.corporate.annualOperatingExpenses,
      annualDepreciationITAct: state.corporate.annualDepreciationITAct,
      annualInterestExpense: state.corporate.annualInterestExpense,
    });
  }, [state.corporate]);

  const flashSaved = () => {
    setSavedNotice(true);
    setTimeout(() => setSavedNotice(false), 2500);
  };

  // =========================================================================
  // GIG WORKER: INCOME STREAMS & DEDUCTIBLE EXPENSES
  // =========================================================================
  if (state.persona === 'gig') {
    const handleSaveGigProfile = async (e: React.FormEvent) => {
      e.preventDefault();
      if (!gigForm.professionTitle.trim()) {
        setActionError('Profession / Practice title is required before saving Gig profile.');
        return;
      }
      setIsSavingPrimary(true);
      setActionError(null);
      try {
        await updateGigProfile(gigForm);
        flashSaved();
      } catch (err) {
        setActionError(err instanceof Error ? err.message : 'Failed to save Gig profile.');
      } finally {
        setIsSavingPrimary(false);
      }
    };

    const handleAddStream = async (e: React.FormEvent) => {
      e.preventDefault();
      if (!newStream.clientOrPlatform.trim()) return;
      setIsSavingSecondary(true);
      setActionError(null);
      try {
        await addGigStream(newStream);
        setNewStream({
          clientOrPlatform: '',
          streamType: 'Freelance Retainer',
          monthlyAvgPayout: 45_000,
          ytdReceived: 2_25_000,
          tdsDeductedRate: 10,
          tdsSection: '194J',
          gstApplicable: false,
        });
      } catch (err) {
        setActionError(err instanceof Error ? err.message : 'Failed to add gig income stream.');
      } finally {
        setIsSavingSecondary(false);
      }
    };

    const handleDeleteStream = async (id: string) => {
      setDeletingId(id);
      setActionError(null);
      try {
        await deleteGigStream(id);
      } catch (err) {
        setActionError(err instanceof Error ? err.message : 'Failed to delete gig stream.');
      } finally {
        setDeletingId(null);
      }
    };

    const handleAddExpense = async (e: React.FormEvent) => {
      e.preventDefault();
      if (!newExpense.description.trim()) return;
      setIsSavingTertiary(true);
      setActionError(null);
      try {
        await addGigExpense(newExpense);
        setNewExpense({
          category: 'Software & Cloud',
          description: '',
          annualAmount: 24_000,
          deductiblePercent: 100,
        });
      } catch (err) {
        setActionError(err instanceof Error ? err.message : 'Failed to add gig expense.');
      } finally {
        setIsSavingTertiary(false);
      }
    };

    const handleDeleteExpense = async (id: string) => {
      setDeletingId(id);
      setActionError(null);
      try {
        await deleteGigExpense(id);
      } catch (err) {
        setActionError(err instanceof Error ? err.message : 'Failed to delete gig expense.');
      } finally {
        setDeletingId(null);
      }
    };

    const handleExportGigCSV = () => {
      downloadCSV(
        `TaxSphere_Gig_Income_Expenses_${selectedTaxYear.replace(/\s+/g, '_')}.csv`,
        ['Section', 'Name / Description', 'Category / Type', 'Annualized / Amount (INR)', 'Tax Note'],
        [
          ...state.gig.streams.map((s) => [
            'Income Stream',
            s.clientOrPlatform,
            s.streamType,
            s.monthlyAvgPayout * 12,
            `TDS ${s.tdsSection} @ ${s.tdsDeductedRate}%`,
          ]),
          ...state.gig.expenses.map((ex) => [
            'Business Expense',
            ex.description,
            ex.category,
            ex.annualAmount,
            `${ex.deductiblePercent}% deductible`,
          ]),
        ]
      );
    };

    return (
      <div className="space-y-6">
        <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
          <div className="flex items-start gap-4">
            <span className="font-condensed text-5xl font-bold leading-none text-white/95 select-none">
              01B
            </span>
            <div>
              <p className="text-xs font-medium text-white/75">
                Gig Income &amp; Expenses · {selectedTaxYear}
                {state.gig.professionTitle ? ` · ${state.gig.professionTitle}` : ''}
              </p>
              <h1 className="mt-1 text-2xl sm:text-3xl font-bold text-white font-display">
                Gig Income Streams &amp; Business Expenses
              </h1>
              <p className="mt-1 text-sm text-white/80">
                Manage freelance retainers, platform payouts, 194J/194O TDS credits, and deductible business costs.
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2 no-print">
            <button
              type="button"
              onClick={handleExportGigCSV}
              className="inline-flex items-center gap-1.5 rounded-full glass-pill-light px-3.5 py-2 text-xs font-semibold cursor-pointer whitespace-nowrap"
            >
              <Download className="w-3.5 h-3.5" />
              Export CSV
            </button>
            <button
              type="button"
              onClick={() => window.print()}
              className="inline-flex items-center gap-1.5 rounded-full glass-pill-active px-3.5 py-2 text-xs font-semibold text-white cursor-pointer whitespace-nowrap"
            >
              <Printer className="w-3.5 h-3.5" />
              Print / PDF
            </button>
          </div>
        </div>

        <TaxInputsAccessBanner
          actionError={actionError}
          onDismissActionError={() => setActionError(null)}
        />

        {/* Gig Practice Profile Form */}
        <form onSubmit={handleSaveGigProfile} className="glass-card rounded-3xl p-5 sm:p-6 space-y-4">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
            <div>
              <h2 className="text-sm font-bold text-[#141316] font-display">
                Gig Practice Profile ({selectedTaxYear})
              </h2>
              <p className="text-xs text-[#524C48]">
                {gigProfileInitialized
                  ? 'Saved in PostgreSQL for this financial year.'
                  : 'Not yet initialized in PostgreSQL for this financial year.'}
              </p>
            </div>
            {savedNotice && (
              <span className="inline-flex items-center gap-1 text-xs font-semibold text-emerald-800">
                <Check className="w-4 h-4" />
                Saved to PostgreSQL
              </span>
            )}
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3 items-end">
            <div>
              <label className="block text-[11px] font-semibold text-[#3E3936] mb-1">
                Profession / Practice Title *
              </label>
              <input
                type="text"
                required
                placeholder="e.g. Full-Stack Freelance Consultant"
                value={gigForm.professionTitle}
                onChange={(e) => setGigForm((p) => ({ ...p, professionTitle: e.target.value }))}
                className="w-full rounded-xl border border-black/15 bg-white px-3 py-2 text-xs text-[#141316]"
              />
            </div>
            <div>
              <label className="block text-[11px] font-semibold text-[#3E3936] mb-1">
                Tax Scheme
              </label>
              <select
                value={gigForm.presumptiveScheme}
                onChange={(e) =>
                  setGigForm((p) => ({
                    ...p,
                    presumptiveScheme: e.target.value as GigProfileData['presumptiveScheme'],
                  }))
                }
                className="w-full rounded-xl border border-black/15 bg-white px-3 py-2 text-xs text-[#141316]"
              >
                <option value="44ADA">Section 44ADA (50% Presumptive)</option>
                <option value="44AD">Section 44AD (6% Digital)</option>
                <option value="regular">Regular Books</option>
              </select>
            </div>
            <div>
              <label className="block text-[11px] font-semibold text-[#3E3936] mb-1">
                GST Threshold (₹)
              </label>
              <input
                type="number"
                min={0}
                step={1_00_000}
                value={gigForm.gstThreshold}
                onChange={(e) =>
                  setGigForm((p) => ({ ...p, gstThreshold: Math.max(0, Number(e.target.value) || 0) }))
                }
                className="w-full rounded-xl border border-black/15 bg-white px-3 py-2 text-xs font-mono-num text-[#141316]"
              />
            </div>
            <div className="flex items-center justify-between gap-2">
              <label className="inline-flex items-center gap-1.5 text-xs text-[#3E3936] cursor-pointer">
                <input
                  type="checkbox"
                  checked={gigForm.gstRegistered}
                  onChange={(e) => setGigForm((p) => ({ ...p, gstRegistered: e.target.checked }))}
                  className="rounded border-black/30"
                />
                <span>GST Registered</span>
              </label>
              <button
                type="submit"
                disabled={isSavingPrimary || !hasGigProcessingConsent}
                className="inline-flex items-center gap-1.5 rounded-full glass-pill-active px-4 py-2 text-xs font-semibold text-white cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed whitespace-nowrap"
              >
                {isSavingPrimary ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Save className="w-3.5 h-3.5" />}
                {isSavingPrimary ? 'Saving…' : 'Save Profile'}
              </button>
            </div>
          </div>
        </form>

        {/* 4 Gig KPI Cards + GST ₹20L Threshold Monitor */}
        {gigTaxSummary ? (
          <>
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
              <div className="glass-card-lavender rounded-2xl p-5">
                <p className="text-xs text-[#524C48]">Projected Annual Receipts</p>
                <p className="mt-1.5 text-2xl font-bold font-mono-num text-[#141316]">
                  {formatINR(gigTaxSummary.annualGrossReceipts)}
                </p>
                <p className="text-[11px] text-[#6B625B] mt-1">
                  Avg {formatINR(gigTaxSummary.monthlyAvgReceipts)} / mo
                </p>
              </div>
              <div className="glass-card rounded-2xl p-5">
                <p className="text-xs text-[#524C48]">Deductible Expenses</p>
                <p className="mt-1.5 text-2xl font-bold font-mono-num text-[#141316]">
                  {formatINR(gigTaxSummary.totalDeductibleExpenses)}
                </p>
                <p className="text-[11px] text-[#6B625B] mt-1">
                  Regular Net Profit: {formatINR(gigTaxSummary.netActualProfit)}
                </p>
              </div>
              <div className="glass-card rounded-2xl p-5">
                <p className="text-xs text-[#524C48]">Section 44ADA Taxable (50%)</p>
                <p className="mt-1.5 text-2xl font-bold font-mono-num text-emerald-800">
                  {formatINR(gigTaxSummary.presumptive44ADATaxable)}
                </p>
                <p className="text-[11px] text-[#6B625B] mt-1">
                  Flat 50% statutory deduction up to ₹75L
                </p>
              </div>
              <div className="glass-card rounded-2xl p-5">
                <p className="text-xs text-[#524C48]">TDS Credits (194J / 194C / 194O)</p>
                <p className="mt-1.5 text-2xl font-bold font-mono-num text-[#B46927]">
                  {formatINR(gigTaxSummary.tds194Credit)}
                </p>
                <p className="text-[11px] text-[#6B625B] mt-1">
                  Reconciled against Form 26AS &amp; AIS
                </p>
              </div>
            </div>

            <div className="glass-card rounded-3xl p-5 sm:p-6">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 mb-2.5">
                <div>
                  <h2 className="text-sm font-bold text-[#141316] font-display">
                    GST Registration Threshold Monitor (₹20,00,000 Service Turnover)
                  </h2>
                  <p className="text-xs text-[#524C48]">
                    {gigTaxSummary.gstThresholdCrossed
                      ? 'Projected annual turnover crosses ₹20L — mandatory GST registration & LUT for exports recommended.'
                      : `You have ${formatINR(
                          Math.max(0, state.gig.gstThreshold - gigTaxSummary.annualGrossReceipts)
                        )} headroom remaining before mandatory GST registration.`}
                  </p>
                </div>
                <span className="font-mono-num text-base font-bold text-[#141316]">
                  {gigTaxSummary.gstUtilizationPct.toFixed(1)}%
                </span>
              </div>
              <div className="w-full h-2.5 rounded-full bg-black/10 overflow-hidden">
                <div
                  className={`h-full rounded-full transition-all ${
                    gigTaxSummary.gstThresholdCrossed ? 'bg-amber-700' : 'bg-[#141316]'
                  }`}
                  style={{ width: `${Math.min(100, gigTaxSummary.gstUtilizationPct)}%` }}
                />
              </div>
            </div>
          </>
        ) : (
          <TaxCalculationStatusNotice
            status={effectiveCalcStatus}
            selectedTaxYear={selectedTaxYear}
            persona="gig"
            error={effectiveCalcError}
            title="Gig Tax & GST Threshold Summary Unavailable"
            onGrantConsent={handleGrantCalcConsent}
            onSelectYear={(fy) => void setFinancialYear(fy)}
            onRetry={refreshCalculations}
          />
        )}

        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
          {/* Left: Income Streams CRUD */}
          <div className="lg:col-span-7 space-y-5">
            <div className="glass-card rounded-3xl p-6">
              <h2 className="text-base font-bold text-[#141316] font-display mb-4">
                Client Retainers &amp; Platform Payout Streams
              </h2>

              <div className="divide-y divide-black/8">
                {state.gig.streams.length === 0 ? (
                  <p className="py-6 text-center text-xs text-[#6B625B]">
                    {hasGigProcessingConsent
                      ? `No income streams saved for ${selectedTaxYear} yet.`
                      : 'Grant GIG_TAX_PROCESSING consent above to load or add income streams.'}
                  </p>
                ) : (
                state.gig.streams.map((s) => (
                  <div key={s.id} className="py-3 flex items-center justify-between gap-3 text-xs sm:text-sm">
                    <div className="min-w-0">
                      <p className="font-semibold text-[#141316] truncate">{s.clientOrPlatform}</p>
                      <p className="text-[11px] text-[#6B625B] mt-0.5">
                        {s.streamType} · TDS {s.tdsSection} ({s.tdsDeductedRate}%) ·{' '}
                        {s.gstApplicable ? 'GST Invoice' : 'Non-GST / Export'}
                      </p>
                    </div>
                    <div className="flex items-center gap-3 shrink-0">
                      <div className="text-right font-mono-num">
                        <p className="font-bold text-[#141316]">{formatINR(s.monthlyAvgPayout)}/mo</p>
                        <p className="text-[11px] text-[#6B625B]">
                          {formatINRCompact(s.monthlyAvgPayout * 12)}/yr
                        </p>
                      </div>
                      <button
                        type="button"
                        disabled={deletingId === s.id}
                        onClick={() => void handleDeleteStream(s.id)}
                        aria-label={`Remove ${s.clientOrPlatform}`}
                        className="p-1.5 rounded-lg text-[#6B625B] hover:text-rose-700 hover:bg-rose-50 cursor-pointer disabled:opacity-50"
                      >
                        {deletingId === s.id ? (
                          <Loader2 className="w-4 h-4 animate-spin" />
                        ) : (
                          <Trash2 className="w-4 h-4" />
                        )}
                      </button>
                    </div>
                  </div>
                ))
                )}
              </div>

              <form onSubmit={handleAddStream} className="mt-5 pt-5 border-t border-black/10 space-y-3">
                <p className="text-xs font-bold text-[#141316]">Add New Gig / Retainer Stream</p>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <input
                    type="text"
                    required
                    placeholder="Client or Platform name"
                    value={newStream.clientOrPlatform}
                    onChange={(e) =>
                      setNewStream((prev) => ({ ...prev, clientOrPlatform: e.target.value }))
                    }
                    className="rounded-xl border border-black/15 bg-white px-3 py-2 text-xs text-[#141316]"
                  />
                  <select
                    value={newStream.streamType}
                    onChange={(e) =>
                      setNewStream((prev) => ({
                        ...prev,
                        streamType: e.target.value as GigIncomeStream['streamType'],
                      }))
                    }
                    className="rounded-xl border border-black/15 bg-white px-3 py-2 text-xs text-[#141316]"
                  >
                    <option value="Freelance Retainer">Freelance Retainer</option>
                    <option value="Gig Platform">Gig Platform</option>
                    <option value="Consulting Project">Consulting Project</option>
                    <option value="Creator / Royalty">Creator / Royalty</option>
                  </select>
                  <input
                    type="number"
                    min={0}
                    step={500}
                    placeholder="Monthly avg payout (₹)"
                    value={newStream.monthlyAvgPayout}
                    onChange={(e) =>
                      setNewStream((prev) => ({
                        ...prev,
                        monthlyAvgPayout: Math.max(0, Number(e.target.value) || 0),
                      }))
                    }
                    className="rounded-xl border border-black/15 bg-white px-3 py-2 text-xs font-mono-num text-[#141316]"
                  />
                  <div className="grid grid-cols-2 gap-2">
                    <select
                      value={newStream.tdsSection}
                      onChange={(e) => {
                        const sec = e.target.value as GigIncomeStream['tdsSection'];
                        const defaultRate =
                          sec === '194J' ? 10 : sec === '194C' ? 2 : sec === '194O' ? 1 : 0;
                        setNewStream((prev) => ({
                          ...prev,
                          tdsSection: sec,
                          tdsDeductedRate: defaultRate,
                        }));
                      }}
                      className="rounded-xl border border-black/15 bg-white px-2.5 py-2 text-xs text-[#141316]"
                    >
                      <option value="194J">194J (10%)</option>
                      <option value="194C">194C (2%)</option>
                      <option value="194O">194O (1%)</option>
                      <option value="None / Export">None / Export</option>
                    </select>
                    <input
                      type="number"
                      min={0}
                      max={30}
                      value={newStream.tdsDeductedRate}
                      onChange={(e) =>
                        setNewStream((prev) => ({
                          ...prev,
                          tdsDeductedRate: Math.max(0, Math.min(30, Number(e.target.value) || 0)),
                        }))
                      }
                      className="rounded-xl border border-black/15 bg-white px-2.5 py-2 text-xs font-mono-num text-[#141316]"
                    />
                  </div>
                </div>
                <button
                  type="submit"
                  disabled={isSavingSecondary || !hasGigProcessingConsent}
                  className="inline-flex items-center gap-1.5 rounded-full glass-pill-active px-4 py-2 text-xs font-semibold text-white cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed"
                >
                  {isSavingSecondary ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Plus className="w-3.5 h-3.5" />}
                  {isSavingSecondary ? 'Adding…' : 'Add Income Stream'}
                </button>
              </form>
            </div>
          </div>

          {/* Right: Deductible Business Expenses CRUD */}
          <div className="lg:col-span-5 glass-card rounded-3xl p-6">
            <h2 className="text-base font-bold text-[#141316] font-display mb-4">
              Deductible Business Expenses
            </h2>
            <div className="divide-y divide-black/8">
              {state.gig.expenses.length === 0 ? (
                <p className="py-6 text-center text-xs text-[#6B625B]">
                  {hasGigProcessingConsent
                    ? `No business expenses saved for ${selectedTaxYear} yet.`
                    : 'Grant GIG_TAX_PROCESSING consent above to manage business expenses.'}
                </p>
              ) : (
              state.gig.expenses.map((ex) => (
                <div key={ex.id} className="py-3 flex items-center justify-between gap-2 text-xs">
                  <div className="min-w-0">
                    <p className="font-semibold text-[#141316] truncate">{ex.description}</p>
                    <p className="text-[11px] text-[#6B625B]">
                      {ex.category} · {ex.deductiblePercent}% deductible
                    </p>
                  </div>
                  <div className="flex items-center gap-2 shrink-0">
                    <span className="font-mono-num font-bold text-[#141316]">
                      {formatINR(ex.annualAmount)}
                    </span>
                    <button
                      type="button"
                      disabled={deletingId === ex.id}
                      onClick={() => void handleDeleteExpense(ex.id)}
                      aria-label={`Remove ${ex.description}`}
                      className="p-1 rounded-lg text-[#6B625B] hover:text-rose-700 hover:bg-rose-50 cursor-pointer disabled:opacity-50"
                    >
                      {deletingId === ex.id ? (
                        <Loader2 className="w-3.5 h-3.5 animate-spin" />
                      ) : (
                        <Trash2 className="w-3.5 h-3.5" />
                      )}
                    </button>
                  </div>
                </div>
              ))
              )}
            </div>

            <form onSubmit={handleAddExpense} className="mt-5 pt-4 border-t border-black/10 space-y-2.5">
              <p className="text-xs font-bold text-[#141316]">Add Business Expense</p>
              <input
                type="text"
                required
                placeholder="Description (e.g. Figma + AWS + Laptop)"
                value={newExpense.description}
                onChange={(e) => setNewExpense((p) => ({ ...p, description: e.target.value }))}
                className="w-full rounded-xl border border-black/15 bg-white px-3 py-2 text-xs text-[#141316]"
              />
              <div className="grid grid-cols-3 gap-2">
                <input
                  type="text"
                  placeholder="Category"
                  value={newExpense.category}
                  onChange={(e) => setNewExpense((p) => ({ ...p, category: e.target.value }))}
                  className="rounded-xl border border-black/15 bg-white px-2.5 py-2 text-xs text-[#141316]"
                />
                <input
                  type="number"
                  min={0}
                  step={500}
                  placeholder="Annual ₹"
                  value={newExpense.annualAmount}
                  onChange={(e) =>
                    setNewExpense((p) => ({ ...p, annualAmount: Math.max(0, Number(e.target.value) || 0) }))
                  }
                  className="rounded-xl border border-black/15 bg-white px-2.5 py-2 text-xs font-mono-num text-[#141316]"
                />
                <input
                  type="number"
                  min={10}
                  max={100}
                  placeholder="Ded %"
                  value={newExpense.deductiblePercent}
                  onChange={(e) =>
                    setNewExpense((p) => ({
                      ...p,
                      deductiblePercent: Math.max(10, Math.min(100, Number(e.target.value) || 100)),
                    }))
                  }
                  className="rounded-xl border border-black/15 bg-white px-2.5 py-2 text-xs font-mono-num text-[#141316]"
                />
              </div>
              <button
                type="submit"
                disabled={isSavingTertiary || !hasGigProcessingConsent}
                className="inline-flex items-center gap-1.5 rounded-full glass-pill-active px-4 py-2 text-xs font-semibold text-white cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed"
              >
                {isSavingTertiary ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Plus className="w-3.5 h-3.5" />}
                {isSavingTertiary ? 'Adding…' : 'Add Expense'}
              </button>
            </form>
          </div>
        </div>
      </div>
    );
  }

  // =========================================================================
  // CORPORATE: P&L REVENUE & DEPARTMENT PAYROLL (TDS u/s 192)
  // =========================================================================
  if (state.persona === 'corporate') {
    const corpEditable = Boolean(selectedOrganization) && hasCorporateConsent && canEditCorporateTaxInputs;

    const handleSaveCorpPnl = async (e: React.FormEvent) => {
      e.preventDefault();
      if (!corpForm.companyName.trim()) {
        setActionError('Company name is required before saving corporate tax summary.');
        return;
      }
      setIsSavingPrimary(true);
      setActionError(null);
      try {
        await updateCorporateData(corpForm);
        flashSaved();
      } catch (err) {
        setActionError(
          err instanceof Error ? err.message : 'Failed to save corporate tax summary.'
        );
      } finally {
        setIsSavingPrimary(false);
      }
    };

    const handleAddDepartment = async (e: React.FormEvent) => {
      e.preventDefault();
      if (!newDept.department.trim()) return;
      setIsSavingSecondary(true);
      setActionError(null);
      try {
        await addCorporateDepartment(newDept);
        setNewDept({
          department: '',
          headcount: 8,
          monthlyGrossPayroll: 6_40_000,
          monthlyTds192: 64_000,
          monthlyEmployerPf: 36_000,
        });
      } catch (err) {
        setActionError(
          err instanceof Error ? err.message : 'Failed to add corporate payroll department.'
        );
      } finally {
        setIsSavingSecondary(false);
      }
    };

    const handleDeleteDepartment = async (id: string) => {
      setDeletingId(id);
      setActionError(null);
      try {
        await deleteCorporateDepartment(id);
      } catch (err) {
        setActionError(
          err instanceof Error ? err.message : 'Failed to delete corporate department.'
        );
      } finally {
        setDeletingId(null);
      }
    };

    const handleExportCorpCSV = () => {
      downloadCSV(
        `TaxSphere_Corporate_Payroll_${selectedTaxYear.replace(/\s+/g, '_')}.csv`,
        ['Department', 'Headcount', 'Monthly Gross Payroll (INR)', 'Monthly TDS 192 (INR)', 'Monthly Employer PF (INR)'],
        state.corporate.departments.map((d) => [
          d.department,
          d.headcount,
          d.monthlyGrossPayroll,
          d.monthlyTds192,
          d.monthlyEmployerPf,
        ])
      );
    };

    return (
      <div className="space-y-6">
        <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
          <div className="flex items-start gap-4">
            <span className="font-condensed text-5xl font-bold leading-none text-white/95 select-none">
              02
            </span>
            <div>
              <p className="text-xs font-medium text-white/75">
                Corporate Payroll &amp; P&amp;L · {selectedTaxYear}
                {state.corporate.companyName ? ` · ${state.corporate.companyName}` : ''}
              </p>
              <h1 className="mt-1 text-2xl sm:text-3xl font-bold text-white font-display">
                Payroll, TDS u/s 192 &amp; Operating P&amp;L
              </h1>
              <p className="mt-1 text-sm text-white/80">
                Manage corporate revenue, operating costs, IT Act depreciation, and department-wise payroll deductions.
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2 no-print">
            <button
              type="button"
              onClick={handleExportCorpCSV}
              className="inline-flex items-center gap-1.5 rounded-full glass-pill-light px-3.5 py-2 text-xs font-semibold cursor-pointer whitespace-nowrap"
            >
              <Download className="w-3.5 h-3.5" />
              Export Payroll CSV
            </button>
            <button
              type="button"
              onClick={() => window.print()}
              className="inline-flex items-center gap-1.5 rounded-full glass-pill-active px-3.5 py-2 text-xs font-semibold text-white cursor-pointer whitespace-nowrap"
            >
              <Printer className="w-3.5 h-3.5" />
              Print / PDF
            </button>
          </div>
        </div>

        <TaxInputsAccessBanner
          actionError={actionError}
          onDismissActionError={() => setActionError(null)}
        />

        {corporateTaxSummary ? (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
            <div className="glass-card-lavender rounded-2xl p-5">
              <p className="text-xs text-[#524C48]">Annual Gross Revenue</p>
              <p className="mt-1.5 text-2xl font-bold font-mono-num text-[#141316]">
                {formatINRCompact(corporateTaxSummary.annualRevenue)}
              </p>
              <p className="text-[11px] text-[#6B625B] mt-1">
                Avg {formatINRCompact(corporateTaxSummary.monthlyAvgRevenue)} / mo
              </p>
            </div>
            <div className="glass-card rounded-2xl p-5">
              <p className="text-xs text-[#524C48]">Operating EBITDA</p>
              <p className="mt-1.5 text-2xl font-bold font-mono-num text-emerald-800">
                {formatINRCompact(corporateTaxSummary.ebitda)}
              </p>
              <p className="text-[11px] text-[#6B625B] mt-1">
                Margin: {corporateTaxSummary.ebitdaMarginPct.toFixed(1)}%
              </p>
            </div>
            <div className="glass-card rounded-2xl p-5">
              <p className="text-xs text-[#524C48]">Monthly Gross Payroll</p>
              <p className="mt-1.5 text-2xl font-bold font-mono-num text-[#141316]">
                {formatINRCompact(corporateTaxSummary.monthlyTotalPayroll)}
              </p>
              <p className="text-[11px] text-[#6B625B] mt-1">
                {corporateTaxSummary.totalHeadcount} employees across {state.corporate.departments.length} depts
              </p>
            </div>
            <div className="glass-card rounded-2xl p-5">
              <p className="text-xs text-[#524C48]">Monthly TDS u/s 192</p>
              <p className="mt-1.5 text-2xl font-bold font-mono-num text-[#B46927]">
                {formatINR(corporateTaxSummary.monthlyTds192)}
              </p>
              <p className="text-[11px] text-[#6B625B] mt-1">
                Challan 281 due 7th of every month
              </p>
            </div>
          </div>
        ) : (
          <TaxCalculationStatusNotice
            status={effectiveCalcStatus}
            selectedTaxYear={selectedTaxYear}
            persona="corporate"
            error={effectiveCalcError}
            title="Corporate P&L & Payroll TDS Summary Unavailable"
            canEditOrgConsent={canEditCorporateTaxInputs}
            onGrantConsent={handleGrantCalcConsent}
            onSelectYear={(fy) => void setFinancialYear(fy)}
            onRetry={refreshCalculations}
          />
        )}

        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
          {/* Left: Corporate P&L Editor */}
          <form onSubmit={handleSaveCorpPnl} className="lg:col-span-5 glass-card rounded-3xl p-6 space-y-4">
            <div className="flex items-center justify-between">
              <div>
                <h2 className="text-base font-bold text-[#141316] font-display">
                  Corporate Revenue &amp; P&amp;L Inputs
                </h2>
                <p className="text-xs text-[#524C48]">
                  {corporateSummaryInitialized
                    ? `Saved in PostgreSQL for ${selectedTaxYear}.`
                    : `No summary saved for ${selectedTaxYear} yet.`}
                </p>
              </div>
              {savedNotice && (
                <span className="inline-flex items-center gap-1 text-xs font-semibold text-emerald-800">
                  <Check className="w-4 h-4" />
                  Saved
                </span>
              )}
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div className="sm:col-span-2">
                <label className="block text-xs font-semibold text-[#3E3936] mb-1">
                  Company Name *
                </label>
                <input
                  type="text"
                  required
                  value={corpForm.companyName}
                  onChange={(e) => setCorpForm((prev) => ({ ...prev, companyName: e.target.value }))}
                  className="w-full rounded-xl border border-black/15 bg-white px-3.5 py-2 text-xs text-[#141316]"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-[#3E3936] mb-1">
                  GSTIN (Optional)
                </label>
                <input
                  type="text"
                  maxLength={15}
                  value={corpForm.gstin}
                  onChange={(e) =>
                    setCorpForm((prev) => ({ ...prev, gstin: e.target.value.toUpperCase() }))
                  }
                  className="w-full rounded-xl border border-black/15 bg-white px-3 py-2 text-xs font-mono-num text-[#141316]"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-[#3E3936] mb-1">
                  TAN (Optional)
                </label>
                <input
                  type="text"
                  maxLength={10}
                  value={corpForm.tan}
                  onChange={(e) =>
                    setCorpForm((prev) => ({ ...prev, tan: e.target.value.toUpperCase() }))
                  }
                  className="w-full rounded-xl border border-black/15 bg-white px-3 py-2 text-xs font-mono-num text-[#141316]"
                />
              </div>
            </div>

            {[
              { key: 'annualGrossRevenue', label: 'Annual Gross Revenue / Turnover (₹)' },
              { key: 'annualOperatingExpenses', label: 'Annual Operating Expenses excl. Payroll (₹)' },
              { key: 'annualDepreciationITAct', label: 'Depreciation as per Income Tax Act (₹)' },
              { key: 'annualInterestExpense', label: 'Annual Finance / Interest Cost (₹)' },
            ].map((field) => (
              <div key={field.key}>
                <label className="block text-xs font-semibold text-[#3E3936] mb-1">
                  {field.label}
                </label>
                <input
                  type="number"
                  min={0}
                  step={50_000}
                  value={corpForm[field.key as keyof typeof corpForm]}
                  onChange={(e) =>
                    setCorpForm((prev) => ({
                      ...prev,
                      [field.key]: Math.max(0, Number(e.target.value) || 0),
                    }))
                  }
                  className="w-full rounded-xl border border-black/15 bg-white px-3.5 py-2 text-sm font-mono-num text-[#141316]"
                />
              </div>
            ))}

            <button
              type="submit"
              disabled={isSavingPrimary || !corpEditable}
              className="w-full inline-flex items-center justify-center gap-2 rounded-full glass-pill-active px-5 py-2.5 text-xs font-semibold text-white cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed"
            >
              {isSavingPrimary ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Save className="w-3.5 h-3.5" />}
              {isSavingPrimary ? 'Saving…' : 'Save P&L & Recalculate Tax'}
            </button>
          </form>

          {/* Right: Department Payroll Table & Add Form */}
          <div className="lg:col-span-7 glass-card rounded-3xl p-6">
            <h2 className="text-base font-bold text-[#141316] font-display mb-4">
              Department Payroll &amp; TDS 192 Register
            </h2>
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse text-xs">
                <thead>
                  <tr className="border-b border-black/10 text-[#6B625B] font-semibold">
                    <th className="py-2 pr-3">Department</th>
                    <th className="py-2 px-2 text-right">Headcount</th>
                    <th className="py-2 px-2 text-right">Monthly Payroll</th>
                    <th className="py-2 px-2 text-right">TDS 192</th>
                    <th className="py-2 pl-2 text-right">Action</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-black/8">
                  {state.corporate.departments.length === 0 ? (
                    <tr>
                      <td colSpan={5} className="py-6 text-center text-xs text-[#6B625B]">
                        {hasCorporateConsent
                          ? `No payroll departments saved for ${selectedTaxYear} yet.`
                          : 'Organization setup & CORPORATE_RECONCILIATION consent required to load departments.'}
                      </td>
                    </tr>
                  ) : (
                  state.corporate.departments.map((d) => (
                    <tr key={d.id}>
                      <td className="py-3 pr-3 font-semibold text-[#141316]">{d.department}</td>
                      <td className="py-3 px-2 text-right font-mono-num text-[#3E3936]">{d.headcount}</td>
                      <td className="py-3 px-2 text-right font-mono-num font-semibold text-[#141316]">
                        {formatINR(d.monthlyGrossPayroll)}
                      </td>
                      <td className="py-3 px-2 text-right font-mono-num text-[#B46927]">
                        {formatINR(d.monthlyTds192)}
                      </td>
                      <td className="py-3 pl-2 text-right">
                        <button
                          type="button"
                          disabled={deletingId === d.id || !corpEditable}
                          onClick={() => void handleDeleteDepartment(d.id)}
                          aria-label={`Remove ${d.department}`}
                          className="p-1 rounded-lg text-[#6B625B] hover:text-rose-700 hover:bg-rose-50 cursor-pointer disabled:opacity-50"
                        >
                          {deletingId === d.id ? (
                            <Loader2 className="w-3.5 h-3.5 animate-spin" />
                          ) : (
                            <Trash2 className="w-3.5 h-3.5" />
                          )}
                        </button>
                      </td>
                    </tr>
                  ))
                  )}
                </tbody>
              </table>
            </div>

            <form onSubmit={handleAddDepartment} className="mt-5 pt-4 border-t border-black/10 space-y-3">
              <p className="text-xs font-bold text-[#141316]">Add Department Cost Center</p>
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
                <input
                  type="text"
                  required
                  placeholder="Department name"
                  value={newDept.department}
                  onChange={(e) => setNewDept((p) => ({ ...p, department: e.target.value }))}
                  className="col-span-2 sm:col-span-1 rounded-xl border border-black/15 bg-white px-3 py-2 text-xs text-[#141316]"
                />
                <input
                  type="number"
                  min={1}
                  placeholder="Headcount"
                  value={newDept.headcount}
                  onChange={(e) =>
                    setNewDept((p) => ({ ...p, headcount: Math.max(1, Number(e.target.value) || 1) }))
                  }
                  className="rounded-xl border border-black/15 bg-white px-3 py-2 text-xs font-mono-num text-[#141316]"
                />
                <input
                  type="number"
                  min={0}
                  step={10_000}
                  placeholder="Monthly Payroll ₹"
                  value={newDept.monthlyGrossPayroll}
                  onChange={(e) =>
                    setNewDept((p) => ({
                      ...p,
                      monthlyGrossPayroll: Math.max(0, Number(e.target.value) || 0),
                    }))
                  }
                  className="rounded-xl border border-black/15 bg-white px-3 py-2 text-xs font-mono-num text-[#141316]"
                />
                <input
                  type="number"
                  min={0}
                  step={5_000}
                  placeholder="Monthly TDS 192 ₹"
                  value={newDept.monthlyTds192}
                  onChange={(e) =>
                    setNewDept((p) => ({
                      ...p,
                      monthlyTds192: Math.max(0, Number(e.target.value) || 0),
                    }))
                  }
                  className="rounded-xl border border-black/15 bg-white px-3 py-2 text-xs font-mono-num text-[#141316]"
                />
              </div>
              <button
                type="submit"
                disabled={isSavingSecondary || !corpEditable}
                className="inline-flex items-center gap-1.5 rounded-full glass-pill-active px-4 py-2 text-xs font-semibold text-white cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed"
              >
                {isSavingSecondary ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Plus className="w-3.5 h-3.5" />}
                {isSavingSecondary ? 'Adding…' : 'Add Department'}
              </button>
            </form>
          </div>
        </div>
      </div>
    );
  }

  // =========================================================================
  // INDIVIDUAL: SALARIED STRUCTURE & HRA
  // =========================================================================
  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setIsSavingPrimary(true);
    setActionError(null);
    try {
      await updateSalary(form);
      flashSaved();
    } catch (err) {
      setActionError(err instanceof Error ? err.message : 'Failed to save salary structure.');
    } finally {
      setIsSavingPrimary(false);
    }
  };

  const handleExportPayslipCSV = () => {
    if (!salarySummary) return;
    downloadCSV(
      `TaxSphere_Salary_Breakdown_${selectedTaxYear.replace(/\s+/g, '_')}.csv`,
      ['Component', 'Type', 'Monthly (INR)', 'Annual (INR)'],
      [
        ['Basic Salary', 'Earning', state.salary.basicMonthly, state.salary.basicMonthly * 12],
        ['HRA', 'Earning', state.salary.hraMonthly, state.salary.hraMonthly * 12],
        [
          'Special Allowance',
          'Earning',
          state.salary.specialAllowanceMonthly,
          state.salary.specialAllowanceMonthly * 12,
        ],
        ['LTA', 'Earning', state.salary.ltaMonthly, state.salary.ltaMonthly * 12],
        ['Annual Bonus', 'Variable', Math.round(state.salary.annualBonus / 12), state.salary.annualBonus],
        ['Employer PF', 'CTC Retiral', state.salary.employerPfMonthly, state.salary.employerPfMonthly * 12],
        ['Employee PF', 'Deduction', -state.salary.employeePfMonthly, -state.salary.employeePfMonthly * 12],
        [
          'Professional Tax',
          'Deduction',
          -state.salary.professionalTaxMonthly,
          -state.salary.professionalTaxMonthly * 12,
        ],
        ['Monthly TDS', 'Deduction', -state.salary.monthlyTds, -state.salary.monthlyTds * 12],
        ['Net Monthly Take-Home', 'Net', salarySummary.monthlyTakeHome, salarySummary.monthlyTakeHome * 12],
      ]
    );
  };

  const waterfallData = [
    { name: 'Basic', amount: state.salary.basicMonthly * 12 },
    { name: 'HRA', amount: state.salary.hraMonthly * 12 },
    { name: 'Special Allow.', amount: state.salary.specialAllowanceMonthly * 12 },
    { name: 'LTA', amount: state.salary.ltaMonthly * 12 },
    { name: 'Bonus', amount: state.salary.annualBonus },
    { name: 'Other Inc.', amount: state.salary.otherAnnualIncome },
  ];

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div className="flex items-start gap-4">
          <span className="font-condensed text-5xl font-bold leading-none text-white/95 select-none">
            01A
          </span>
          <div>
            <p className="text-xs font-medium text-white/75">
              Salary &amp; Income · {selectedTaxYear}
              {state.profile.employerName ? ` · ${state.profile.employerName}` : ''}
            </p>
            <h1 className="mt-1 text-2xl sm:text-3xl font-bold text-white font-display">
              Salary &amp; Income Structure
            </h1>
            <p className="mt-1 text-sm text-white/80">
              Configure your monthly payslip components, bonuses, other income, and HRA rent inputs.
            </p>
          </div>
        </div>

        <div className="flex items-center gap-2 no-print">
          <button
            type="button"
            disabled={!salarySummary}
            onClick={handleExportPayslipCSV}
            className="inline-flex items-center gap-1.5 rounded-full glass-pill-light px-3.5 py-2 text-xs font-semibold cursor-pointer whitespace-nowrap disabled:opacity-50 disabled:cursor-not-allowed"
          >
            <Download className="w-3.5 h-3.5" />
            Export CSV
          </button>
          <button
            type="button"
            onClick={() => window.print()}
            className="inline-flex items-center gap-1.5 rounded-full glass-pill-active px-3.5 py-2 text-xs font-semibold text-white cursor-pointer whitespace-nowrap"
          >
            <Printer className="w-3.5 h-3.5" />
            Print / PDF
          </button>
        </div>
      </div>

      <TaxInputsAccessBanner
        actionError={actionError}
        onDismissActionError={() => setActionError(null)}
      />

      {effectiveCalcStatus !== 'ready' && (
        <TaxCalculationStatusNotice
          status={effectiveCalcStatus}
          selectedTaxYear={selectedTaxYear}
          persona="individual"
          error={effectiveCalcError}
          title="Backend Salary & Tax Summary"
          onGrantConsent={handleGrantCalcConsent}
          onSelectYear={(fy) => void setFinancialYear(fy)}
          onRetry={refreshCalculations}
        />
      )}

      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="glass-card-lavender rounded-2xl p-5">
          <p className="text-xs text-[#524C48]">Annual CTC</p>
          {salarySummary ? (
            <>
              <p className="mt-1.5 text-2xl font-bold font-mono-num text-[#141316]">
                {formatINR(salarySummary.annualCtc)}
              </p>
              <p className="text-[11px] text-[#6B625B] mt-1">
                Includes Employer PF ({formatINR(salarySummary.annualEmployerPf)}/yr)
              </p>
            </>
          ) : (
            <>
              <p className="mt-1.5 text-xl font-bold text-amber-800">
                {effectiveCalcStatus === 'loading' ? 'Computing…' : 'Unavailable'}
              </p>
              <p className="text-[11px] text-[#6B625B] mt-1">
                Requires saved salary &amp; deductions
              </p>
            </>
          )}
        </div>
        <div className="glass-card rounded-2xl p-5">
          <p className="text-xs text-[#524C48]">Gross Monthly Salary</p>
          {salarySummary ? (
            <>
              <p className="mt-1.5 text-2xl font-bold font-mono-num text-[#141316]">
                {formatINR(salarySummary.grossMonthlySalary)}
              </p>
              <p className="text-[11px] text-[#6B625B] mt-1">
                Fixed Annual: {formatINR(salarySummary.annualFixedSalary)}
              </p>
            </>
          ) : (
            <>
              <p className="mt-1.5 text-xl font-bold text-amber-800">
                {effectiveCalcStatus === 'loading' ? 'Computing…' : 'Unavailable'}
              </p>
              <p className="text-[11px] text-[#6B625B] mt-1">
                Computed by backend rules engine
              </p>
            </>
          )}
        </div>
        <div className="glass-card rounded-2xl p-5">
          <p className="text-xs text-[#524C48]">Monthly Take-Home</p>
          {salarySummary ? (
            <>
              <p className="mt-1.5 text-2xl font-bold font-mono-num text-emerald-800">
                {formatINR(salarySummary.monthlyTakeHome)}
              </p>
              <p className="text-[11px] text-[#6B625B] mt-1">
                After PF, Prof. Tax &amp; TDS ({formatINR(salarySummary.monthlyDeductions)}/mo)
              </p>
            </>
          ) : (
            <>
              <p className="mt-1.5 text-xl font-bold text-amber-800">
                {effectiveCalcStatus === 'loading' ? 'Computing…' : 'Unavailable'}
              </p>
              <p className="text-[11px] text-[#6B625B] mt-1">
                Save deductions to unlock net calculation
              </p>
            </>
          )}
        </div>
        <div className="glass-card rounded-2xl p-5">
          <p className="text-xs text-[#524C48]">Eligible HRA Exemption u/s 10(13A)</p>
          {taxComparison ? (
            <>
              <p className="mt-1.5 text-2xl font-bold font-mono-num text-[#B46927]">
                {formatINR(taxComparison.hraExemption)}
              </p>
              <p className="text-[11px] text-[#6B625B] mt-1">
                {state.profile.isMetroCity ? 'Metro City (50% Basic cap)' : 'Non-Metro (40% Basic cap)'}
              </p>
            </>
          ) : (
            <>
              <p className="mt-1.5 text-xl font-bold text-amber-800">
                {effectiveCalcStatus === 'loading' ? 'Computing…' : 'Unavailable'}
              </p>
              <p className="text-[11px] text-amber-900 mt-1">
                {effectiveCalcStatus === 'unsupported_year'
                  ? `Unsupported financial year (${selectedTaxYear})`
                  : `Calculation unavailable (${selectedTaxYear})`}
              </p>
            </>
          )}
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        <form onSubmit={handleSave} className="lg:col-span-7 glass-card rounded-3xl p-6 space-y-5">
          <div className="flex items-center justify-between gap-2">
            <div>
              <h2 className="text-base font-bold text-[#141316] font-display">
                Edit Salary &amp; Income Components
              </h2>
              <p className="text-xs text-[#524C48]">
                {salaryInitialized
                  ? `Saved in PostgreSQL for ${selectedTaxYear}. Updates sync with the Dashboard and Tax Regime Engine.`
                  : `No salary structure saved in PostgreSQL for ${selectedTaxYear} yet — enter components and click Save.`}
              </p>
            </div>
            {savedNotice && (
              <span className="inline-flex items-center gap-1 text-xs font-semibold text-emerald-800">
                <Check className="w-4 h-4" />
                Saved
              </span>
            )}
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            {[
              { key: 'basicMonthly', label: 'Basic Salary (Monthly ₹)' },
              { key: 'hraMonthly', label: 'HRA (Monthly ₹)' },
              { key: 'specialAllowanceMonthly', label: 'Special Allowance (Monthly ₹)' },
              { key: 'ltaMonthly', label: 'LTA (Monthly ₹)' },
              { key: 'annualBonus', label: 'Annual Bonus & Incentives (₹)' },
              { key: 'otherAnnualIncome', label: 'Other Income — Interest / Dividends (₹)' },
              { key: 'employeePfMonthly', label: 'Employee PF (Monthly ₹)' },
              { key: 'employerPfMonthly', label: 'Employer PF (Monthly ₹)' },
              { key: 'professionalTaxMonthly', label: 'Professional Tax (Monthly ₹)' },
              { key: 'monthlyTds', label: 'Monthly TDS Deducted (₹)' },
              { key: 'monthlyRentPaid', label: 'Monthly Rent Paid (₹)' },
              { key: 'ltaClaimedAnnual', label: 'LTA Claimed Annually (₹)' },
            ].map((field) => (
              <div key={field.key}>
                <label className="block text-xs font-semibold text-[#3E3936] mb-1">
                  {field.label}
                </label>
                <input
                  type="number"
                  min={0}
                  step={100}
                  value={form[field.key as keyof typeof form]}
                  onChange={(e) =>
                    setForm((prev) => ({
                      ...prev,
                      [field.key]: Math.max(0, Number(e.target.value) || 0),
                    }))
                  }
                  className="w-full rounded-xl border border-black/15 bg-white/90 px-3.5 py-2 text-sm font-mono-num text-[#141316] focus:outline-none focus:ring-2 focus:ring-black/20"
                />
              </div>
            ))}
          </div>

          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pt-4 border-t border-black/10">
            <label className="inline-flex items-center gap-2 text-xs font-medium text-[#3E3936] cursor-pointer">
              <input
                type="checkbox"
                checked={state.profile.isMetroCity}
                onChange={(e) => updateProfile({ isMetroCity: e.target.checked })}
                className="rounded border-black/30 text-[#141316] focus:ring-black/30"
              />
              <span>Metro City residence (50% Basic HRA cap for Mumbai/Delhi/Kolkata/Chennai/Metro)</span>
            </label>

            <button
              type="submit"
              disabled={isSavingPrimary || isLoadingTaxInputs || !hasPersonalAdvisoryConsent}
              className="inline-flex items-center justify-center gap-2 rounded-full glass-pill-active px-5 py-2.5 text-xs font-semibold text-white hover:opacity-95 transition-opacity cursor-pointer whitespace-nowrap shrink-0 disabled:opacity-50 disabled:cursor-not-allowed"
            >
              {isSavingPrimary ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Save className="w-3.5 h-3.5" />}
              {isSavingPrimary ? 'Saving…' : 'Save & Recalculate'}
            </button>
          </div>
        </form>

        <div className="lg:col-span-5 space-y-5">
          <div className="glass-card rounded-3xl p-6">
            <h2 className="text-base font-bold text-[#141316] font-display">
              Annual Gross Income Composition
            </h2>
            <p className="text-xs text-[#524C48] mt-0.5 mb-4">
              {salarySummary
                ? `Total Gross Annual Income: ${formatINR(salarySummary.grossAnnualIncome)}`
                : `Backend gross annual income unavailable (${selectedTaxYear})`}
            </p>
            <div className="h-56 w-full">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={waterfallData} layout="vertical" margin={{ left: 10, right: 16 }}>
                  <CartesianGrid strokeDasharray="3 3" horizontal={false} stroke="#E4DDD5" />
                  <XAxis
                    type="number"
                    axisLine={false}
                    tickLine={false}
                    tick={{ fill: '#524C48', fontSize: 11 }}
                    tickFormatter={(v) => `₹${(v / 1_00_000).toFixed(1)}L`}
                  />
                  <YAxis
                    type="category"
                    dataKey="name"
                    axisLine={false}
                    tickLine={false}
                    width={86}
                    tick={{ fill: '#3E3936', fontSize: 12 }}
                  />
                  <Tooltip contentStyle={CHART_TOOLTIP_STYLE} formatter={(v) => formatINR(Number(v ?? 0))} />
                  <Bar dataKey="amount" fill="#141316" radius={[0, 8, 8, 0]} maxBarSize={22} />
                </BarChart>
              </ResponsiveContainer>
            </div>
          </div>

          <div className="glass-card rounded-3xl p-6">
            <h3 className="text-sm font-bold text-[#141316] font-display mb-3">
              Monthly Payslip Preview (Estimated)
            </h3>
            <div className="space-y-2 text-xs">
              <div className="flex justify-between">
                <span className="text-[#524C48]">Gross Monthly Earnings</span>
                <span className="font-mono-num font-semibold text-[#141316]">
                  {salarySummary ? formatINR(salarySummary.grossMonthlySalary) : 'Unavailable'}
                </span>
              </div>
              <div className="flex justify-between">
                <span className="text-[#524C48]">Employee Provident Fund (EPF)</span>
                <span className="font-mono-num text-rose-700">
                  − {formatINR(state.salary.employeePfMonthly)}
                </span>
              </div>
              <div className="flex justify-between">
                <span className="text-[#524C48]">Professional Tax</span>
                <span className="font-mono-num text-rose-700">
                  − {formatINR(state.salary.professionalTaxMonthly)}
                </span>
              </div>
              <div className="flex justify-between">
                <span className="text-[#524C48]">Income Tax TDS (u/s 192)</span>
                <span className="font-mono-num text-rose-700">
                  − {formatINR(state.salary.monthlyTds)}
                </span>
              </div>
              <div className="pt-2.5 mt-2 border-t border-black/10 flex justify-between text-sm">
                <span className="font-bold text-[#141316]">Net Monthly In-Hand</span>
                <span className="font-mono-num font-bold text-[#141316]">
                  {salarySummary ? formatINR(salarySummary.monthlyTakeHome) : 'Unavailable'}
                </span>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
