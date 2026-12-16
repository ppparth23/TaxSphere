import React, { useEffect, useRef, useState } from 'react';
import {
  AlertTriangle,
  Bot,
  Check,
  CheckCircle2,
  Circle,
  Download,
  FileText,
  Info,
  Loader2,
  Save,
  Scale,
  Upload,
} from 'lucide-react';
import { useFinance } from '../context/FinanceContext';
import { backendApi, normalizeQuarterCodeForBackend } from '../services/api';
import {
  CorporateData,
  CorporateGstQuarter,
  GigProfileData,
  TaxDeductionsInput,
} from '../types/finance';
import { downloadCSV, formatDateIN, formatINR, formatINRCompact } from '../utils/formatters';
import { TaxInputsAccessBanner } from '../components/TaxInputsAccessBanner';
import { TaxCalculationStatusNotice } from '../components/TaxCalculationStatusNotice';

type TaxTab = 'overview' | 'deductions' | 'itr';

const DEFAULT_GST_QUARTERS: CorporateGstQuarter[] = [
  { quarter: 'Q1 (Apr–Jun)', outputGst: 0, inputTaxCredit: 0, filedStatus: 'Reconciling' },
  { quarter: 'Q2 (Jul–Sep)', outputGst: 0, inputTaxCredit: 0, filedStatus: 'Reconciling' },
  { quarter: 'Q3 (Oct–Dec)', outputGst: 0, inputTaxCredit: 0, filedStatus: 'Reconciling' },
  { quarter: 'Q4 (Jan–Mar Est.)', outputGst: 0, inputTaxCredit: 0, filedStatus: 'Reconciling' },
];

export const TaxItrPage: React.FC = () => {
  const {
    state,
    selectedTaxYear,
    isSupportedTaxYear,
    selectedAssessmentYear,
    unsupportedTaxYearMessage,
    setFinancialYear,
    calculationStatus,
    calculationError,
    calculationMetadata,
    calculationIsStale,
    refreshCalculations,
    deductionsInitialized,
    hasPersonalAdvisoryConsent,
    hasGigProcessingConsent,
    hasCorporateConsent,
    selectedOrganization,
    canEditCorporateTaxInputs,
    grantUserConsent,
    grantOrganizationConsent,
    taxComparison,
    gigTaxSummary,
    corporateTaxSummary,
    updateProfile,
    updateGigProfile,
    updateCorporateData,
    upsertCorporateGstQuarter,
    updateTaxDeductions,
    addForm16Upload,
    toggleChecklistItem,
    updateCurrentItrMeta,
    openAiDrawer,
  } = useFinance();

  const [activeTab, setActiveTab] = useState<TaxTab>('overview');
  const [uploadBusy, setUploadBusy] = useState(false);
  const [uploadError, setUploadError] = useState<string | null>(null);
  const [uploadSuccess, setUploadSuccess] = useState<string | null>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);

  const [actionError, setActionError] = useState<string | null>(null);
  const [savedTag, setSavedTag] = useState<string | null>(null);

  const [deductionsDraft, setDeductionsDraft] = useState<TaxDeductionsInput>(state.taxDeductions);
  const [savingDeductions, setSavingDeductions] = useState(false);

  const [gigAdvanceDraft, setGigAdvanceDraft] = useState<GigProfileData['quarterlyAdvancePaid']>(
    state.gig.quarterlyAdvancePaid
  );
  const [gigProfessionDraft, setGigProfessionDraft] = useState<string>(state.gig.professionTitle);
  const [savingGigProfile, setSavingGigProfile] = useState(false);

  const [corpCreditsDraft, setCorpCreditsDraft] = useState({
    advanceTaxPaidCorporate: state.corporate.advanceTaxPaidCorporate,
    tdsReceivable26AS: state.corporate.tdsReceivable26AS,
  });
  const [savingCorpSummary, setSavingCorpSummary] = useState(false);

  const [gstDrafts, setGstDrafts] = useState<CorporateGstQuarter[]>(DEFAULT_GST_QUARTERS);
  const [savingQuarter, setSavingQuarter] = useState<string | null>(null);

  const effectiveCalcStatus = !isSupportedTaxYear ? 'unsupported_year' : calculationStatus;
  const effectiveCalcError =
    (!isSupportedTaxYear ? unsupportedTaxYearMessage : calculationError) ?? null;

  const handleGrantCalcConsent = async () => {
    if (state.persona === 'corporate' && selectedOrganization) {
      await grantOrganizationConsent(
        selectedOrganization.id,
        'CORPORATE_RECONCILIATION',
        'Explicit consent granted from Tax & ITR page'
      );
      return;
    }
    await grantUserConsent(
      state.persona === 'gig' ? 'GIG_TAX_PROCESSING' : 'PERSONAL_TAX_ADVISORY',
      'Explicit consent granted from Tax & ITR page'
    );
  };

  useEffect(() => {
    setDeductionsDraft(state.taxDeductions);
  }, [state.taxDeductions]);

  useEffect(() => {
    setGigAdvanceDraft(state.gig.quarterlyAdvancePaid);
    setGigProfessionDraft(state.gig.professionTitle);
  }, [state.gig]);

  useEffect(() => {
    setCorpCreditsDraft({
      advanceTaxPaidCorporate: state.corporate.advanceTaxPaidCorporate,
      tdsReceivable26AS: state.corporate.tdsReceivable26AS,
    });
    const byCode = new Map(
      state.corporate.gstQuarters.map((q) => [normalizeQuarterCodeForBackend(q.quarter), q])
    );
    setGstDrafts(
      DEFAULT_GST_QUARTERS.map((def) => {
        const code = normalizeQuarterCodeForBackend(def.quarter);
        return byCode.get(code) ?? def;
      })
    );
  }, [state.corporate]);

  const showSaved = (tag: string) => {
    setSavedTag(tag);
    setTimeout(() => setSavedTag((prev) => (prev === tag ? null : prev)), 2500);
  };

  const handleSaveDeductions = async () => {
    setSavingDeductions(true);
    setActionError(null);
    try {
      await updateTaxDeductions(deductionsDraft);
      showSaved('deductions');
    } catch (err) {
      setActionError(
        err instanceof Error ? err.message : 'Failed to save tax deductions to PostgreSQL.'
      );
    } finally {
      setSavingDeductions(false);
    }
  };

  const handleSaveGigProfilePatch = async (
    patch: Partial<GigProfileData>,
    tag: string
  ) => {
    const title = (patch.professionTitle ?? gigProfessionDraft).trim();
    if (!title) {
      setActionError(
        'Profession / Practice Title is required before saving Gig profile settings to PostgreSQL.'
      );
      return;
    }
    setSavingGigProfile(true);
    setActionError(null);
    try {
      await updateGigProfile({
        professionTitle: title,
        ...patch,
      });
      showSaved(tag);
    } catch (err) {
      setActionError(
        err instanceof Error ? err.message : 'Failed to save Gig profile to PostgreSQL.'
      );
    } finally {
      setSavingGigProfile(false);
    }
  };

  const handleSaveCorporateSummaryPatch = async (
    patch: Partial<CorporateData>,
    tag: string
  ) => {
    if (!state.corporate.companyName.trim()) {
      setActionError(
        'Company Name is required before saving corporate tax summary (set it on Payroll & Rev or create an organization).'
      );
      return;
    }
    setSavingCorpSummary(true);
    setActionError(null);
    try {
      await updateCorporateData(patch);
      showSaved(tag);
    } catch (err) {
      setActionError(
        err instanceof Error ? err.message : 'Failed to save corporate summary to PostgreSQL.'
      );
    } finally {
      setSavingCorpSummary(false);
    }
  };

  const handleSaveGstQuarter = async (row: CorporateGstQuarter) => {
    const code = normalizeQuarterCodeForBackend(row.quarter);
    setSavingQuarter(code);
    setActionError(null);
    try {
      await upsertCorporateGstQuarter(row);
      showSaved(`gst-${code}`);
    } catch (err) {
      setActionError(
        err instanceof Error ? err.message : `Failed to save GST quarter ${code} to PostgreSQL.`
      );
    } finally {
      setSavingQuarter(null);
    }
  };

  const handleDocumentUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setUploadBusy(true);
    setUploadError(null);
    setUploadSuccess(null);

    try {
      const validated = await backendApi.validateForm16Upload({
        fileName: file.name,
        fileSize: file.size,
        mimeType: file.type,
        financialYear: state.selectedFY,
      });
      addForm16Upload(validated);
      setUploadSuccess(`Validated ${validated.fileName} for ${validated.financialYear}.`);
    } catch (err) {
      setUploadError(err instanceof Error ? err.message : 'Tax document validation failed.');
    } finally {
      setUploadBusy(false);
      if (fileInputRef.current) fileInputRef.current.value = '';
    }
  };

  const checklistCompleted = state.itrChecklist.filter((c) => c.completed).length;
  const checklistPct = Math.round((checklistCompleted / Math.max(1, state.itrChecklist.length)) * 100);

  // Shared ITR Checklist + Upload + History Panel (parameterized by persona)
  const renderItrDocumentsTab = (opts: {
    itrTitle: string;
    uploadTitle: string;
    uploadHint: string;
    reconcileTitle: string;
    reconcileRows: { label: string; value: string }[];
    reconcileTotalLabel: string;
    reconcileTotalValue: string;
  }) => (
    <div className="space-y-6">
      <div className="rounded-2xl bg-[#FAF3E8]/95 border border-amber-700/25 px-4 py-3.5 flex items-start gap-3 text-xs text-[#2C241B]">
        <Info className="w-4 h-4 text-[#B46927] shrink-0 mt-0.5" />
        <p className="leading-relaxed">
          <strong>ITR Preparation &amp; Tracking Mode (Client-Side):</strong> TaxSphere organizes your tax certificates, Form 26AS / AIS checks, deterministic computation summary, and filing acknowledgement records. Note: Form 16 document validation uses the Express helper while checklist state, filing history, and acknowledgement metadata remain stored locally in this browser (no backend ITR persistence table yet). Direct submission is completed on incometax.gov.in.
        </p>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
        <div className="lg:col-span-6 space-y-5">
          <div className="glass-card rounded-3xl p-5 sm:p-6">
            <h2 className="text-base font-bold text-[#141316] font-display">{opts.uploadTitle}</h2>
            <p className="text-xs text-[#524C48] mt-0.5">{opts.uploadHint}</p>

            <div className="mt-4 rounded-2xl border border-dashed border-black/25 bg-black/[0.03] p-5 text-center">
              <Upload className="w-6 h-6 text-[#141316] mx-auto" />
              <p className="mt-2 text-xs font-semibold text-[#141316]">Select PDF / JSON file</p>
              <p className="text-[11px] text-[#6B625B] mt-0.5">
                Validated securely on the server without exposing credentials.
              </p>
              <input
                ref={fileInputRef}
                type="file"
                accept=".pdf,.json,.txt"
                onChange={handleDocumentUpload}
                className="hidden"
              />
              <button
                type="button"
                disabled={uploadBusy}
                onClick={() => fileInputRef.current?.click()}
                className="mt-3 rounded-full glass-pill-active px-4 py-2 text-xs font-semibold text-white cursor-pointer disabled:opacity-50"
              >
                {uploadBusy ? 'Validating...' : 'Choose Tax File'}
              </button>
            </div>

            {uploadError && (
              <p className="mt-3 text-xs text-rose-700 flex items-center gap-1.5">
                <AlertTriangle className="w-3.5 h-3.5" />
                {uploadError}
              </p>
            )}
            {uploadSuccess && (
              <p className="mt-3 text-xs text-emerald-800 flex items-center gap-1.5">
                <CheckCircle2 className="w-3.5 h-3.5" />
                {uploadSuccess}
              </p>
            )}

            <div className="mt-4 space-y-2">
              {state.form16Uploads.map((f) => (
                <div
                  key={f.id}
                  className="rounded-xl bg-white/90 border border-black/10 px-3.5 py-2.5 flex items-center justify-between gap-2 text-xs"
                >
                  <div className="flex items-center gap-2.5 min-w-0">
                    <FileText className="w-4 h-4 text-[#141316] shrink-0" />
                    <div className="min-w-0">
                      <p className="font-semibold text-[#141316] truncate">{f.fileName}</p>
                      <p className="text-[11px] text-[#6B625B]">
                        {f.financialYear} · {(f.fileSize / 1024).toFixed(0)} KB · {f.status}
                      </p>
                    </div>
                  </div>
                  <span className="text-[11px] font-semibold text-emerald-800 shrink-0">Indexed</span>
                </div>
              ))}
            </div>
          </div>

          <div className="glass-card rounded-3xl p-5 sm:p-6">
            <h2 className="text-base font-bold text-[#141316] font-display">{opts.reconcileTitle}</h2>
            <p className="text-xs text-[#524C48] mt-0.5 mb-4">
              Cross-check credits reported against PAN {state.profile.pan}.
            </p>
            <div className="space-y-2.5 text-xs">
              {opts.reconcileRows.map((row) => (
                <div key={row.label} className="flex justify-between py-2 border-b border-black/8">
                  <span className="text-[#524C48]">{row.label}</span>
                  <span className="font-mono-num font-semibold text-[#141316]">{row.value}</span>
                </div>
              ))}
              <div className="flex justify-between pt-2">
                <span className="font-bold text-[#141316]">{opts.reconcileTotalLabel}</span>
                <span className="font-mono-num font-bold text-emerald-800">{opts.reconcileTotalValue}</span>
              </div>
            </div>
          </div>
        </div>

        <div className="lg:col-span-6">
          <div className="glass-card rounded-3xl p-5 sm:p-6">
            <div className="flex items-center justify-between gap-2 mb-3">
              <div>
                <h2 className="text-base font-bold text-[#141316] font-display">
                  {opts.itrTitle} ({selectedAssessmentYear ?? 'Unsupported AY'})
                </h2>
                <p className="text-xs text-[#524C48]">
                  {checklistCompleted} of {state.itrChecklist.length} steps completed ({checklistPct}%)
                </p>
              </div>
              <span className="font-mono-num text-sm font-bold text-[#141316]">{checklistPct}%</span>
            </div>

            <div className="w-full h-2 rounded-full bg-black/10 overflow-hidden mb-4">
              <div
                className="h-full rounded-full bg-[#141316] transition-all duration-300"
                style={{ width: `${checklistPct}%` }}
              />
            </div>

            <div className="space-y-2">
              {state.itrChecklist.map((item) => (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => toggleChecklistItem(item.id)}
                  className="w-full text-left rounded-2xl border border-black/10 bg-white/85 hover:bg-white p-3.5 flex items-start gap-3 transition-colors cursor-pointer"
                >
                  {item.completed ? (
                    <CheckCircle2 className="w-4 h-4 text-emerald-700 shrink-0 mt-0.5" />
                  ) : (
                    <Circle className="w-4 h-4 text-[#7A716A] shrink-0 mt-0.5" />
                  )}
                  <div>
                    <p
                      className={`text-xs font-semibold ${
                        item.completed ? 'line-through text-[#7A716A]' : 'text-[#141316]'
                      }`}
                    >
                      {item.label}
                    </p>
                    <p className="text-[11px] text-[#6B625B] mt-0.5">{item.description}</p>
                  </div>
                </button>
              ))}
            </div>

            <div className="mt-5 pt-4 border-t border-black/10 grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-semibold text-[#3E3936] mb-1">
                  Current Filing Status ({state.selectedFY})
                </label>
                <select
                  value={state.currentItrStatus}
                  onChange={(e) =>
                    updateCurrentItrMeta(
                      e.target.value as typeof state.currentItrStatus,
                      state.currentItrAckNumber
                    )
                  }
                  className="w-full rounded-xl border border-black/15 bg-white px-3 py-2 text-xs font-medium text-[#141316]"
                >
                  <option value="Not Started">Not Started</option>
                  <option value="In Preparation">In Preparation</option>
                  <option value="Ready to File on Portal">Ready to File on Portal</option>
                </select>
              </div>
              <div>
                <label className="block text-xs font-semibold text-[#3E3936] mb-1">
                  ITR-V Acknowledgement Number
                </label>
                <input
                  type="text"
                  value={state.currentItrAckNumber}
                  onChange={(e) => updateCurrentItrMeta(state.currentItrStatus, e.target.value)}
                  placeholder="Enter 15-digit Ack No. after filing"
                  className="w-full rounded-xl border border-black/15 bg-white px-3 py-2 text-xs font-mono-num text-[#141316]"
                />
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* Previous-Year Filing History */}
      <div className="glass-card rounded-3xl p-5 sm:p-6 overflow-x-auto">
        <h2 className="text-base font-bold text-[#141316] font-display mb-4">
          Previous-Year ITR Filing History (Demo Records)
        </h2>
        <table className="w-full text-left border-collapse text-sm">
          <thead>
            <tr className="border-b border-black/10 text-[11px] font-semibold text-[#6B625B]">
              <th className="py-2.5 pr-4">Financial / Assessment Year</th>
              <th className="py-2.5 px-3">ITR Form</th>
              <th className="py-2.5 px-3">Regime / Section</th>
              <th className="py-2.5 px-3 text-right">Gross Income / Turnover</th>
              <th className="py-2.5 px-3 text-right">Tax Paid</th>
              <th className="py-2.5 px-3">Acknowledgement No.</th>
              <th className="py-2.5 pl-3">Status &amp; Date</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-black/8 text-xs">
            {state.itrHistory.map((row) => (
              <tr key={row.acknowledgementNumber} className="hover:bg-black/[0.02]">
                <td className="py-3 pr-4 font-semibold text-[#141316] font-mono-num">
                  {row.financialYear} ({row.assessmentYear})
                </td>
                <td className="py-3 px-3 text-[#3E3936]">{row.itrForm}</td>
                <td className="py-3 px-3 text-[#3E3936]">{row.regimeUsed}</td>
                <td className="py-3 px-3 text-right font-mono-num text-[#141316]">
                  {formatINR(row.grossIncome)}
                </td>
                <td className="py-3 px-3 text-right font-mono-num font-semibold text-[#141316]">
                  {formatINR(row.taxPaid)}
                </td>
                <td className="py-3 px-3 font-mono-num text-[#524C48]">{row.acknowledgementNumber}</td>
                <td className="py-3 pl-3 text-emerald-800 font-medium">
                  {row.status} · {formatDateIN(row.filedDate)}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );

  // =========================================================================
  // GIG WORKER TAX & ITR-4 WORKSPACE
  // =========================================================================
  if (state.persona === 'gig') {
    const handleExportGigTaxCSV = () => {
      if (!gigTaxSummary) return;
      downloadCSV(
        `TaxSphere_Gig_44ADA_Tax_${state.selectedFY.replace(/\s+/g, '_')}.csv`,
        ['Particulars', 'Amount (INR)'],
        [
          ['Annual Gross Receipts', gigTaxSummary.annualGrossReceipts],
          ['Deductible Business Expenses', gigTaxSummary.totalDeductibleExpenses],
          ['Section 44ADA Presumptive Profit (50%)', gigTaxSummary.presumptive44ADATaxable],
          ['Active Taxable Profit', gigTaxSummary.activeTaxableProfit],
          ['New Regime Tax Liability', gigTaxSummary.newRegimeTax],
          ['Old Regime Tax Liability', gigTaxSummary.oldRegimeTax],
          ['TDS 194J / 194C / 194O Credits', gigTaxSummary.tds194Credit],
          ['Advance Tax Paid', gigTaxSummary.advanceTaxPaidTotal],
          ['Net Tax Payable / (Refund)', gigTaxSummary.netPayableOrRefund],
        ]
      );
    };

    return (
      <div className="space-y-6">
        <div className="flex flex-col md:flex-row md:items-end justify-between gap-4">
          <div className="flex items-start gap-4">
            <span className="font-condensed text-5xl font-bold leading-none text-white/95 select-none">
              01B
            </span>
            <div>
              <p className="text-xs font-medium text-white/75">
                Presumptive Tax Engine · {selectedTaxYear} ({selectedAssessmentYear ?? 'Unsupported AY'})
              </p>
              <h1 className="mt-1 text-2xl sm:text-3xl font-bold text-white font-display">
                Section 44ADA, Advance Tax &amp; ITR-4
              </h1>
              <p className="mt-1 text-sm text-white/80">
                Compare Section 44ADA (50% presumptive), Section 44AD (6%), and Regular Books with live Advance Tax scheduling.
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2 flex-wrap">
            <button
              type="button"
              disabled={!gigTaxSummary}
              onClick={handleExportGigTaxCSV}
              className="inline-flex items-center gap-1.5 rounded-full glass-pill-light px-3.5 py-2 text-xs font-semibold cursor-pointer whitespace-nowrap disabled:opacity-50 disabled:cursor-not-allowed"
            >
              <Download className="w-3.5 h-3.5" />
              Export Computation CSV
            </button>
            <button
              type="button"
              onClick={() =>
                openAiDrawer(
                  `Compare Section 44ADA vs Regular Books for my ${state.selectedFY} freelance receipts and explain my 15 March advance tax obligation.`
                )
              }
              className="inline-flex items-center gap-1.5 rounded-full glass-pill-active px-4 py-2 text-xs font-semibold text-white cursor-pointer whitespace-nowrap"
            >
              <Bot className="w-3.5 h-3.5" />
              Ask AI Tax Advisor
            </button>
          </div>
        </div>

        {/* Tabs */}
        <TaxInputsAccessBanner
          actionError={actionError}
          onDismissActionError={() => setActionError(null)}
        />

        <div className="flex items-center gap-1 p-1 rounded-full glass-nav w-fit flex-wrap">
          {[
            { id: 'overview' as const, label: '44ADA & Tax Regime' },
            { id: 'deductions' as const, label: 'Advance Tax Schedule & 80C/80D' },
            { id: 'itr' as const, label: 'ITR-4 Sugam & Form 16A' },
          ].map((tab) => (
            <button
              key={tab.id}
              type="button"
              onClick={() => setActiveTab(tab.id)}
              className={`px-4 py-2 rounded-full text-xs font-semibold transition-colors cursor-pointer whitespace-nowrap ${
                activeTab === tab.id
                  ? 'glass-pill-active text-white'
                  : 'text-[#3E3936] hover:bg-black/5'
              }`}
            >
              {tab.label}
            </button>
          ))}
        </div>

        {activeTab === 'overview' && (
          <div className="space-y-6">
            {gigTaxSummary ? (
              <>
                {/* Scheme & Regime Selector Callout */}
                <div className="glass-card-lavender rounded-3xl p-5 sm:p-6 flex flex-col lg:flex-row lg:items-center justify-between gap-4">
                  <div className="flex items-start gap-3.5">
                    <div className="w-11 h-11 rounded-2xl glass-pill-active text-white flex items-center justify-center shrink-0">
                      <Scale className="w-5 h-5" />
                    </div>
                    <div>
                      <p className="text-xs font-semibold text-[#524C48]">
                        Active Computation · {state.selectedFY}
                        {calculationMetadata ? ` · ${calculationMetadata.ruleVersion} (${calculationMetadata.assessmentYear})` : ''}
                        {calculationIsStale ? ' · Recalculating…' : ''}
                      </p>
                      <h2 className="text-lg font-bold text-[#141316] font-display mt-0.5">
                        {gigTaxSummary.recommendedRegime === 'new' ? 'New Tax Regime' : 'Old Tax Regime'} saves{' '}
                        {formatINR(gigTaxSummary.savingsAmount)} under{' '}
                        {state.gig.presumptiveScheme === '44ADA'
                          ? 'Section 44ADA'
                          : state.gig.presumptiveScheme === '44AD'
                          ? 'Section 44AD'
                          : 'Regular Books'}
                      </h2>
                      <p className="text-xs text-[#524C48] mt-1">
                        Taxable Profit: {formatINR(gigTaxSummary.activeTaxableProfit)} on Gross Receipts{' '}
                        {formatINR(gigTaxSummary.annualGrossReceipts)}.
                      </p>
                    </div>
                  </div>

                  <div className="flex flex-wrap items-center gap-2">
                    <div className="flex items-center p-1 bg-white/85 rounded-full border border-black/10">
                      {(
                        [
                          { id: '44ADA', label: 'Sec 44ADA (50%)' },
                          { id: '44AD', label: 'Sec 44AD (6%)' },
                          { id: 'regular', label: 'Regular Books' },
                        ] as { id: GigProfileData['presumptiveScheme']; label: string }[]
                      ).map((opt) => (
                        <button
                          key={opt.id}
                          type="button"
                          disabled={savingGigProfile || !hasGigProcessingConsent}
                          onClick={() => void handleSaveGigProfilePatch({ presumptiveScheme: opt.id }, 'gigScheme')}
                          className={`px-3 py-1 rounded-full text-xs font-semibold cursor-pointer disabled:opacity-50 ${
                            state.gig.presumptiveScheme === opt.id
                              ? 'bg-[#141316] text-white'
                              : 'text-[#524C48]'
                          }`}
                        >
                          {opt.label}
                        </button>
                      ))}
                    </div>
                    <div className="flex items-center p-1 bg-white/85 rounded-full border border-black/10">
                      {(['new', 'old'] as const).map((reg) => (
                        <button
                          key={reg}
                          type="button"
                          onClick={() => updateProfile({ preferredRegime: reg })}
                          className={`px-3 py-1 rounded-full text-xs font-semibold cursor-pointer ${
                            state.profile.preferredRegime === reg
                              ? 'bg-[#B46927] text-white'
                              : 'text-[#524C48]'
                          }`}
                        >
                          {reg === 'new' ? 'New' : 'Old'}
                        </button>
                      ))}
                    </div>
                  </div>
                </div>

                {/* 4 Metrics */}
                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
                  <div className="glass-card rounded-2xl p-5">
                    <p className="text-xs text-[#524C48]">Active Taxable Profit</p>
                    <p className="mt-1.5 text-xl font-bold font-mono-num text-[#141316]">
                      {formatINR(gigTaxSummary.activeTaxableProfit)}
                    </p>
                    <p className="text-[11px] text-[#6B625B] mt-1">
                      44ADA: {formatINRCompact(gigTaxSummary.presumptive44ADATaxable)} · Books:{' '}
                      {formatINRCompact(gigTaxSummary.netActualProfit)}
                    </p>
                  </div>
                  <div className="glass-card rounded-2xl p-5">
                    <p className="text-xs text-[#524C48]">Estimated Tax Liability</p>
                    <p className="mt-1.5 text-xl font-bold font-mono-num text-[#141316]">
                      {formatINR(gigTaxSummary.activeTaxLiability)}
                    </p>
                    <p className="text-[11px] text-[#6B625B] mt-1">
                      New: {formatINR(gigTaxSummary.newRegimeTax)} · Old: {formatINR(gigTaxSummary.oldRegimeTax)}
                    </p>
                  </div>
                  <div className="glass-card rounded-2xl p-5">
                    <p className="text-xs text-[#524C48]">TDS 194J/O + Advance Paid</p>
                    <p className="mt-1.5 text-xl font-bold font-mono-num text-[#141316]">
                      {formatINR(gigTaxSummary.tds194Credit + gigTaxSummary.advanceTaxPaidTotal)}
                    </p>
                    <p className="text-[11px] text-[#6B625B] mt-1 font-mono-num">
                      TDS {formatINR(gigTaxSummary.tds194Credit)} · Adv {formatINR(gigTaxSummary.advanceTaxPaidTotal)}
                    </p>
                  </div>
                  <div className="glass-card rounded-2xl p-5">
                    <p className="text-xs text-[#524C48]">
                      {gigTaxSummary.netPayableOrRefund >= 0 ? 'Net Balance Payable' : 'Estimated Refund'}
                    </p>
                    <p
                      className={`mt-1.5 text-xl font-bold font-mono-num ${
                        gigTaxSummary.netPayableOrRefund > 0 ? 'text-amber-800' : 'text-emerald-800'
                      }`}
                    >
                      {formatINR(Math.abs(gigTaxSummary.netPayableOrRefund))}
                    </p>
                    <p className="text-[11px] text-[#6B625B] mt-1">
                      {gigTaxSummary.netPayableOrRefund > 0
                        ? 'Pay via Challan 280 by 15 Mar'
                        : 'Claim refund in ITR-4 Sugam'}
                    </p>
                  </div>
                </div>

                {/* Scheme Comparison Table */}
                <div className="glass-card rounded-3xl p-5 sm:p-6 overflow-x-auto">
                  <h3 className="text-base font-bold text-[#141316] font-display mb-4">
                    Presumptive vs Regular Books Comparison ({state.selectedFY})
                  </h3>
                  <table className="w-full text-left border-collapse text-sm">
                    <thead>
                      <tr className="border-b border-black/10 text-xs font-semibold text-[#6B625B]">
                        <th className="py-3 pr-4">Taxation Method</th>
                        <th className="py-3 px-4 text-right">Declared Profit</th>
                        <th className="py-3 px-4 text-right">Audit / Books</th>
                        <th className="py-3 pl-4 text-right">Advance Tax Rule</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-black/8 text-xs sm:text-sm">
                      <tr className={state.gig.presumptiveScheme === '44ADA' ? 'bg-black/[0.04] font-semibold' : ''}>
                        <td className="py-3 pr-4 text-[#141316]">Section 44ADA (Specified Professionals — 50%)</td>
                        <td className="py-3 px-4 text-right font-mono-num">{formatINR(gigTaxSummary.presumptive44ADATaxable)}</td>
                        <td className="py-3 px-4 text-right text-emerald-800">No detailed books up to ₹75L</td>
                        <td className="py-3 pl-4 text-right">100% by 15 Mar</td>
                      </tr>
                      <tr className={state.gig.presumptiveScheme === '44AD' ? 'bg-black/[0.04] font-semibold' : ''}>
                        <td className="py-3 pr-4 text-[#141316]">Section 44AD (Digital Small Business — 6%)</td>
                        <td className="py-3 px-4 text-right font-mono-num">{formatINR(gigTaxSummary.presumptive44ADTaxable)}</td>
                        <td className="py-3 px-4 text-right text-emerald-800">Digital receipts up to ₹3Cr</td>
                        <td className="py-3 pl-4 text-right">100% by 15 Mar</td>
                      </tr>
                      <tr className={state.gig.presumptiveScheme === 'regular' ? 'bg-black/[0.04] font-semibold' : ''}>
                        <td className="py-3 pr-4 text-[#141316]">Regular Books (Receipts − Actual Expenses)</td>
                        <td className="py-3 px-4 text-right font-mono-num">{formatINR(gigTaxSummary.netActualProfit)}</td>
                        <td className="py-3 px-4 text-right text-[#6B625B]">P&amp;L &amp; Balance Sheet req.</td>
                        <td className="py-3 pl-4 text-right">4 Quarterly Installments</td>
                      </tr>
                    </tbody>
                  </table>
                </div>
              </>
            ) : (
              <TaxCalculationStatusNotice
                status={effectiveCalcStatus}
                selectedTaxYear={selectedTaxYear}
                persona="gig"
                error={effectiveCalcError}
                title="Gig Presumptive & Income Tax Computation Unavailable"
                onGrantConsent={handleGrantCalcConsent}
                onSelectYear={(fy) => void setFinancialYear(fy)}
                onRetry={refreshCalculations}
              />
            )}
          </div>
        )}

        {activeTab === 'deductions' && (
          <div className="space-y-6">
            <div className="glass-card rounded-3xl p-5 sm:p-6">
              <h2 className="text-base font-bold text-[#141316] font-display mb-1">
                Advance Tax Installment Schedule ({state.selectedFY})
              </h2>
              <p className="text-xs text-[#524C48] mb-4">
                {state.gig.presumptiveScheme === 'regular'
                  ? 'Regular books require quarterly advance tax (15% / 45% / 75% / 100%).'
                  : 'Under Section 44ADA / 44AD, 100% of advance tax can be paid in one installment by 15 March.'}
              </p>

              {gigTaxSummary ? (
                <div className="overflow-x-auto mb-5">
                  <table className="w-full text-left border-collapse text-xs sm:text-sm">
                    <thead>
                      <tr className="border-b border-black/10 text-[#6B625B] font-semibold">
                        <th className="py-2.5 pr-3">Installment</th>
                        <th className="py-2.5 px-3">Due Date</th>
                        <th className="py-2.5 px-3 text-right">Cumulative Target</th>
                        <th className="py-2.5 pl-3 text-right">Paid So Far</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-black/8">
                      {gigTaxSummary.advanceSchedule.map((row) => (
                        <tr key={row.quarter}>
                          <td className="py-3 pr-3 font-semibold text-[#141316]">{row.quarter}</td>
                          <td className="py-3 px-3 font-mono-num text-[#524C48]">{row.dueDate}</td>
                          <td className="py-3 px-3 text-right font-mono-num text-[#141316]">
                            {formatINR(row.cumulativeTarget)} ({row.cumulativePct}%)
                          </td>
                          <td className="py-3 pl-3 text-right font-mono-num font-semibold text-emerald-800">
                            {formatINR(row.paidSoFar)}
                          </td>
                        </tr>
                      ))}
                  </tbody>
                </table>
              </div>
              ) : (
                <div className="mb-5">
                  <TaxCalculationStatusNotice
                    compact
                    status={effectiveCalcStatus}
                    selectedTaxYear={selectedTaxYear}
                    persona="gig"
                    error={effectiveCalcError}
                    title="Advance Tax Schedule Unavailable"
                    onGrantConsent={handleGrantCalcConsent}
                    onSelectYear={(fy) => void setFinancialYear(fy)}
                    onRetry={refreshCalculations}
                  />
                </div>
              )}

              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3 pt-4 border-t border-black/10">
                <div className="sm:col-span-2 lg:col-span-4">
                  <label className="block text-[11px] font-semibold text-[#524C48] mb-1">
                    Profession / Practice Title * <span className="font-normal text-[#6B625B]">(required by PostgreSQL Gig Profile)</span>
                  </label>
                  <input
                    type="text"
                    placeholder="e.g. Independent Software & Design Consultant"
                    value={gigProfessionDraft}
                    onChange={(e) => setGigProfessionDraft(e.target.value)}
                    className="w-full rounded-xl border border-black/15 bg-white px-3 py-2 text-xs text-[#141316]"
                  />
                </div>
                {(
                  [
                    { key: 'q1Jun', label: 'Q1 Paid (15 Jun)' },
                    { key: 'q2Sep', label: 'Q2 Paid (15 Sep)' },
                    { key: 'q3Dec', label: 'Q3 Paid (15 Dec)' },
                    { key: 'q4Mar', label: 'Q4 Paid (15 Mar)' },
                  ] as const
                ).map((q) => (
                  <div key={q.key}>
                    <label className="block text-[11px] font-semibold text-[#524C48] mb-1">
                      {q.label} (₹)
                    </label>
                    <input
                      type="number"
                      min={0}
                      step={500}
                      value={gigAdvanceDraft[q.key]}
                      onChange={(e) =>
                        setGigAdvanceDraft((prev) => ({
                          ...prev,
                          [q.key]: Math.max(0, Number(e.target.value) || 0),
                        }))
                      }
                      className="w-full rounded-xl border border-black/15 bg-white px-3 py-2 text-xs font-mono-num text-[#141316]"
                    />
                  </div>
                ))}
              </div>
              <div className="mt-4 flex items-center justify-end gap-3">
                {savedTag === 'gigAdvance' && (
                  <span className="inline-flex items-center gap-1 text-xs font-semibold text-emerald-800">
                    <Check className="w-4 h-4" />
                    Advance Tax Saved
                  </span>
                )}
                <button
                  type="button"
                  disabled={savingGigProfile || !hasGigProcessingConsent}
                  onClick={() =>
                    void handleSaveGigProfilePatch(
                      { quarterlyAdvancePaid: gigAdvanceDraft },
                      'gigAdvance'
                    )
                  }
                  className="inline-flex items-center gap-1.5 rounded-full glass-pill-active px-4 py-2 text-xs font-semibold text-white cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed"
                >
                  {savingGigProfile ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Save className="w-3.5 h-3.5" />}
                  {savingGigProfile ? 'Saving…' : 'Save Advance Tax & Profile'}
                </button>
              </div>
            </div>

            <div className="glass-card rounded-3xl p-5 sm:p-6 space-y-4">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                <div>
                  <h2 className="text-base font-bold text-[#141316] font-display">
                    Old Regime Chapter VI-A Deductions (Optional)
                  </h2>
                  <p className="text-[11px] text-[#6B625B] mt-0.5">
                    Stored in PostgreSQL personal deductions ({selectedTaxYear}); requires PERSONAL_TAX_ADVISORY consent.
                  </p>
                </div>
                {!hasPersonalAdvisoryConsent && (
                  <button
                    type="button"
                    onClick={() => void grantUserConsent('PERSONAL_TAX_ADVISORY', 'Enabled for Chapter VI-A deductions')}
                    className="rounded-full bg-amber-100 hover:bg-amber-200 border border-amber-300 px-3 py-1 text-[11px] font-semibold text-amber-950 cursor-pointer self-start sm:self-auto"
                  >
                    Grant PERSONAL_TAX_ADVISORY Consent
                  </button>
                )}
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                {[
                  { key: 'section80C' as const, label: 'Section 80C (PPF / ELSS / LIC — max ₹1.5L)' },
                  { key: 'section80DSelf' as const, label: 'Section 80D Health Insurance (Self)' },
                  { key: 'section80CCD1B' as const, label: 'Section 80CCD(1B) NPS Tier-1 (max ₹50k)' },
                ].map((d) => (
                  <div key={d.key}>
                    <label className="block text-xs font-semibold text-[#3E3936] mb-1">{d.label}</label>
                    <input
                      type="number"
                      min={0}
                      step={1000}
                      value={deductionsDraft[d.key]}
                      onChange={(e) =>
                        setDeductionsDraft((prev) => ({
                          ...prev,
                          [d.key]: Math.max(0, Number(e.target.value) || 0),
                        }))
                      }
                      className="w-full rounded-xl border border-black/15 bg-white px-3 py-2 text-sm font-mono-num text-[#141316]"
                    />
                  </div>
                ))}
              </div>
              <div className="flex items-center justify-end gap-3">
                {savedTag === 'deductions' && (
                  <span className="inline-flex items-center gap-1 text-xs font-semibold text-emerald-800">
                    <Check className="w-4 h-4" />
                    Deductions Saved
                  </span>
                )}
                <button
                  type="button"
                  disabled={savingDeductions || !hasPersonalAdvisoryConsent}
                  onClick={() => void handleSaveDeductions()}
                  className="inline-flex items-center gap-1.5 rounded-full glass-pill-active px-4 py-2 text-xs font-semibold text-white cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed"
                >
                  {savingDeductions ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Save className="w-3.5 h-3.5" />}
                  {savingDeductions ? 'Saving…' : 'Save Deductions'}
                </button>
              </div>
            </div>
          </div>
        )}

        {activeTab === 'itr' &&
          renderItrDocumentsTab({
            itrTitle: 'ITR-4 (Sugam) Preparation Checklist',
            uploadTitle: 'Form 16A / 26AS / Export Invoice Indexing',
            uploadHint: `Upload client TDS Form 16A certificates or AIS JSON for ${state.selectedFY} (max 10 MB).`,
            reconcileTitle: 'Form 26AS & AIS TDS Credit Summary',
            reconcileRows: gigTaxSummary
              ? [
                  { label: 'Client TDS u/s 194J / 194C / 194O', value: formatINR(gigTaxSummary.tds194Credit) },
                  { label: 'Advance Tax Challan 280 Paid', value: formatINR(gigTaxSummary.advanceTaxPaidTotal) },
                  { label: 'Projected Gross Receipts Reported', value: formatINR(gigTaxSummary.annualGrossReceipts) },
                ]
              : [
                  { label: 'Computation Status', value: `Unavailable (${selectedTaxYear})` },
                ],
            reconcileTotalLabel: 'Total Tax Credit Matched',
            reconcileTotalValue: gigTaxSummary
              ? formatINR(gigTaxSummary.tds194Credit + gigTaxSummary.advanceTaxPaidTotal)
              : 'Unavailable',
          })}
      </div>
    );
  }

  // =========================================================================
  // CORPORATE TAX (SECTION 115BAA), GST ITC & ITR-6 WORKSPACE
  // =========================================================================
  if (state.persona === 'corporate') {
    const handleExportCorpTaxCSV = () => {
      if (!corporateTaxSummary) return;
      downloadCSV(
        `TaxSphere_Corporate_115BAA_GST_${state.selectedFY.replace(/\s+/g, '_')}.csv`,
        ['Particulars', 'Section 115BAA (INR)', corporateTaxSummary.standardRegime.label],
        [
          ['Annual Gross Revenue', corporateTaxSummary.annualRevenue, corporateTaxSummary.annualRevenue],
          ['EBITDA', corporateTaxSummary.ebitda, corporateTaxSummary.ebitda],
          ['Taxable Corporate Profit', corporateTaxSummary.taxableCorporateProfit, corporateTaxSummary.taxableCorporateProfit],
          ['Base Corporate Tax', corporateTaxSummary.sec115BAA.baseTax, corporateTaxSummary.standardRegime.baseTax],
          ['Surcharge', corporateTaxSummary.sec115BAA.surcharge, corporateTaxSummary.standardRegime.surcharge],
          ['Health & Education Cess (4%)', corporateTaxSummary.sec115BAA.cess, corporateTaxSummary.standardRegime.cess],
          ['Total Corporate Tax Liability', corporateTaxSummary.sec115BAA.totalTax, corporateTaxSummary.standardRegime.totalTax],
        ]
      );
    };

    return (
      <div className="space-y-6">
        <div className="flex flex-col md:flex-row md:items-end justify-between gap-4">
          <div className="flex items-start gap-4">
            <span className="font-condensed text-5xl font-bold leading-none text-white/95 select-none">
              02
            </span>
            <div>
              <p className="text-xs font-medium text-white/75">
                Corporate Tax &amp; GST Engine · {selectedTaxYear}
                {state.corporate.companyName ? ` · ${state.corporate.companyName}` : ''}
              </p>
              <h1 className="mt-1 text-2xl sm:text-3xl font-bold text-white font-display">
                Section 115BAA, GST ITC &amp; ITR-6 Filing
              </h1>
              <p className="mt-1 text-sm text-white/80">
                Compare Section 115BAA (25.168%) vs standard corporate tax rates, reconcile GSTR-1/3B ITC, and track ITR-6 readiness.
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2 flex-wrap">
            <button
              type="button"
              disabled={!corporateTaxSummary}
              onClick={handleExportCorpTaxCSV}
              className="inline-flex items-center gap-1.5 rounded-full glass-pill-light px-3.5 py-2 text-xs font-semibold cursor-pointer whitespace-nowrap disabled:opacity-50 disabled:cursor-not-allowed"
            >
              <Download className="w-3.5 h-3.5" />
              Export Tax CSV
            </button>
            <button
              type="button"
              onClick={() =>
                openAiDrawer(
                  `Evaluate Section 115BAA vs Standard domestic corporate tax for ${state.corporate.companyName} and summarize our GSTR-3B ITC reconciliation and Form 24Q TDS 192 duties.`
                )
              }
              className="inline-flex items-center gap-1.5 rounded-full glass-pill-active px-4 py-2 text-xs font-semibold text-white cursor-pointer whitespace-nowrap"
            >
              <Bot className="w-3.5 h-3.5" />
              Ask AI Corporate Advisor
            </button>
          </div>
        </div>

        {/* Tabs */}
        <TaxInputsAccessBanner
          actionError={actionError}
          onDismissActionError={() => setActionError(null)}
        />

        <div className="flex items-center gap-1 p-1 rounded-full glass-nav w-fit flex-wrap">
          {[
            { id: 'overview' as const, label: 'Corporate Tax (Sec 115BAA)' },
            { id: 'deductions' as const, label: 'GST Output / ITC & TDS 192' },
            { id: 'itr' as const, label: 'ITR-6 & ROC Audit' },
          ].map((tab) => (
            <button
              key={tab.id}
              type="button"
              onClick={() => setActiveTab(tab.id)}
              className={`px-4 py-2 rounded-full text-xs font-semibold transition-colors cursor-pointer whitespace-nowrap ${
                activeTab === tab.id
                  ? 'glass-pill-active text-white'
                  : 'text-[#3E3936] hover:bg-black/5'
              }`}
            >
              {tab.label}
            </button>
          ))}
        </div>

        {activeTab === 'overview' && (
          <div className="space-y-6">
            {corporateTaxSummary ? (
              <>
                <div className="glass-card-lavender rounded-3xl p-5 sm:p-6 flex flex-col lg:flex-row lg:items-center justify-between gap-4">
                  <div className="flex items-start gap-3.5">
                    <div className="w-11 h-11 rounded-2xl glass-pill-active text-white flex items-center justify-center shrink-0">
                      <Scale className="w-5 h-5" />
                    </div>
                    <div>
                      <p className="text-xs font-semibold text-[#524C48]">
                        Corporate Tax Regime Comparison · CIN {state.corporate.cin}
                        {calculationMetadata ? ` · ${calculationMetadata.ruleVersion} (${calculationMetadata.assessmentYear})` : ''}
                        {calculationIsStale ? ' · Recalculating…' : ''}
                      </p>
                      <h2 className="text-lg font-bold text-[#141316] font-display mt-0.5">
                        Section 115BAA (25.168% eff.) saves {formatINR(corporateTaxSummary.regimeSavings)}
                      </h2>
                      <p className="text-xs text-[#524C48] mt-1">
                        MAT (Section 115JB) is not applicable once a domestic company opts into Section 115BAA via Form 10-IC.
                      </p>
                    </div>
                  </div>

                  <div className="flex items-center p-1 bg-white/85 rounded-full border border-black/10 shrink-0">
                    {(
                      [
                        { id: '115BAA', label: 'Sec 115BAA (22%)' },
                        { id: 'standard25', label: 'Std 25%' },
                        { id: 'standard30', label: 'Std 30%' },
                      ] as { id: CorporateData['taxSection']; label: string }[]
                    ).map((opt) => (
                      <button
                        key={opt.id}
                        type="button"
                        disabled={savingCorpSummary || !selectedOrganization || !hasCorporateConsent || !canEditCorporateTaxInputs}
                        onClick={() => void handleSaveCorporateSummaryPatch({ taxSection: opt.id }, 'corpSection')}
                        className={`px-3 py-1 rounded-full text-xs font-semibold cursor-pointer disabled:opacity-50 ${
                          state.corporate.taxSection === opt.id
                            ? 'bg-[#141316] text-white'
                            : 'text-[#524C48]'
                        }`}
                      >
                        {opt.label}
                      </button>
                    ))}
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
                  <div className="glass-card rounded-2xl p-5">
                    <p className="text-xs text-[#524C48]">Taxable Corporate Profit</p>
                    <p className="mt-1.5 text-xl font-bold font-mono-num text-[#141316]">
                      {formatINRCompact(corporateTaxSummary.taxableCorporateProfit)}
                    </p>
                    <p className="text-[11px] text-[#6B625B] mt-1">
                      EBITDA {formatINRCompact(corporateTaxSummary.ebitda)}
                    </p>
                  </div>
                  <div className="glass-card rounded-2xl p-5">
                    <p className="text-xs text-[#524C48]">Active Corporate Tax</p>
                    <p className="mt-1.5 text-xl font-bold font-mono-num text-[#141316]">
                      {formatINRCompact(corporateTaxSummary.activeCorporateTax)}
                    </p>
                    <p className="text-[11px] text-[#6B625B] mt-1">
                      Effective {(state.corporate.taxSection === '115BAA'
                        ? corporateTaxSummary.sec115BAA.effectiveRate
                        : corporateTaxSummary.standardRegime.effectiveRate
                      ).toFixed(2)}%
                    </p>
                  </div>
                  <div className="glass-card rounded-2xl p-5">
                    <p className="text-xs text-[#524C48]">Advance Tax + 26AS Credits</p>
                    <p className="mt-1.5 text-xl font-bold font-mono-num text-[#141316]">
                      {formatINRCompact(corporateTaxSummary.totalCreditsAndAdvance)}
                    </p>
                    <p className="text-[11px] text-[#6B625B] mt-1">
                      Adv {formatINRCompact(state.corporate.advanceTaxPaidCorporate)} · 26AS{' '}
                      {formatINRCompact(state.corporate.tdsReceivable26AS)}
                    </p>
                  </div>
                  <div className="glass-card rounded-2xl p-5">
                    <p className="text-xs text-[#524C48]">
                      {corporateTaxSummary.netCorporateTaxPayable >= 0 ? 'Balance Tax Payable' : 'Corporate Tax Refund'}
                    </p>
                    <p
                      className={`mt-1.5 text-xl font-bold font-mono-num ${
                        corporateTaxSummary.netCorporateTaxPayable > 0 ? 'text-amber-800' : 'text-emerald-800'
                      }`}
                    >
                      {formatINR(Math.abs(corporateTaxSummary.netCorporateTaxPayable))}
                    </p>
                    <p className="text-[11px] text-[#6B625B] mt-1">
                      Challan ITNS 280 · Code 0020
                    </p>
                  </div>
                </div>

                <div className="glass-card rounded-3xl p-5 sm:p-6 overflow-x-auto">
                  <h3 className="text-base font-bold text-[#141316] font-display mb-4">
                    Section 115BAA vs {corporateTaxSummary.standardRegime.label} Breakdown
                  </h3>
                  <table className="w-full text-left border-collapse text-sm">
                    <thead>
                      <tr className="border-b border-black/10 text-xs font-semibold text-[#6B625B]">
                        <th className="py-3 pr-4">Particulars</th>
                        <th className="py-3 px-4 text-right">Section 115BAA ★</th>
                        <th className="py-3 pl-4 text-right">{corporateTaxSummary.standardRegime.label}</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-black/8">
                      {[
                        {
                          label: 'Taxable Corporate Profit (PBT after IT Act Dep.)',
                          a: corporateTaxSummary.taxableCorporateProfit,
                          b: corporateTaxSummary.taxableCorporateProfit,
                        },
                        {
                          label: 'Base Corporate Tax (22% vs 25%/30%)',
                          a: corporateTaxSummary.sec115BAA.baseTax,
                          b: corporateTaxSummary.standardRegime.baseTax,
                        },
                        {
                          label: 'Surcharge (10% flat vs 7%/12% slab)',
                          a: corporateTaxSummary.sec115BAA.surcharge,
                          b: corporateTaxSummary.standardRegime.surcharge,
                        },
                        {
                          label: 'Health & Education Cess (4%)',
                          a: corporateTaxSummary.sec115BAA.cess,
                          b: corporateTaxSummary.standardRegime.cess,
                        },
                        {
                          label: 'Total Estimated Corporate Tax Liability',
                          a: corporateTaxSummary.sec115BAA.totalTax,
                          b: corporateTaxSummary.standardRegime.totalTax,
                          highlight: true,
                        },
                      ].map((row) => (
                        <tr key={row.label} className={row.highlight ? 'bg-black/[0.04] font-bold' : ''}>
                          <td className="py-3 pr-4 text-[#141316]">{row.label}</td>
                          <td className="py-3 px-4 text-right font-mono-num text-[#141316]">{formatINR(row.a)}</td>
                          <td className="py-3 pl-4 text-right font-mono-num text-[#141316]">{formatINR(row.b)}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </>
            ) : (
              <TaxCalculationStatusNotice
                status={effectiveCalcStatus}
                selectedTaxYear={selectedTaxYear}
                persona="corporate"
                error={effectiveCalcError}
                title="Corporate Section 115BAA & Tax Computation Unavailable"
                canEditOrgConsent={canEditCorporateTaxInputs}
                onGrantConsent={handleGrantCalcConsent}
                onSelectYear={(fy) => void setFinancialYear(fy)}
                onRetry={refreshCalculations}
              />
            )}

            <div className="glass-card rounded-3xl p-5 sm:p-6">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-semibold text-[#3E3936] mb-1">
                    Corporate Advance Tax Paid (Challan 280 ₹)
                  </label>
                  <input
                    type="number"
                    min={0}
                    step={25_000}
                    value={corpCreditsDraft.advanceTaxPaidCorporate}
                    onChange={(e) =>
                      setCorpCreditsDraft((prev) => ({
                        ...prev,
                        advanceTaxPaidCorporate: Math.max(0, Number(e.target.value) || 0),
                      }))
                    }
                    className="w-full rounded-xl border border-black/15 bg-white px-3 py-2 text-sm font-mono-num text-[#141316]"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-[#3E3936] mb-1">
                    TDS Receivable in Form 26AS (₹)
                  </label>
                  <input
                    type="number"
                    min={0}
                    step={10_000}
                    value={corpCreditsDraft.tdsReceivable26AS}
                    onChange={(e) =>
                      setCorpCreditsDraft((prev) => ({
                        ...prev,
                        tdsReceivable26AS: Math.max(0, Number(e.target.value) || 0),
                      }))
                    }
                    className="w-full rounded-xl border border-black/15 bg-white px-3 py-2 text-sm font-mono-num text-[#141316]"
                  />
                </div>
              </div>
              <div className="mt-4 flex items-center justify-end gap-3">
                {savedTag === 'corpCredits' && (
                  <span className="inline-flex items-center gap-1 text-xs font-semibold text-emerald-800">
                    <Check className="w-4 h-4" />
                    Corporate Credits Saved
                  </span>
                )}
                <button
                  type="button"
                  disabled={savingCorpSummary || !selectedOrganization || !hasCorporateConsent || !canEditCorporateTaxInputs}
                  onClick={() => void handleSaveCorporateSummaryPatch(corpCreditsDraft, 'corpCredits')}
                  className="inline-flex items-center gap-1.5 rounded-full glass-pill-active px-4 py-2 text-xs font-semibold text-white cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed"
                >
                  {savingCorpSummary ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Save className="w-3.5 h-3.5" />}
                  {savingCorpSummary ? 'Saving…' : 'Save Advance Tax & 26AS'}
                </button>
              </div>
            </div>
          </div>
        )}

        {activeTab === 'deductions' && (
          <div className="space-y-6">
            <div className="glass-card rounded-3xl p-5 sm:p-6 overflow-x-auto">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 mb-4">
                <div>
                  <h2 className="text-base font-bold text-[#141316] font-display">
                    Quarterly GST Reconciliation (GSTR-1 Output vs GSTR-2B ITC)
                  </h2>
                  <p className="text-xs text-[#524C48]">GSTIN {state.corporate.gstin}</p>
                </div>
                <span className="text-xs font-mono-num font-bold text-[#B46927]">
                  {corporateTaxSummary
                    ? `Net GST Cash Payable: ${formatINR(corporateTaxSummary.gstSummary.netGstPayable)}`
                    : `GST calculation unavailable (${selectedTaxYear})`}
                </span>
              </div>

              <table className="w-full text-left border-collapse text-xs sm:text-sm">
                <thead>
                  <tr className="border-b border-black/10 text-[#6B625B] font-semibold">
                    <th className="py-2.5 pr-4">Quarter</th>
                    <th className="py-2.5 px-3 text-right">Output GST (GSTR-1)</th>
                    <th className="py-2.5 px-3 text-right">Input Tax Credit (2B)</th>
                    <th className="py-2.5 px-3 text-right">Net GST Cash</th>
                    <th className="py-2.5 px-3">Filing Status</th>
                    <th className="py-2.5 pl-3 text-right">Save</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-black/8">
                  {gstDrafts.map((q, idx) => {
                    const code = normalizeQuarterCodeForBackend(q.quarter);
                    const isSavedInDb = state.corporate.gstQuarters.some(
                      (saved) => normalizeQuarterCodeForBackend(saved.quarter) === code
                    );
                    const rowBusy = savingQuarter === code;
                    return (
                      <tr key={q.quarter}>
                        <td className="py-3 pr-4 font-semibold text-[#141316] whitespace-nowrap">
                          <div>{q.quarter}</div>
                          {!isSavedInDb && (
                            <span className="text-[10px] font-normal text-[#6B625B]">Not saved yet</span>
                          )}
                        </td>
                        <td className="py-3 px-2 text-right">
                          <input
                            type="number"
                            min={0}
                            step={5_000}
                            value={q.outputGst}
                            onChange={(e) => {
                              const nextVal = Math.max(0, Number(e.target.value) || 0);
                              setGstDrafts((prev) =>
                                prev.map((row, i) => (i === idx ? { ...row, outputGst: nextVal } : row))
                              );
                            }}
                            className="w-28 rounded-lg border border-black/15 bg-white px-2.5 py-1.5 text-right text-xs font-mono-num text-[#141316]"
                          />
                        </td>
                        <td className="py-3 px-2 text-right">
                          <input
                            type="number"
                            min={0}
                            step={5_000}
                            value={q.inputTaxCredit}
                            onChange={(e) => {
                              const nextVal = Math.max(0, Number(e.target.value) || 0);
                              setGstDrafts((prev) =>
                                prev.map((row, i) =>
                                  i === idx ? { ...row, inputTaxCredit: nextVal } : row
                                )
                              );
                            }}
                            className="w-28 rounded-lg border border-black/15 bg-white px-2.5 py-1.5 text-right text-xs font-mono-num text-emerald-800"
                          />
                        </td>
                        <td className="py-3 px-3 text-right font-mono-num font-bold text-[#141316] whitespace-nowrap">
                          {formatINR(Math.max(0, q.outputGst - q.inputTaxCredit))}
                        </td>
                        <td className="py-3 px-2">
                          <select
                            value={q.filedStatus}
                            onChange={(e) => {
                              const val = e.target.value as CorporateGstQuarter['filedStatus'];
                              setGstDrafts((prev) =>
                                prev.map((row, i) => (i === idx ? { ...row, filedStatus: val } : row))
                              );
                            }}
                            className="rounded-lg border border-black/15 bg-white px-2.5 py-1.5 text-xs text-[#141316]"
                          >
                            <option value="Filed (GSTR-3B)">Filed (GSTR-3B)</option>
                            <option value="Due Next Month">Due Next Month</option>
                            <option value="Reconciling">Reconciling</option>
                          </select>
                        </td>
                        <td className="py-3 pl-3 text-right whitespace-nowrap">
                          <button
                            type="button"
                            disabled={rowBusy || !selectedOrganization || !hasCorporateConsent || !canEditCorporateTaxInputs}
                            onClick={() => void handleSaveGstQuarter(q)}
                            className="inline-flex items-center gap-1 rounded-full glass-pill-active px-3 py-1.5 text-[11px] font-semibold text-white cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed"
                          >
                            {rowBusy ? (
                              <Loader2 className="w-3 h-3 animate-spin" />
                            ) : savedTag === `gst-${code}` ? (
                              <Check className="w-3 h-3" />
                            ) : (
                              <Save className="w-3 h-3" />
                            )}
                            {rowBusy ? 'Saving' : savedTag === `gst-${code}` ? 'Saved' : 'Save'}
                          </button>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>

            <div className="glass-card rounded-3xl p-5 sm:p-6">
              <h3 className="text-base font-bold text-[#141316] font-display mb-3">
                Monthly Payroll TDS u/s 192 &amp; Form 24Q Summary
              </h3>
              {corporateTaxSummary ? (
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 text-xs">
                  <div className="rounded-2xl bg-white/85 border border-black/10 p-4">
                    <p className="text-[#6B625B]">Monthly Challan 281 Deposit</p>
                    <p className="mt-1 text-lg font-bold font-mono-num text-[#141316]">
                      {formatINR(corporateTaxSummary.monthlyTds192)}
                    </p>
                  </div>
                  <div className="rounded-2xl bg-white/85 border border-black/10 p-4">
                    <p className="text-[#6B625B]">Annualized Employee TDS 192</p>
                    <p className="mt-1 text-lg font-bold font-mono-num text-[#B46927]">
                      {formatINR(corporateTaxSummary.monthlyTds192 * 12)}
                    </p>
                  </div>
                  <div className="rounded-2xl bg-white/85 border border-black/10 p-4">
                    <p className="text-[#6B625B]">Covered Employees (TAN {state.corporate.tan})</p>
                    <p className="mt-1 text-lg font-bold font-mono-num text-[#141316]">
                      {corporateTaxSummary.totalHeadcount} Staff
                    </p>
                  </div>
                </div>
              ) : (
                <TaxCalculationStatusNotice
                  compact
                  status={effectiveCalcStatus}
                  selectedTaxYear={selectedTaxYear}
                  persona="corporate"
                  error={effectiveCalcError}
                  title="Payroll TDS Computation Unavailable"
                  canEditOrgConsent={canEditCorporateTaxInputs}
                  onGrantConsent={handleGrantCalcConsent}
                  onSelectYear={(fy) => void setFinancialYear(fy)}
                  onRetry={refreshCalculations}
                />
              )}
            </div>
          </div>
        )}

        {activeTab === 'itr' &&
          renderItrDocumentsTab({
            itrTitle: 'ITR-6 & ROC Statutory Checklist',
            uploadTitle: 'Tax Audit Form 3CD / Form 26AS / GSTR-9 Upload',
            uploadHint: `Upload Corporate Audit Report Form 3CD or 26AS PDF/JSON for ${state.selectedFY} (max 10 MB).`,
            reconcileTitle: 'Corporate Form 26AS & Advance Tax Reconciliation',
            reconcileRows: [
              { label: 'Corporate Advance Tax Paid (Challan 280)', value: formatINR(state.corporate.advanceTaxPaidCorporate) },
              { label: 'Client TDS Receivable in 26AS', value: formatINR(state.corporate.tdsReceivable26AS) },
              {
                label: 'GSTR-2B Input Tax Credit Claimed',
                value: corporateTaxSummary
                  ? formatINR(corporateTaxSummary.gstSummary.totalInputCredit)
                  : `Unavailable (${selectedTaxYear})`,
              },
            ],
            reconcileTotalLabel: 'Total Direct Tax Credits Matched',
            reconcileTotalValue: corporateTaxSummary
              ? formatINR(corporateTaxSummary.totalCreditsAndAdvance)
              : 'Unavailable',
          })}
      </div>
    );
  }

  // =========================================================================
  // PERSONAL · SALARIED INDIVIDUAL TAX & ITR WORKSPACE
  // =========================================================================
  const activeRegimeData = taxComparison
    ? state.profile.preferredRegime === 'new'
      ? taxComparison.newRegime
      : taxComparison.oldRegime
    : null;

  const parentsLimit80D = deductionsDraft.parentsAreSeniorCitizens ? 50_000 : 25_000;
  const marginalRate = taxComparison
    ? Math.max(0.2, taxComparison.oldRegime.marginalSlabRate / 100)
    : null;

  const deductionBuckets = [
    {
      key: 'section80C' as const,
      title: 'Section 80C (EPF, PPF, ELSS, LIC, Tax-Saver FD)',
      limit: 1_50_000,
      invested: deductionsDraft.section80C,
      note: 'Old Regime only · Combined ceiling ₹1,50,000',
    },
    {
      key: 'section80DSelf' as const,
      title: 'Section 80D — Health Insurance (Self & Family)',
      limit: 25_000,
      invested: deductionsDraft.section80DSelf,
      note: 'Old Regime only · Up to ₹25,000 (< 60 yrs)',
    },
    {
      key: 'section80DParents' as const,
      title: `Section 80D — Parents Health (${
        deductionsDraft.parentsAreSeniorCitizens ? 'Senior Citizens' : 'Below 60'
      })`,
      limit: parentsLimit80D,
      invested: deductionsDraft.section80DParents,
      note: `Old Regime only · Ceiling ₹${parentsLimit80D.toLocaleString('en-IN')}`,
    },
    {
      key: 'section80CCD1B' as const,
      title: 'Section 80CCD(1B) — Additional NPS Tier-1',
      limit: 50_000,
      invested: deductionsDraft.section80CCD1B,
      note: 'Old Regime only · Over & above ₹1.5L 80C limit',
    },
    {
      key: 'homeLoanInterest24b' as const,
      title: 'Section 24(b) — Home Loan Interest (Self-Occupied)',
      limit: 2_00_000,
      invested: deductionsDraft.homeLoanInterest24b,
      note: 'Old Regime only · Max ₹2,00,000 per FY',
    },
    {
      key: 'otherDeductions80TTA_80G' as const,
      title: 'Other Deductions (80TTA Savings Interest / 80G)',
      limit: 50_000,
      invested: deductionsDraft.otherDeductions80TTA_80G,
      note: 'Old Regime only · 80TTA capped at ₹10,000',
    },
  ];

  const handleExportComputation = () => {
    if (!taxComparison) return;
    downloadCSV(
      `TaxSphere_Tax_Computation_${state.selectedFY.replace(/\s+/g, '_')}.csv`,
      ['Particulars', 'Old Tax Regime (INR)', 'New Tax Regime (INR)'],
      [
        ['Gross Annual Income', taxComparison.oldRegime.grossAnnualIncome, taxComparison.newRegime.grossAnnualIncome],
        ['Standard Deduction', taxComparison.oldRegime.standardDeduction, taxComparison.newRegime.standardDeduction],
        ['Exemptions (HRA + LTA + PT)', taxComparison.oldRegime.exemptionsTotal, 0],
        ['Chapter VI-A Deductions', taxComparison.oldRegime.chapterVIADeductions, 0],
        ['Net Taxable Income', taxComparison.oldRegime.taxableIncome, taxComparison.newRegime.taxableIncome],
        ['Base Income Tax', taxComparison.oldRegime.baseTaxBeforeRebate, taxComparison.newRegime.baseTaxBeforeRebate],
        [
          'Section 87A Rebate & Relief',
          taxComparison.oldRegime.rebate87A,
          taxComparison.newRegime.rebate87A + taxComparison.newRegime.marginalRelief,
        ],
        ['Surcharge', taxComparison.oldRegime.surcharge, taxComparison.newRegime.surcharge],
        ['Health & Education Cess (4%)', taxComparison.oldRegime.healthEducationCess, taxComparison.newRegime.healthEducationCess],
        ['Total Estimated Tax Liability', taxComparison.oldRegime.totalTaxLiability, taxComparison.newRegime.totalTaxLiability],
        ['TDS Deducted (Annual)', taxComparison.tdsDeductedAnnual, taxComparison.tdsDeductedAnnual],
        ['Advance & Self-Assessment Tax', taxComparison.advanceAndSelfTaxPaid, taxComparison.advanceAndSelfTaxPaid],
      ]
    );
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col md:flex-row md:items-end justify-between gap-4">
        <div className="flex items-start gap-4">
          <span className="font-condensed text-5xl font-bold leading-none text-white/95 select-none">
            01A
          </span>
          <div>
            <p className="text-xs font-medium text-white/75">
              Deterministic Indian Tax Engine · {selectedTaxYear} ({selectedAssessmentYear ?? 'Unsupported AY'})
            </p>
            <h1 className="mt-1 text-2xl sm:text-3xl font-bold text-white font-display">
              Tax Management &amp; ITR Preparation
            </h1>
            <p className="mt-1 text-sm text-white/80">
              Compare Old vs New regimes using financial-year-specific Indian slabs, track deductions, and prepare your ITR.
            </p>
          </div>
        </div>

        <div className="flex items-center gap-2 flex-wrap">
          <button
            type="button"
            disabled={!taxComparison}
            onClick={handleExportComputation}
            className="inline-flex items-center gap-1.5 rounded-full glass-pill-light px-3.5 py-2 text-xs font-semibold cursor-pointer whitespace-nowrap disabled:opacity-50 disabled:cursor-not-allowed"
          >
            <Download className="w-3.5 h-3.5" />
            Export Computation CSV
          </button>
          <button
            type="button"
            onClick={() =>
              openAiDrawer(
                `Explain my ${state.selectedFY} Old vs New tax comparison and suggest legal tax-saving opportunities based on my verified figures.`
              )
            }
            className="inline-flex items-center gap-1.5 rounded-full glass-pill-active px-4 py-2 text-xs font-semibold text-white hover:opacity-95 cursor-pointer whitespace-nowrap"
          >
            <Bot className="w-3.5 h-3.5" />
            Ask AI Tax Advisor
          </button>
        </div>
      </div>

      <TaxInputsAccessBanner
        actionError={actionError}
        onDismissActionError={() => setActionError(null)}
      />

      <div className="flex items-center gap-1 p-1 rounded-full glass-nav w-fit flex-wrap">
        {[
          { id: 'overview' as const, label: 'Tax Overview & Regime Comparison' },
          { id: 'deductions' as const, label: 'Tax-Saving Deductions' },
          { id: 'itr' as const, label: 'ITR Preparation & Form 16' },
        ].map((tab) => (
          <button
            key={tab.id}
            type="button"
            onClick={() => setActiveTab(tab.id)}
            className={`px-4 py-2 rounded-full text-xs font-semibold transition-colors cursor-pointer whitespace-nowrap ${
              activeTab === tab.id
                ? 'glass-pill-active text-white'
                : 'text-[#3E3936] hover:bg-black/5'
            }`}
          >
            {tab.label}
          </button>
        ))}
      </div>

      {activeTab === 'overview' && (
        <div className="space-y-6">
          {taxComparison && activeRegimeData ? (
            <>
              <div className="glass-card-lavender rounded-3xl p-5 sm:p-6 flex flex-col md:flex-row md:items-center justify-between gap-4">
                <div className="flex items-start gap-3.5">
                  <div className="w-11 h-11 rounded-2xl glass-pill-active text-white flex items-center justify-center shrink-0">
                    <Scale className="w-5 h-5" />
                  </div>
                  <div>
                    <p className="text-xs font-semibold text-[#524C48]">
                      Recommended Regime for {state.selectedFY}
                      {calculationMetadata ? ` · ${calculationMetadata.ruleVersion} (${calculationMetadata.assessmentYear})` : ''}
                      {calculationIsStale ? ' · Recalculating…' : ''}
                    </p>
                    <h2 className="text-lg font-bold text-[#141316] font-display mt-0.5">
                      {taxComparison.recommendedRegime === 'new'
                        ? 'New Tax Regime (u/s 115BAC)'
                        : 'Old Tax Regime (With Deductions)'}{' '}
                      saves you {formatINR(taxComparison.savingsAmount)}
                    </h2>
                    <p className="text-xs text-[#524C48] mt-1">
                      Computed deterministically from your salary ({formatINR(activeRegimeData.grossAnnualIncome)}), HRA exemption ({formatINR(taxComparison.hraExemption)}), and Chapter VI-A deductions ({formatINR(taxComparison.oldRegime.chapterVIADeductions)}).
                    </p>
                  </div>
                </div>

                <div className="flex items-center gap-2 shrink-0">
                  <span className="text-xs text-[#524C48]">Active selection:</span>
                  <div className="flex items-center p-1 bg-white/85 rounded-full border border-black/10">
                    <button
                      type="button"
                      onClick={() => updateProfile({ preferredRegime: 'new' })}
                      className={`px-3 py-1 rounded-full text-xs font-semibold cursor-pointer ${
                        state.profile.preferredRegime === 'new'
                          ? 'bg-[#141316] text-white'
                          : 'text-[#524C48]'
                      }`}
                    >
                      New
                    </button>
                    <button
                      type="button"
                      onClick={() => updateProfile({ preferredRegime: 'old' })}
                      className={`px-3 py-1 rounded-full text-xs font-semibold cursor-pointer ${
                        state.profile.preferredRegime === 'old'
                          ? 'bg-[#141316] text-white'
                          : 'text-[#524C48]'
                      }`}
                    >
                      Old
                    </button>
                  </div>
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
                <div className="glass-card rounded-2xl p-5">
                  <p className="text-xs text-[#524C48]">Gross Annual Income</p>
                  <p className="mt-1.5 text-xl font-bold font-mono-num text-[#141316]">
                    {formatINR(activeRegimeData.grossAnnualIncome)}
                  </p>
                  <p className="text-[11px] text-[#6B625B] mt-1">
                    Taxable ({state.profile.preferredRegime === 'new' ? 'New' : 'Old'}):{' '}
                    {formatINR(activeRegimeData.taxableIncome)}
                  </p>
                </div>
                <div className="glass-card rounded-2xl p-5">
                  <p className="text-xs text-[#524C48]">Estimated Tax Liability</p>
                  <p className="mt-1.5 text-xl font-bold font-mono-num text-[#141316]">
                    {formatINR(taxComparison.activeRegimeLiability)}
                  </p>
                  <p className="text-[11px] text-[#6B625B] mt-1 font-mono-num">
                    Effective rate: {activeRegimeData.effectiveTaxRate.toFixed(2)}% (incl. 4% cess)
                  </p>
                </div>
                <div className="glass-card rounded-2xl p-5">
                  <p className="text-xs text-[#524C48]">TDS + Advance Tax Paid</p>
                  <p className="mt-1.5 text-xl font-bold font-mono-num text-[#141316]">
                    {formatINR(taxComparison.totalTaxPaidSoFar)}
                  </p>
                  <p className="text-[11px] text-[#6B625B] mt-1 font-mono-num">
                    TDS {formatINR(taxComparison.tdsDeductedAnnual)} · Adv {formatINR(taxComparison.advanceAndSelfTaxPaid)}
                  </p>
                </div>
                <div className="glass-card rounded-2xl p-5">
                  <p className="text-xs text-[#524C48]">
                    {taxComparison.netTaxPayableOrRefund >= 0 ? 'Remaining Tax Payable' : 'Estimated Tax Refund'}
                  </p>
                  <p
                    className={`mt-1.5 text-xl font-bold font-mono-num ${
                      taxComparison.netTaxPayableOrRefund > 0 ? 'text-amber-800' : 'text-emerald-800'
                    }`}
                  >
                    {formatINR(Math.abs(taxComparison.netTaxPayableOrRefund))}
                  </p>
                  <p className="text-[11px] text-[#6B625B] mt-1">
                    {taxComparison.netTaxPayableOrRefund > 0
                      ? 'Pay via Challan 280 before 31 Mar / ITR filing'
                      : 'Eligible for direct credit after e-Verification'}
                  </p>
                </div>
              </div>

              <div className="glass-card rounded-3xl p-5 sm:p-6 overflow-x-auto">
                <h3 className="text-base font-bold text-[#141316] font-display mb-4">
                  Old vs New Tax Regime Breakdown ({state.selectedFY})
                </h3>
                <table className="w-full text-left border-collapse text-sm">
                  <thead>
                    <tr className="border-b border-black/10 text-xs font-semibold text-[#6B625B]">
                      <th className="py-3 pr-4">Computation Component</th>
                      <th className="py-3 px-4 text-right">
                        New Tax Regime {taxComparison.recommendedRegime === 'new' && '★ Recommended'}
                      </th>
                      <th className="py-3 pl-4 text-right">
                        Old Tax Regime {taxComparison.recommendedRegime === 'old' && '★ Recommended'}
                      </th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-black/8">
                    {[
                      {
                        label: 'Gross Annual Income (Salary + Bonus + Other)',
                        newVal: taxComparison.newRegime.grossAnnualIncome,
                        oldVal: taxComparison.oldRegime.grossAnnualIncome,
                      },
                      {
                        label: 'Less: Standard Deduction u/s 16(ia)',
                        newVal: -taxComparison.newRegime.standardDeduction,
                        oldVal: -taxComparison.oldRegime.standardDeduction,
                      },
                      {
                        label: 'Less: Exemptions (HRA u/s 10(13A), LTA, Prof. Tax)',
                        newVal: 0,
                        oldVal: -taxComparison.oldRegime.exemptionsTotal,
                      },
                      {
                        label: 'Less: Chapter VI-A & Sec 24(b) Deductions',
                        newVal: 0,
                        oldVal: -taxComparison.oldRegime.chapterVIADeductions,
                      },
                      {
                        label: 'Net Taxable Income',
                        newVal: taxComparison.newRegime.taxableIncome,
                        oldVal: taxComparison.oldRegime.taxableIncome,
                        bold: true,
                      },
                      {
                        label: 'Income Tax on Slabs',
                        newVal: taxComparison.newRegime.baseTaxBeforeRebate,
                        oldVal: taxComparison.oldRegime.baseTaxBeforeRebate,
                      },
                      {
                        label: 'Less: Section 87A Rebate & Marginal Relief',
                        newVal: -(taxComparison.newRegime.rebate87A + taxComparison.newRegime.marginalRelief),
                        oldVal: -taxComparison.oldRegime.rebate87A,
                      },
                      {
                        label: 'Add: Surcharge (if applicable)',
                        newVal: taxComparison.newRegime.surcharge,
                        oldVal: taxComparison.oldRegime.surcharge,
                      },
                      {
                        label: 'Add: Health & Education Cess (4%)',
                        newVal: taxComparison.newRegime.healthEducationCess,
                        oldVal: taxComparison.oldRegime.healthEducationCess,
                      },
                      {
                        label: 'Total Estimated Tax Liability',
                        newVal: taxComparison.newRegime.totalTaxLiability,
                        oldVal: taxComparison.oldRegime.totalTaxLiability,
                        highlight: true,
                      },
                    ].map((row) => (
                      <tr
                        key={row.label}
                        className={row.highlight ? 'bg-black/[0.04] font-bold' : row.bold ? 'font-semibold' : ''}
                      >
                        <td className="py-3 pr-4 text-[#141316]">{row.label}</td>
                        <td className="py-3 px-4 text-right font-mono-num text-[#141316]">
                          {row.newVal < 0 ? `− ${formatINR(Math.abs(row.newVal))}` : formatINR(row.newVal)}
                        </td>
                        <td className="py-3 pl-4 text-right font-mono-num text-[#141316]">
                          {row.oldVal < 0 ? `− ${formatINR(Math.abs(row.oldVal))}` : formatINR(row.oldVal)}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>

                <div className="mt-6 pt-5 border-t border-black/10">
                  <h4 className="text-xs font-bold text-[#3E3936] mb-3">
                    Slab-by-Slab Tax Calculation ({activeRegimeData.label})
                  </h4>
                  <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
                    {activeRegimeData.slabBreakdown.map((slab) => (
                      <div
                        key={slab.rangeLabel}
                        className="rounded-2xl bg-white/80 border border-black/10 p-3.5 text-xs"
                      >
                        <div className="flex items-center justify-between">
                          <span className="font-semibold text-[#141316]">{slab.rangeLabel}</span>
                          <span className="font-mono-num font-bold text-[#B46927]">{slab.ratePercent}%</span>
                        </div>
                        <p className="text-[#6B625B] mt-1 font-mono-num">
                          Income: {formatINR(slab.taxableAmount)}
                        </p>
                        <p className="text-[#141316] font-semibold mt-0.5 font-mono-num">
                          Tax: {formatINR(slab.taxAmount)}
                        </p>
                      </div>
                    ))}
                  </div>
                </div>
              </div>
            </>
          ) : (
            <TaxCalculationStatusNotice
              status={effectiveCalcStatus}
              selectedTaxYear={selectedTaxYear}
              persona="individual"
              error={effectiveCalcError}
              title="Old vs New Regime Comparison Unavailable"
              onGrantConsent={handleGrantCalcConsent}
              onSelectYear={(fy) => void setFinancialYear(fy)}
              onRetry={refreshCalculations}
            />
          )}
        </div>
      )}

      {activeTab === 'deductions' && (
        <div className="space-y-6">
          <div className="glass-card rounded-3xl p-5 sm:p-6">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 mb-5">
              <div>
                <h2 className="text-base font-bold text-[#141316] font-display">
                  Tax-Saving Deductions &amp; Exemptions Tracker
                </h2>
                <p className="text-xs text-[#524C48] mt-0.5">
                  {deductionsInitialized
                    ? `Saved in PostgreSQL for ${selectedTaxYear}. Edit amounts and click Save Deductions to persist.`
                    : `No deductions saved in PostgreSQL for ${selectedTaxYear} yet.`}
                </p>
              </div>
              <label className="inline-flex items-center gap-2 text-xs font-medium text-[#2C2826] cursor-pointer">
                <input
                  type="checkbox"
                  checked={deductionsDraft.parentsAreSeniorCitizens}
                  onChange={(e) =>
                    setDeductionsDraft((prev) => ({
                      ...prev,
                      parentsAreSeniorCitizens: e.target.checked,
                    }))
                  }
                  className="rounded border-black/30 text-[#141316]"
                />
                <span>Parents are Senior Citizens (60+ yrs — ₹50,000 u/s 80D)</span>
              </label>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              {deductionBuckets.map((bucket) => {
                const utilized = Math.min(bucket.limit, bucket.invested);
                const remaining = Math.max(0, bucket.limit - bucket.invested);
                const pct = Math.min(100, Math.round((utilized / bucket.limit) * 100));
                const potentialTaxSaving =
                  marginalRate !== null ? Math.round(remaining * marginalRate * 1.04) : null;

                return (
                  <div
                    key={bucket.key}
                    className="rounded-2xl bg-white/80 border border-black/10 p-4 space-y-3"
                  >
                    <div className="flex items-start justify-between gap-2">
                      <div>
                        <p className="text-sm font-bold text-[#141316]">{bucket.title}</p>
                        <p className="text-[11px] text-[#6B625B] mt-0.5">{bucket.note}</p>
                      </div>
                      <span className="text-xs font-mono-num font-bold text-[#141316] shrink-0">
                        {pct}% used
                      </span>
                    </div>

                    <div className="w-full h-2 rounded-full bg-black/10 overflow-hidden">
                      <div
                        className="h-full rounded-full bg-[#141316] transition-all duration-300"
                        style={{ width: `${pct}%` }}
                      />
                    </div>

                    <div className="grid grid-cols-3 gap-2 text-xs items-end">
                      <div>
                        <label className="block text-[11px] text-[#6B625B] mb-1">Invested (₹)</label>
                        <input
                          type="number"
                          min={0}
                          step={500}
                          value={bucket.invested}
                          onChange={(e) =>
                            setDeductionsDraft((prev) => ({
                              ...prev,
                              [bucket.key]: Math.max(0, Number(e.target.value) || 0),
                            }))
                          }
                          className="w-full rounded-lg border border-black/15 bg-white px-2.5 py-1.5 text-xs font-mono-num font-semibold text-[#141316]"
                        />
                      </div>
                      <div>
                        <span className="block text-[11px] text-[#6B625B]">Remaining Limit</span>
                        <span className="font-mono-num font-semibold text-[#141316] block py-1.5">
                          {formatINR(remaining)}
                        </span>
                      </div>
                      <div>
                        <span className="block text-[11px] text-[#6B625B]">Potential Saving</span>
                        <span className="font-mono-num font-semibold text-emerald-800 block py-1.5">
                          {remaining === 0
                            ? 'Maxed'
                            : potentialTaxSaving !== null
                            ? formatINR(potentialTaxSaving)
                            : 'Unavailable'}
                        </span>
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>

            <div className="mt-5 pt-5 border-t border-black/10 grid grid-cols-1 md:grid-cols-3 gap-4">
              <div className="rounded-2xl bg-[#F5EDE1] border border-black/10 p-4">
                <p className="text-xs font-semibold text-[#141316]">HRA Exemption u/s 10(13A)</p>
                {taxComparison ? (
                  <>
                    <p className="mt-1 text-lg font-bold font-mono-num text-[#141316]">
                      {formatINR(taxComparison.hraExemption)}
                    </p>
                    <p className="text-[11px] text-[#524C48] mt-0.5">
                      Computed from monthly rent {formatINR(state.salary.monthlyRentPaid)} &amp; Basic{' '}
                      {formatINR(state.salary.basicMonthly)}.
                    </p>
                  </>
                ) : (
                  <>
                    <p className="mt-1 text-base font-bold text-amber-800">
                      {effectiveCalcStatus === 'loading' ? 'Computing…' : 'Unavailable'}
                    </p>
                    <p className="text-[11px] text-amber-900 mt-0.5">
                      {effectiveCalcStatus === 'unsupported_year'
                        ? `Unsupported financial year (${selectedTaxYear})`
                        : `Calculation unavailable (${selectedTaxYear})`}
                    </p>
                  </>
                )}
              </div>
              <div className="rounded-2xl bg-white/80 border border-black/10 p-4">
                <label className="block text-xs font-semibold text-[#3E3936] mb-1">
                  Advance Tax Paid (Challan 280 ₹)
                </label>
                <input
                  type="number"
                  min={0}
                  step={500}
                  value={deductionsDraft.advanceTaxPaid}
                  onChange={(e) =>
                    setDeductionsDraft((prev) => ({
                      ...prev,
                      advanceTaxPaid: Math.max(0, Number(e.target.value) || 0),
                    }))
                  }
                  className="w-full rounded-xl border border-black/15 bg-white px-3 py-1.5 text-sm font-mono-num"
                />
              </div>
              <div className="rounded-2xl bg-white/80 border border-black/10 p-4">
                <label className="block text-xs font-semibold text-[#3E3936] mb-1">
                  Self-Assessment Tax Paid (₹)
                </label>
                <input
                  type="number"
                  min={0}
                  step={500}
                  value={deductionsDraft.selfAssessmentTaxPaid}
                  onChange={(e) =>
                    setDeductionsDraft((prev) => ({
                      ...prev,
                      selfAssessmentTaxPaid: Math.max(0, Number(e.target.value) || 0),
                    }))
                  }
                  className="w-full rounded-xl border border-black/15 bg-white px-3 py-1.5 text-sm font-mono-num"
                />
              </div>
            </div>
            <div className="mt-5 pt-4 border-t border-black/10 flex items-center justify-end gap-3">
              {savedTag === 'deductions' && (
                <span className="inline-flex items-center gap-1 text-xs font-semibold text-emerald-800">
                  <Check className="w-4 h-4" />
                  Deductions Saved to PostgreSQL
                </span>
              )}
              <button
                type="button"
                disabled={savingDeductions || !hasPersonalAdvisoryConsent || !isSupportedTaxYear}
                onClick={() => void handleSaveDeductions()}
                className="inline-flex items-center gap-1.5 rounded-full glass-pill-active px-5 py-2.5 text-xs font-semibold text-white cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed"
              >
                {savingDeductions ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Save className="w-3.5 h-3.5" />}
                {savingDeductions ? 'Saving…' : 'Save Deductions to PostgreSQL'}
              </button>
            </div>
          </div>
        </div>
      )}

      {activeTab === 'itr' &&
        renderItrDocumentsTab({
          itrTitle: 'ITR Filing Checklist',
          uploadTitle: 'Form 16 Upload & Indexing',
          uploadHint: `Upload your Part A & Part B PDF or JSON for ${state.selectedFY} (max 10 MB).`,
          reconcileTitle: 'Form 26AS & AIS Information Tracker',
          reconcileRows: taxComparison
            ? [
                {
                  label: `Salary TDS u/s 192 (${state.profile.employerTan})`,
                  value: formatINR(taxComparison.tdsDeductedAnnual),
                },
                {
                  label: 'Interest & Dividend Reported in AIS (Demo)',
                  value: formatINR(state.salary.otherAnnualIncome),
                },
                {
                  label: 'Advance / Self-Assessment Tax (Challan 280)',
                  value: formatINR(taxComparison.advanceAndSelfTaxPaid),
                },
              ]
            : [
                {
                  label: 'Tax Credit Computation',
                  value: `Unavailable (${selectedTaxYear})`,
                },
              ],
          reconcileTotalLabel: 'Total Tax Credit Matched',
          reconcileTotalValue: taxComparison ? formatINR(taxComparison.totalTaxPaidSoFar) : 'Unavailable',
        })}
    </div>
  );
};
