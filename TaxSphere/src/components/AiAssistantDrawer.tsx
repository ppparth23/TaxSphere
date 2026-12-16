import React, { useEffect, useRef, useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import {
  AlertCircle,
  AlertTriangle,
  Bot,
  CheckSquare,
  Loader2,
  RefreshCw,
  Send,
  ShieldCheck,
  Sparkles,
  Square,
  X,
} from 'lucide-react';
import { useFinance } from '../context/FinanceContext';
import {
  type AiExplanationDto,
  BackendApiError,
  type IndividualCalculationOutputDto,
} from '../services/api';
import type { AccountPersona } from '../types/finance';
import type { CorporateTaxSummary, GigTaxSummary } from '../utils/indianTaxEngine';
import { formatINR } from '../utils/formatters';
import { SUPPORTED_FINANCIAL_YEARS } from '../utils/taxYear';
import { EASE_PREMIUM } from './MotionPrimitives';

const PROMPTS_BY_PERSONA: Record<AccountPersona, string[]> = {
  individual: [
    'Compare my Old vs New Tax Regime and explain why one saves more',
    'How do HRA exemptions and Chapter VI-A deductions affect my taxable income?',
    'Explain my annual TDS credits and remaining net tax payable or refund',
    'What is the difference between effective tax rate and slab rates for this FY?',
  ],
  gig: [
    'Explain how Section 44ADA (50% presumptive) lowers my tax vs actual expenses',
    'Am I approaching the ₹20 Lakh GST registration threshold?',
    'Explain my TDS credits u/s 194J / 194O and 15 March Advance Tax schedule',
    'Should I choose Old or New Regime alongside Section 44ADA?',
  ],
  corporate: [
    'Compare Section 115BAA vs Standard corporate tax for our taxable profit',
    'Review our quarterly GST Output vs Input Tax Credit (ITC) net payable',
    'Summarize our annual corporate tax credits, advance tax, and balance payable',
    'Explain how Section 115BAA effective rate is computed (base, surcharge, cess)',
  ],
};

export interface DeterministicAiSummaryCard {
  financialYear: string;
  assessmentYear: string;
  ruleVersion: string;
  engine: string;
  highlights: { label: string; value: string }[];
}

export interface AiDrawerMessage {
  role: 'user' | 'assistant';
  content: string;
  isGreeting?: boolean;
  workflow?: string;
  engine?: 'LOCAL_OLLAMA' | 'DETERMINISTIC_FALLBACK' | string;
  model?: string;
  fallbackUsed?: boolean;
  fallbackReason?: string | null;
  financialContextIncluded?: boolean;
  advisoryDisclaimer?: string;
  deterministicSummary?: DeterministicAiSummaryCard | null;
}

export function extractDeterministicSummaryForDrawer(
  response: AiExplanationDto<unknown>
): DeterministicAiSummaryCard | null {
  const envelope = response.deterministicResult;
  if (!envelope) return null;

  const { metadata, calculation } = envelope;
  const highlights: { label: string; value: string }[] = [];

  if (response.workflow === 'GIG') {
    const g = calculation as GigTaxSummary;
    highlights.push(
      { label: 'Annual Gross Receipts', value: formatINR(g.annualGrossReceipts) },
      { label: 'Active Taxable Profit', value: formatINR(g.activeTaxableProfit) },
      { label: 'New Regime Tax', value: formatINR(g.newRegimeTax) },
      { label: 'Old Regime Tax', value: formatINR(g.oldRegimeTax) },
      {
        label: 'Recommended Regime',
        value: g.recommendedRegime === 'new' ? 'New Regime' : 'Old Regime',
      },
      {
        label: g.netPayableOrRefund >= 0 ? 'Net Payable' : 'Estimated Refund',
        value: formatINR(Math.abs(g.netPayableOrRefund)),
      }
    );
  } else if (response.workflow === 'CORPORATE') {
    const c = calculation as CorporateTaxSummary;
    highlights.push(
      { label: 'Annual Revenue', value: formatINR(c.annualRevenue) },
      { label: 'Taxable Corporate Profit', value: formatINR(c.taxableCorporateProfit) },
      { label: 'Sec 115BAA Tax', value: formatINR(c.sec115BAA.totalTax) },
      { label: c.standardRegime.label, value: formatINR(c.standardRegime.totalTax) },
      {
        label: 'Recommended Section',
        value: c.recommendedSection === '115BAA' ? 'Section 115BAA' : c.standardRegime.label,
      },
      { label: 'Net GST Payable', value: formatINR(c.gstSummary.netGstPayable) }
    );
  } else {
    const ind = calculation as IndividualCalculationOutputDto;
    const cmp = ind.comparison;
    highlights.push(
      { label: 'Gross Annual Income', value: formatINR(cmp.newRegime.grossAnnualIncome) },
      { label: 'New Regime Tax', value: formatINR(cmp.newRegime.totalTaxLiability) },
      { label: 'Old Regime Tax', value: formatINR(cmp.oldRegime.totalTaxLiability) },
      {
        label: 'Recommended Regime',
        value: `${cmp.recommendedRegime === 'new' ? 'New' : 'Old'} (saves ${formatINR(cmp.savingsAmount)})`,
      },
      {
        label: cmp.netTaxPayableOrRefund >= 0 ? 'Net Payable' : 'Estimated Refund',
        value: formatINR(Math.abs(cmp.netTaxPayableOrRefund)),
      }
    );
  }

  return {
    financialYear: metadata.financialYear,
    assessmentYear: metadata.assessmentYear,
    ruleVersion: metadata.ruleVersion,
    engine: metadata.engine,
    highlights,
  };
}

export const AiAssistantDrawer: React.FC = () => {
  const {
    state,
    selectedTaxYear,
    isSupportedTaxYear,
    setFinancialYear,
    isAiDrawerOpen,
    closeAiDrawer,
    aiInitialPrompt,
    aiStatus,
    isLoadingAiStatus,
    aiStatusError,
    refreshAiStatus,
    askTaxAi,
    hasPersonalAdvisoryConsent,
    hasGigProcessingConsent,
    hasCorporateConsent,
    hasAiFinancialContextConsent,
    selectedOrganization,
    canEditCorporateTaxInputs,
    grantUserConsent,
    grantOrganizationConsent,
  } = useFinance();

  const firstName = (state.profile.fullName || 'User').split(' ')[0];
  const greetingForPersona = () =>
    state.persona === 'corporate'
      ? `Hello ${firstName} — I'm connected to TaxSphere's Spring Boot Corporate AI endpoint for ${selectedOrganization?.name || state.corporate.companyName || 'your organization'}. Deterministic tax figures come from PostgreSQL + the backend Node engine; narratives come from local Ollama (or fallback if unavailable).`
      : state.persona === 'gig'
      ? `Hello ${firstName} — I'm connected to TaxSphere's Spring Boot Gig AI endpoint for ${selectedTaxYear}. Ask about Section 44ADA vs Regular Books, GST thresholds, or advance tax.`
      : `Hello ${firstName} — I'm connected to TaxSphere's Spring Boot Individual AI endpoint for ${selectedTaxYear}. Deterministic figures come strictly from the backend rules engine.`;

  const [messages, setMessages] = useState<AiDrawerMessage[]>([
    { role: 'assistant', content: greetingForPersona(), isGreeting: true },
  ]);
  const [input, setInput] = useState('');
  const [includeContext, setIncludeContext] = useState(true);
  const [isLoading, setIsLoading] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [consentRequiredError, setConsentRequiredError] = useState<string | null>(null);
  const [consentBusy, setConsentBusy] = useState(false);
  const scrollEndRef = useRef<HTMLDivElement>(null);

  const hasModuleConsent =
    state.persona === 'corporate'
      ? hasCorporateConsent
      : state.persona === 'gig'
      ? hasGigProcessingConsent
      : hasPersonalAdvisoryConsent;

  const moduleConsentPurpose =
    state.persona === 'corporate'
      ? 'CORPORATE_RECONCILIATION'
      : state.persona === 'gig'
      ? 'GIG_TAX_PROCESSING'
      : 'PERSONAL_TAX_ADVISORY';

  useEffect(() => {
    setMessages([{ role: 'assistant', content: greetingForPersona(), isGreeting: true }]);
    setErrorMsg(null);
    setConsentRequiredError(null);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [state.persona, selectedTaxYear, selectedOrganization?.id]);

  useEffect(() => {
    scrollEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages, isLoading]);

  const handleGrantRequiredConsents = async () => {
    setConsentBusy(true);
    setErrorMsg(null);
    setConsentRequiredError(null);
    try {
      if (state.persona === 'corporate') {
        if (!selectedOrganization) {
          throw new Error('Create or select an organization first.');
        }
        if (!hasCorporateConsent) {
          await grantOrganizationConsent(
            selectedOrganization.id,
            'CORPORATE_RECONCILIATION',
            'Granted for AI tax explanations'
          );
        }
        if (!hasAiFinancialContextConsent) {
          await grantOrganizationConsent(
            selectedOrganization.id,
            'AI_FINANCIAL_CONTEXT',
            'Granted for local Ollama tax explanations'
          );
        }
      } else {
        if (!hasModuleConsent) {
          await grantUserConsent(moduleConsentPurpose, 'Granted for AI tax explanations');
        }
        if (!hasAiFinancialContextConsent) {
          await grantUserConsent('AI_FINANCIAL_CONTEXT', 'Granted for local Ollama tax explanations');
        }
      }
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Could not grant consent.');
    } finally {
      setConsentBusy(false);
    }
  };

  const sendMessage = async (textToSend: string) => {
    const trimmed = textToSend.trim();
    if (!trimmed || isLoading) return;

    setMessages((prev) => [...prev, { role: 'user', content: trimmed }]);
    setInput('');
    setErrorMsg(null);
    setConsentRequiredError(null);
    setIsLoading(true);

    try {
      const response = await askTaxAi({
        question: trimmed,
        includeFinancialContext: includeContext,
      });

      setMessages((prev) => [
        ...prev,
        {
          role: 'assistant',
          content: response.explanation,
          workflow: response.workflow,
          engine: response.engine,
          model: response.model,
          fallbackUsed: response.fallbackUsed,
          fallbackReason: response.fallbackReason,
          financialContextIncluded: response.financialContextIncluded,
          advisoryDisclaimer: response.advisoryDisclaimer,
          deterministicSummary: extractDeterministicSummaryForDrawer(response),
        },
      ]);
      void refreshAiStatus();
    } catch (err) {
      if (err instanceof BackendApiError && err.isConsentRequired) {
        setConsentRequiredError(err.message);
      } else {
        setErrorMsg(
          err instanceof Error
            ? err.message
            : 'Unable to reach backend AI explanation endpoint.'
        );
      }
    } finally {
      setIsLoading(false);
    }
  };

  useEffect(() => {
    if (isAiDrawerOpen && aiInitialPrompt) {
      void sendMessage(aiInitialPrompt);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isAiDrawerOpen, aiInitialPrompt]);

  const quickPrompts = PROMPTS_BY_PERSONA[state.persona];
  const needsContextConsent =
    includeContext && (!hasAiFinancialContextConsent || !hasModuleConsent);

  return (
    <AnimatePresence>
      {isAiDrawerOpen && (
        <motion.div
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={{ duration: 0.22 }}
          className="fixed inset-0 z-50 flex items-end sm:items-stretch sm:justify-end bg-black/50 backdrop-blur-md no-print"
          onClick={closeAiDrawer}
        >
          <motion.aside
            initial={{ opacity: 0, x: 44, y: 24 }}
            animate={{ opacity: 1, x: 0, y: 0 }}
            exit={{ opacity: 0, x: 36, y: 24 }}
            transition={{ duration: 0.3, ease: EASE_PREMIUM }}
            className="w-full sm:max-w-lg h-[90dvh] sm:h-full rounded-t-[30px] sm:rounded-none glass-card border-t sm:border-t-0 sm:border-l border-white/75 shadow-2xl flex flex-col overflow-hidden"
            onClick={(e) => e.stopPropagation()}
            aria-label="AI Tax Assistant"
          >
            {/* Mobile drag handle */}
            <div className="sm:hidden pt-2.5 flex justify-center bg-white/40">
              <span className="w-10 h-1 rounded-full bg-black/20" />
            </div>

            {/* Header */}
            <div className="px-5 sm:px-6 py-4 border-b border-black/10 bg-white/45 flex items-center justify-between gap-3">
              <div className="flex items-center gap-3 min-w-0">
                <div className="w-10 h-10 rounded-full glass-pill-active flex items-center justify-center text-[#F4D3A1] shrink-0">
                  <Bot className="w-5 h-5" />
                </div>
                <div className="min-w-0">
                  <h2 className="text-base font-bold text-[#141316] font-display truncate">
                    AI Tax Advisor
                  </h2>
                  <p className="text-xs text-[#524C48] truncate">
                    Spring Boot + Local Ollama · {selectedTaxYear}
                  </p>
                </div>
              </div>
              <div className="flex items-center gap-1.5 shrink-0">
                <motion.button
                  type="button"
                  whileTap={{ scale: 0.9 }}
                  onClick={() => {
                    setMessages([{ role: 'assistant', content: greetingForPersona(), isGreeting: true }]);
                    setErrorMsg(null);
                    setConsentRequiredError(null);
                  }}
                  title="Reset chat"
                  className="w-10 h-10 rounded-full flex items-center justify-center text-[#524C48] hover:text-[#141316] hover:bg-white/60 transition-colors cursor-pointer"
                >
                  <RefreshCw className="w-4 h-4" />
                </motion.button>
                <motion.button
                  type="button"
                  whileTap={{ scale: 0.9 }}
                  onClick={closeAiDrawer}
                  aria-label="Close AI assistant"
                  className="w-10 h-10 rounded-full flex items-center justify-center text-[#524C48] hover:text-[#141316] hover:bg-white/60 transition-colors cursor-pointer"
                >
                  <X className="w-4 h-4" />
                </motion.button>
              </div>
            </div>

            {/* Live Ollama Status Strip */}
            <div className="px-5 sm:px-6 py-2 bg-white/55 border-b border-black/8 flex items-center justify-between gap-2 text-[11px]">
              <div className="flex items-center gap-1.5 min-w-0">
                {isLoadingAiStatus ? (
                  <>
                    <Loader2 className="w-3.5 h-3.5 animate-spin text-[#B46927] shrink-0" />
                    <span className="text-[#524C48]">Checking local Ollama status…</span>
                  </>
                ) : aiStatusError ? (
                  <>
                    <AlertCircle className="w-3.5 h-3.5 text-rose-600 shrink-0" />
                    <span className="text-rose-800 truncate">{aiStatusError}</span>
                  </>
                ) : aiStatus ? (
                  aiStatus.mode === 'LIVE_OLLAMA' ? (
                    <>
                      <Sparkles className="w-3.5 h-3.5 text-emerald-700 shrink-0" />
                      <span className="font-semibold text-emerald-800 truncate">
                        Live Ollama ({aiStatus.model})
                      </span>
                    </>
                  ) : (
                    <>
                      <AlertTriangle className="w-3.5 h-3.5 text-amber-700 shrink-0" />
                      <span className="font-semibold text-amber-900 truncate">
                        Fallback Mode ({aiStatus.statusNote || 'Local Ollama unavailable'})
                      </span>
                    </>
                  )
                ) : (
                  <span className="text-[#6B645F]">Ollama status unverified</span>
                )}
              </div>
              <button
                type="button"
                onClick={() => void refreshAiStatus()}
                className="text-[11px] font-semibold text-[#141316] hover:underline cursor-pointer shrink-0"
              >
                Refresh Status
              </button>
            </div>

            {/* Context Privacy Toggle + Consent Check */}
            <div className="px-5 sm:px-6 py-2.5 bg-white/35 border-b border-black/8 space-y-2">
              <div className="flex items-center justify-between gap-3">
                <button
                  type="button"
                  onClick={() => setIncludeContext((v) => !v)}
                  className="flex items-center gap-2 text-xs font-semibold text-[#141316] cursor-pointer min-h-[32px]"
                >
                  {includeContext ? (
                    <CheckSquare className="w-4 h-4 text-[#141316]" />
                  ) : (
                    <Square className="w-4 h-4 text-[#6B645F]" />
                  )}
                  <span>Attach verified {selectedTaxYear} backend tax calculations</span>
                </button>
                <span className="text-[11px] text-[#524C48] flex items-center gap-1 shrink-0">
                  <ShieldCheck className="w-3.5 h-3.5 text-emerald-700" />
                  /api/v1/ai
                </span>
              </div>

              {includeContext && !isSupportedTaxYear && (
                <div className="rounded-xl bg-amber-50 border border-amber-300 px-3 py-2 text-[11px] text-amber-950 space-y-1.5">
                  <p className="font-semibold">
                    {selectedTaxYear} is unsupported for context-backed AI tax explanations.
                  </p>
                  <div className="flex flex-wrap items-center gap-1.5">
                    {SUPPORTED_FINANCIAL_YEARS.map((fy) => (
                      <button
                        key={fy}
                        type="button"
                        onClick={() => setFinancialYear(fy)}
                        className="rounded-full bg-white border border-amber-300 px-2 py-0.5 text-[10px] font-semibold text-amber-950 cursor-pointer"
                      >
                        Switch to {fy}
                      </button>
                    ))}
                    <button
                      type="button"
                      onClick={() => setIncludeContext(false)}
                      className="underline font-semibold text-amber-900 cursor-pointer ml-1"
                    >
                      Ask without financial data
                    </button>
                  </div>
                </div>
              )}

              {needsContextConsent && isSupportedTaxYear && (
                <div className="rounded-xl bg-amber-50 border border-amber-300 px-3 py-2 text-[11px] text-amber-950 flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                  <div>
                    <p className="font-semibold">
                      Consent Required: {!hasAiFinancialContextConsent ? 'AI_FINANCIAL_CONTEXT' : ''}{' '}
                      {!hasModuleConsent ? moduleConsentPurpose : ''}
                    </p>
                    <p className="text-amber-900">
                      Grant consent to include PostgreSQL tax calculations, or uncheck above for general Q&amp;A.
                    </p>
                  </div>
                  {(state.persona !== 'corporate' || canEditCorporateTaxInputs) && (
                    <button
                      type="button"
                      disabled={consentBusy || (state.persona === 'corporate' && !selectedOrganization)}
                      onClick={() => void handleGrantRequiredConsents()}
                      className="rounded-full glass-pill-active px-3 py-1 text-[11px] font-semibold text-white cursor-pointer disabled:opacity-50 shrink-0 self-start sm:self-auto"
                    >
                      {consentBusy ? 'Granting…' : 'Grant Consent'}
                    </button>
                  )}
                </div>
              )}
            </div>

            {/* Messages */}
            <div className="flex-1 overflow-y-auto px-5 sm:px-6 py-5 space-y-4">
              {messages.map((msg, idx) => (
                <motion.div
                  key={idx}
                  initial={{ opacity: 0, y: 10, scale: 0.98 }}
                  animate={{ opacity: 1, y: 0, scale: 1 }}
                  transition={{ duration: 0.22, ease: EASE_PREMIUM }}
                  className={`flex ${msg.role === 'user' ? 'justify-end' : 'justify-start'}`}
                >
                  {msg.role === 'user' ? (
                    <div className="max-w-[88%] rounded-2xl rounded-br-md glass-pill-active text-white px-4 py-3 text-sm leading-relaxed whitespace-pre-wrap shadow-md">
                      {msg.content}
                    </div>
                  ) : (
                    <div className="max-w-[94%] space-y-2.5">
                      {/* Engine / Fallback Provenance Banner (Never mask fallback as live AI) */}
                      {!msg.isGreeting && msg.engine && (
                        <div className="flex flex-wrap items-center gap-1.5 text-[11px]">
                          {msg.fallbackUsed || msg.engine === 'DETERMINISTIC_FALLBACK' ? (
                            <span className="inline-flex items-center gap-1 rounded-full bg-amber-100 border border-amber-300 px-2.5 py-0.5 font-semibold text-amber-950">
                              <AlertTriangle className="w-3 h-3 text-amber-700" />
                              Deterministic Fallback (Ollama Unavailable)
                            </span>
                          ) : (
                            <span className="inline-flex items-center gap-1 rounded-full bg-emerald-100 border border-emerald-300 px-2.5 py-0.5 font-semibold text-emerald-900">
                              <Sparkles className="w-3 h-3 text-emerald-700" />
                              Live Ollama · {msg.model}
                            </span>
                          )}
                          <span className="rounded-full bg-black/5 px-2 py-0.5 text-[#524C48]">
                            {msg.financialContextIncluded
                              ? 'Verified DB Tax Context'
                              : 'Educational Only (No DB Context)'}
                          </span>
                        </div>
                      )}

                      {msg.fallbackUsed && msg.fallbackReason && (
                        <div className="rounded-xl bg-amber-50/95 border border-amber-200 px-3 py-2 text-[11px] text-amber-950">
                          <strong>Fallback reason:</strong> {msg.fallbackReason}
                        </div>
                      )}

                      {/* Authoritative Deterministic Figures Separated from LLM Narrative */}
                      {msg.deterministicSummary && (
                        <div className="rounded-2xl bg-white/85 border border-black/12 p-3.5 text-xs space-y-2 shadow-xs">
                          <div className="flex items-center justify-between gap-2 border-b border-black/8 pb-1.5">
                            <span className="font-bold text-[#141316]">
                              Authoritative Deterministic Calculation
                            </span>
                            <span className="font-mono-num text-[10px] text-[#524C48]">
                              {msg.deterministicSummary.financialYear} ({msg.deterministicSummary.assessmentYear}) · {msg.deterministicSummary.ruleVersion}
                            </span>
                          </div>
                          <div className="grid grid-cols-2 gap-x-3 gap-y-1.5">
                            {msg.deterministicSummary.highlights.map((h) => (
                              <div key={h.label}>
                                <p className="text-[10px] text-[#6B625B]">{h.label}</p>
                                <p className="font-mono-num font-semibold text-[#141316]">{h.value}</p>
                              </div>
                            ))}
                          </div>
                        </div>
                      )}

                      {/* Narrative Explanation Box */}
                      <div className="rounded-2xl rounded-bl-md glass-subcard text-[#141316] px-4 py-3 text-sm leading-relaxed whitespace-pre-wrap shadow-xs">
                        {msg.content}
                      </div>

                      {msg.advisoryDisclaimer && (
                        <p className="text-[10px] text-[#6B645F] px-1">
                          {msg.advisoryDisclaimer}
                        </p>
                      )}
                    </div>
                  )}
                </motion.div>
              ))}

              {isLoading && (
                <motion.div
                  initial={{ opacity: 0, y: 8 }}
                  animate={{ opacity: 1, y: 0 }}
                  className="flex justify-start"
                >
                  <div className="rounded-2xl rounded-bl-md glass-subcard px-4 py-3 text-xs text-[#524C48] flex items-center gap-2">
                    <span className="inline-block w-2 h-2 rounded-full bg-[#B46927] animate-bounce" />
                    <span>Running deterministic tax check &amp; local Ollama explanation...</span>
                  </div>
                </motion.div>
              )}

              {consentRequiredError && (
                <div className="rounded-2xl bg-amber-50/95 border border-amber-300 px-4 py-3 text-xs text-amber-950 space-y-2">
                  <div className="flex items-start gap-2">
                    <ShieldCheck className="w-4 h-4 text-amber-700 shrink-0 mt-0.5" />
                    <div>
                      <p className="font-semibold">Consent Required by Backend</p>
                      <p className="mt-0.5 text-amber-900">{consentRequiredError}</p>
                    </div>
                  </div>
                  {(state.persona !== 'corporate' || canEditCorporateTaxInputs) && (
                    <button
                      type="button"
                      disabled={consentBusy}
                      onClick={() => void handleGrantRequiredConsents()}
                      className="rounded-full glass-pill-active px-3.5 py-1.5 text-[11px] font-semibold text-white cursor-pointer disabled:opacity-50"
                    >
                      {consentBusy ? 'Granting…' : 'Grant Required Consent'}
                    </button>
                  )}
                </div>
              )}

              {errorMsg && (
                <div className="rounded-2xl bg-rose-50/90 backdrop-blur-md border border-rose-200 px-4 py-3 text-xs text-rose-800 flex items-start gap-2.5">
                  <AlertCircle className="w-4 h-4 shrink-0 mt-0.5 text-rose-600" />
                  <div>
                    <p className="font-semibold">Assistant Request Notice</p>
                    <p className="mt-0.5">{errorMsg}</p>
                  </div>
                </div>
              )}

              {messages.length <= 2 && !isLoading && (
                <div className="pt-2 space-y-2">
                  <p className="text-xs font-semibold text-[#524C48]">Suggested prompts for this role</p>
                  <div className="flex flex-col gap-2">
                    {quickPrompts.map((q) => (
                      <motion.button
                        key={q}
                        type="button"
                        whileHover={{ x: 2 }}
                        whileTap={{ scale: 0.985 }}
                        onClick={() => void sendMessage(q)}
                        className="text-left text-xs px-3.5 py-2.5 min-h-[42px] rounded-2xl glass-subcard hover:bg-white/85 text-[#141316] transition-colors cursor-pointer"
                      >
                        {q}
                      </motion.button>
                    ))}
                  </div>
                </div>
              )}
              <div ref={scrollEndRef} />
            </div>

            {/* Input Form */}
            <form
              onSubmit={(e) => {
                e.preventDefault();
                void sendMessage(input);
              }}
              className="p-4 pb-safe border-t border-black/10 bg-white/55 backdrop-blur-lg"
            >
              <div className="flex items-center gap-2">
                <input
                  type="text"
                  value={input}
                  onChange={(e) => setInput(e.target.value)}
                  placeholder="Ask about tax slabs, 44ADA, 115BAA, or credits..."
                  className="flex-1 min-h-[44px] rounded-full glass-subcard px-4 py-2.5 text-sm text-[#141316] placeholder:text-[#7A726D] focus:outline-none focus:ring-2 focus:ring-[#141316]/25 focus:bg-white/90"
                />
                <motion.button
                  type="submit"
                  whileTap={{ scale: 0.92 }}
                  disabled={isLoading || !input.trim()}
                  aria-label="Send message"
                  className="h-11 w-11 rounded-full glass-pill-active text-white hover:opacity-95 disabled:opacity-40 disabled:cursor-not-allowed transition-opacity flex items-center justify-center cursor-pointer shrink-0"
                >
                  <Send className="w-4 h-4" />
                </motion.button>
              </div>
              <p className="mt-2 text-[10px] text-[#6B645F]">
                Single-turn tax explanations only: deterministic backend figures come strictly from saved DB tax inputs. Investments, transactions, and multi-turn chat history are not sent to `/api/v1/ai/explanations/*`.
              </p>
            </form>
          </motion.aside>
        </motion.div>
      )}
    </AnimatePresence>
  );
};
