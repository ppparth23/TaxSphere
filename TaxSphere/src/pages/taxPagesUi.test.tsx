import assert from 'node:assert/strict';
import test from 'node:test';
import React from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { MemoryRouter } from 'react-router-dom';
import { FinanceContext, type FinanceContextValue } from '../context/FinanceContext.tsx';
import {
  AiAssistantDrawer,
  extractDeterministicSummaryForDrawer,
} from '../components/AiAssistantDrawer.tsx';
import { TaxInputsAccessBanner } from '../components/TaxInputsAccessBanner.tsx';
import { HomeDashboard } from './HomeDashboard.tsx';
import { SalaryPage } from './SalaryPage.tsx';
import { TaxItrPage } from './TaxItrPage.tsx';
import { createEmptyUserState } from '../data/mockGenerator.ts';
import {
  calculateCorporateTaxSummary,
  calculateGigTaxSummary,
  calculateSalarySummary,
  calculateTaxComparison,
} from '../utils/indianTaxEngine.ts';
import {
  describeUnsupportedFinancialYear,
  getAssessmentYearForFy,
  isSupportedFinancialYear,
} from '../utils/taxYear.ts';
import type { AccountPersona, FinancialYear, TaxSphereState } from '../types/finance.ts';

function buildTestContext(
  persona: AccountPersona,
  overrides: Partial<FinanceContextValue> = {},
  statePatch: Partial<TaxSphereState> = {}
): FinanceContextValue {
  const baseState: TaxSphereState = {
    ...createEmptyUserState(persona, {
      fullName: 'Test User',
      email: 'test@example.com',
    }),
    ...statePatch,
  };

  const effectiveFy = overrides.selectedTaxYear ?? baseState.selectedFY;
  const supported = isSupportedFinancialYear(effectiveFy);
  const calculationStatus =
    overrides.calculationStatus ?? (supported ? 'ready' : 'unsupported_year');
  const shouldExposeCalc = supported && calculationStatus === 'ready';

  const salarySummary = shouldExposeCalc ? calculateSalarySummary(baseState.salary) : null;
  const taxComparison = shouldExposeCalc
    ? calculateTaxComparison(
        effectiveFy,
        baseState.salary,
        baseState.taxDeductions,
        baseState.profile.isMetroCity,
        baseState.profile.preferredRegime
      )
    : null;
  const gigTaxSummary = shouldExposeCalc
    ? calculateGigTaxSummary(
        effectiveFy,
        baseState.gig,
        baseState.taxDeductions,
        baseState.profile.preferredRegime
      )
    : null;
  const corporateTaxSummary = shouldExposeCalc
    ? calculateCorporateTaxSummary(baseState.corporate)
    : null;

  const noopAsync = async () => undefined;

  return {
    state: baseState,
    session: {
      signedIn: true,
      userId: 'u-1',
      persona,
      email: 'test@example.com',
      fullName: 'Test User',
      isDemoAccount: false,
    },
    isVerifyingSession: false,
    isLoadingPersonalFinance: false,
    personalFinanceError: null,
    profileInitialized: true,
    reloadPersonalFinance: noopAsync,
    selectedTaxYear: effectiveFy,
    isSupportedTaxYear: supported,
    selectedAssessmentYear: getAssessmentYearForFy(effectiveFy),
    unsupportedTaxYearMessage: supported ? null : describeUnsupportedFinancialYear(effectiveFy),
    isLoadingTaxInputs: false,
    taxInputsError: null,
    salaryInitialized: false,
    deductionsInitialized: false,
    gigProfileInitialized: false,
    corporateSummaryInitialized: false,
    reloadTaxInputs: noopAsync,
    userConsents: [],
    hasPersonalAdvisoryConsent: false,
    hasGigProcessingConsent: false,
    hasAiFinancialContextConsent: false,
    organizations: [],
    selectedOrganization: null,
    selectedOrganizationId: null,
    selectOrganization: () => undefined,
    orgConsents: [],
    hasCorporateConsent: false,
    canEditCorporateTaxInputs: false,
    grantUserConsent: noopAsync,
    revokeUserConsent: noopAsync,
    createOrganization: async () => ({
      id: 'org-1',
      name: 'Org',
      gstin: null,
      pan: null,
      tan: null,
      status: 'ACTIVE',
      myRole: 'OWNER',
      createdAt: '2026-12-16T10:00:00Z',
    }),
    grantOrganizationConsent: noopAsync,
    revokeOrganizationConsent: noopAsync,
    authNotice: null,
    backendHealth: 'online',
    refreshBackendHealth: noopAsync,
    clearAuthNotice: () => undefined,
    calculationStatus,
    calculationError: null,
    calculationMetadata: shouldExposeCalc
      ? {
          engine: 'NODE_INDIAN_TAX_ENGINE',
          ruleVersion: 'IND_TAX_TS_V1',
          financialYear: effectiveFy,
          assessmentYear: getAssessmentYearForFy(effectiveFy) ?? 'Unsupported',
          engineSource: 'TaxSphere/src/utils/indianTaxEngine.ts',
          advisoryDisclaimer: 'Informational explanation only.',
        }
      : null,
    calculationIsStale: false,
    refreshCalculations: noopAsync,
    salarySummary,
    taxComparison,
    gigTaxSummary,
    corporateTaxSummary,
    aiStatus: null,
    isLoadingAiStatus: false,
    aiStatusError: null,
    refreshAiStatus: async () => null,
    askTaxAi: async () => ({
      workflow: persona.toUpperCase(),
      engine: 'LOCAL_OLLAMA',
      model: 'llama3.2:1b',
      fallbackUsed: false,
      fallbackReason: null,
      financialContextIncluded: true,
      explanation: 'Test explanation',
      advisoryDisclaimer: 'Informational only.',
      deterministicResult: null,
    }),
    portfolioSummary: {
      totalInvested: 0,
      currentValue: 0,
      unrealizedGain: 0,
      realizedGain: 0,
      totalGain: 0,
      returnPercent: 0,
      appreciationCount: 0,
      depreciationCount: 0,
      monthlySipTotal: 0,
    },
    insuranceSummary: { totalCoverage: 0, totalAnnualPremium: 0, upcomingRenewals: [] },
    netWorthSummary: {
      physicalAndBankAssets: 0,
      investmentAssets: 0,
      totalAssets: 0,
      totalLiabilities: 0,
      netWorth: 0,
      totalMonthlyEmi: 0,
    },
    notifications: [],
    unreadNotificationCount: 0,
    isAiDrawerOpen: false,
    aiInitialPrompt: null,
    openAiDrawer: () => undefined,
    closeAiDrawer: () => undefined,
    setFinancialYear: () => undefined,
    updateProfile: noopAsync,
    saveProfile: async () => baseState.profile,
    updateSalary: async () => baseState.salary,
    updateGigProfile: async () => baseState.gig,
    addGigStream: async () => baseState.gig.streams[0],
    updateGigStream: async () => baseState.gig.streams[0],
    deleteGigStream: noopAsync,
    addGigExpense: async () => baseState.gig.expenses[0],
    updateGigExpense: async () => baseState.gig.expenses[0],
    deleteGigExpense: noopAsync,
    updateCorporateData: async () => baseState.corporate,
    addCorporateDepartment: async () => baseState.corporate.departments[0],
    updateCorporateDepartment: async () => baseState.corporate.departments[0],
    deleteCorporateDepartment: noopAsync,
    upsertCorporateGstQuarter: async () => baseState.corporate.gstQuarters[0],
    updateTaxDeductions: async () => baseState.taxDeductions,
    addInvestment: async () => baseState.investments[0],
    updateInvestment: async () => baseState.investments[0],
    deleteInvestment: noopAsync,
    addInsurance: async () => baseState.insurance[0],
    updateInsurance: async () => baseState.insurance[0],
    deleteInsurance: noopAsync,
    addAsset: async () => baseState.assets[0],
    updateAsset: async () => baseState.assets[0],
    deleteAsset: noopAsync,
    addLiability: async () => baseState.liabilities[0],
    updateLiability: async () => baseState.liabilities[0],
    deleteLiability: noopAsync,
    addTransaction: async () => baseState.transactions[0],
    updateTransaction: async () => baseState.transactions[0],
    deleteTransaction: noopAsync,
    loadTransactionsPage: async () => ({
      items: [],
      page: 0,
      size: 20,
      totalElements: 0,
      totalPages: 0,
      hasNext: false,
    }),
    addForm16Upload: () => undefined,
    toggleChecklistItem: () => undefined,
    updateCurrentItrMeta: () => undefined,
    markNotificationRead: () => undefined,
    markAllNotificationsRead: () => undefined,
    resetDemoData: () => undefined,
    regenerateDemoData: () => undefined,
    signOutToAuth: () => undefined,
    loginWithBackend: noopAsync,
    registerWithBackend: noopAsync,
    verifySession: async () => true,
    buildAiFinancialContext: () => ({}),
    ...overrides,
  };
}

function renderWithContext(ctx: FinanceContextValue, element: React.ReactElement): string {
  return renderToStaticMarkup(
    React.createElement(
      MemoryRouter,
      null,
      React.createElement(FinanceContext.Provider, { value: ctx }, element)
    )
  );
}

test('TaxInputsAccessBanner visibly displays unsupported year, loading, and error states without silent FY changes', () => {
  const ctx = buildTestContext('individual', {
    selectedTaxYear: 'FY 2026-27',
    isSupportedTaxYear: false,
    selectedAssessmentYear: null,
    unsupportedTaxYearMessage:
      "Financial year 'FY 2026-27' is not supported by the deterministic tax rules engine.",
    isLoadingTaxInputs: true,
    taxInputsError: 'Database unavailable',
  });

  const html = renderWithContext(ctx, React.createElement(TaxInputsAccessBanner));
  assert.match(html, /Unsupported Tax Year Selected:.*FY 2026-27/);
  assert.match(html, /FY 2025-26/);
  assert.match(html, /Loading FY 2026-27 tax inputs from PostgreSQL/);
  assert.match(html, /Database unavailable/);
  assert.match(html, /Retry/);
});

test('SalaryPage and TaxItrPage render empty new-user consent gate and organization creation cleanly', () => {
  const indCtx = buildTestContext('individual', {
    hasPersonalAdvisoryConsent: false,
    salaryInitialized: false,
  });
  const indSalaryHtml = renderWithContext(indCtx, React.createElement(SalaryPage));
  assert.match(indSalaryHtml, /PERSONAL_TAX_ADVISORY/);
  assert.match(indSalaryHtml, /Grant Consent/);
  assert.match(indSalaryHtml, /No salary structure saved in PostgreSQL for FY 2025-26 yet/);

  const indTaxHtml = renderWithContext(
    buildTestContext('individual', {
      selectedTaxYear: 'FY 2026-27',
      isSupportedTaxYear: false,
      selectedAssessmentYear: null,
      unsupportedTaxYearMessage: 'Unsupported FY 2026-27',
    }),
    React.createElement(TaxItrPage)
  );
  assert.match(indTaxHtml, /FY 2026-27.*Unsupported AY/);

  const corpNoOrgCtx = buildTestContext('corporate', {
    organizations: [],
    selectedOrganization: null,
  });
  const corpNoOrgHtml = renderWithContext(corpNoOrgCtx, React.createElement(SalaryPage));
  assert.match(corpNoOrgHtml, /Create Organization to Store Corporate Tax Inputs/);

  const corpMemberCtx = buildTestContext('corporate', {
    organizations: [
      {
        id: 'org-1',
        name: 'Member Corp Pvt Ltd',
        gstin: null,
        pan: null,
        tan: null,
        status: 'ACTIVE',
        myRole: 'MEMBER',
        createdAt: '2026-12-16T10:00:00Z',
      },
    ],
    selectedOrganization: {
      id: 'org-1',
      name: 'Member Corp Pvt Ltd',
      gstin: null,
      pan: null,
      tan: null,
      status: 'ACTIVE',
      myRole: 'MEMBER',
      createdAt: '2026-12-16T10:00:00Z',
    },
    selectedOrganizationId: 'org-1',
    hasCorporateConsent: true,
    canEditCorporateTaxInputs: false,
  });
  const corpMemberHtml = renderWithContext(corpMemberCtx, React.createElement(SalaryPage));
  assert.match(corpMemberHtml, /Role: MEMBER/);
  assert.match(corpMemberHtml, /Read-only view: OWNER or ADMIN role is required/);
});

test('Gig and Corporate pages render persisted PostgreSQL inputs and ITR client-side disclosure', () => {
  const gigCtx = buildTestContext(
    'gig',
    {
      hasGigProcessingConsent: true,
      gigProfileInitialized: true,
    },
    {
      gig: {
        professionTitle: 'Synthetic Cloud Architect',
        presumptiveScheme: '44ADA',
        gstRegistered: false,
        gstThreshold: 2000000,
        quarterlyAdvancePaid: { q1Jun: 15000, q2Sep: 30000, q3Dec: 0, q4Mar: 0 },
        streams: [
          {
            id: 'str-1',
            clientOrPlatform: 'Northstar Client',
            streamType: 'Freelance Retainer',
            monthlyAvgPayout: 100000,
            ytdReceived: 600000,
            tdsDeductedRate: 10,
            tdsSection: '194J',
            gstApplicable: false,
          },
        ],
        expenses: [
          {
            id: 'exp-1',
            category: 'Cloud',
            description: 'Dev Servers',
            annualAmount: 36000,
            deductiblePercent: 100,
          },
        ],
      },
    }
  );
  const gigHtml = renderWithContext(gigCtx, React.createElement(SalaryPage));
  assert.match(gigHtml, /Synthetic Cloud Architect/);
  assert.match(gigHtml, /Northstar Client/);
  assert.match(gigHtml, /Dev Servers/);

  const corpCtx = buildTestContext(
    'corporate',
    {
      organizations: [
        {
          id: 'org-1',
          name: 'Synth Corp',
          gstin: '29ZZZCT1234C1Z0',
          pan: null,
          tan: null,
          status: 'ACTIVE',
          myRole: 'OWNER',
          createdAt: '2026-12-16T10:00:00Z',
        },
      ],
      selectedOrganization: {
        id: 'org-1',
        name: 'Synth Corp',
        gstin: '29ZZZCT1234C1Z0',
        pan: null,
        tan: null,
        status: 'ACTIVE',
        myRole: 'OWNER',
        createdAt: '2026-12-16T10:00:00Z',
      },
      selectedOrganizationId: 'org-1',
      hasCorporateConsent: true,
      canEditCorporateTaxInputs: true,
      corporateSummaryInitialized: true,
    },
    {
      corporate: {
        companyName: 'Synth Corp',
        cin: 'U00000ZZ2020PTC123456',
        gstin: '29ZZZCT1234C1Z0',
        tan: 'ZZZT12345A',
        incorporationDate: '2020-01-01',
        taxSection: '115BAA',
        annualGrossRevenue: 50000000,
        annualOperatingExpenses: 30000000,
        annualDepreciationITAct: 2000000,
        annualInterestExpense: 500000,
        previousYearRevenue: 40000000,
        advanceTaxPaidCorporate: 1000000,
        tdsReceivable26AS: 250000,
        departments: [
          {
            id: 'dept-1',
            department: 'Platform Engineering',
            headcount: 10,
            monthlyGrossPayroll: 1200000,
            monthlyTds192: 140000,
            monthlyEmployerPf: 60000,
          },
        ],
        gstQuarters: [
          {
            quarter: 'Q1 (Apr–Jun)',
            outputGst: 450000,
            inputTaxCredit: 310000,
            filedStatus: 'Filed (GSTR-3B)',
          },
        ],
      },
    }
  );
  const corpSalaryHtml = renderWithContext(corpCtx, React.createElement(SalaryPage));
  assert.match(corpSalaryHtml, /Synth Corp/);
  assert.match(corpSalaryHtml, /Platform Engineering/);

  const corpTaxHtml = renderWithContext(corpCtx, React.createElement(TaxItrPage));
  assert.match(corpTaxHtml, /Section 115BAA/);
  assert.match(corpTaxHtml, /Save Advance Tax &amp; 26AS/);
});

test('Unsupported FY on HomeDashboard renders unavailable notices instead of zeroed tax results across all personas', () => {
  const unsupportedFy = 'FY 2026-27';
  const unsupportedStateFy = unsupportedFy as unknown as FinancialYear;

  const indCtx = buildTestContext(
    'individual',
    { selectedTaxYear: unsupportedFy },
    { selectedFY: unsupportedStateFy }
  );
  assert.equal(indCtx.taxComparison, null);
  assert.equal(indCtx.gigTaxSummary, null);
  assert.equal(indCtx.corporateTaxSummary, null);
  assert.equal(indCtx.selectedAssessmentYear, null);

  const indDashHtml = renderWithContext(indCtx, React.createElement(HomeDashboard));
  assert.match(indDashHtml, /Personal Income Tax Calculations Unavailable/);
  assert.match(indDashHtml, /Tax Regime Snapshot Unavailable/);
  assert.match(indDashHtml, /Tax calculation unavailable \(FY 2026-27\)/);
  assert.doesNotMatch(indDashHtml, /Optimal \(/);
  assert.doesNotMatch(indDashHtml, /Recommended:.*saves ₹0/);

  const gigCtx = buildTestContext(
    'gig',
    { selectedTaxYear: unsupportedFy },
    {
      selectedFY: unsupportedStateFy,
      gig: {
        professionTitle: 'Independent Advisor',
        presumptiveScheme: '44ADA',
        gstRegistered: false,
        gstThreshold: 2000000,
        quarterlyAdvancePaid: { q1Jun: 0, q2Sep: 0, q3Dec: 0, q4Mar: 0 },
        streams: [],
        expenses: [],
      },
    }
  );
  const gigDashHtml = renderWithContext(gigCtx, React.createElement(HomeDashboard));
  assert.match(gigDashHtml, /Gig Tax &amp; Presumptive Calculations Unavailable/);
  assert.match(gigDashHtml, /Presumptive Tax Snapshot Unavailable/);
  assert.match(gigDashHtml, /GST threshold utilization is unavailable for unsupported FY 2026-27/);
  assert.doesNotMatch(gigDashHtml, /0% of ₹20L/);
  assert.doesNotMatch(gigDashHtml, /Refund ₹0/);

  const corpCtx = buildTestContext(
    'corporate',
    { selectedTaxYear: unsupportedFy },
    {
      selectedFY: unsupportedStateFy,
      corporate: {
        companyName: 'Synth Corp',
        cin: 'U00000ZZ2020PTC123456',
        gstin: '29ZZZCT1234C1Z0',
        tan: 'ZZZT12345A',
        incorporationDate: '2020-01-01',
        taxSection: '115BAA',
        annualGrossRevenue: 50000000,
        annualOperatingExpenses: 30000000,
        annualDepreciationITAct: 2000000,
        annualInterestExpense: 500000,
        previousYearRevenue: 40000000,
        advanceTaxPaidCorporate: 1000000,
        tdsReceivable26AS: 250000,
        departments: [],
        gstQuarters: [],
      },
    }
  );
  const corpDashHtml = renderWithContext(corpCtx, React.createElement(HomeDashboard));
  assert.match(corpDashHtml, /Corporate Tax &amp; GST Calculations Unavailable/);
  assert.match(corpDashHtml, /Section 115BAA Comparison Unavailable/);
  assert.match(corpDashHtml, /GST reconciliation totals are unavailable for unsupported FY 2026-27/);
  assert.doesNotMatch(corpDashHtml, /Sec 115BAA saves ₹0/);
  assert.doesNotMatch(corpDashHtml, /Section 115BAA.*saves ₹0/);
});

test('Unsupported FY on SalaryPage and TaxItrPage shows clear unavailable messages instead of zeroed tax calculations', () => {
  const unsupportedFy = 'FY 2026-27';
  const unsupportedStateFy = unsupportedFy as unknown as FinancialYear;

  const indCtx = buildTestContext(
    'individual',
    { selectedTaxYear: unsupportedFy, hasPersonalAdvisoryConsent: true },
    { selectedFY: unsupportedStateFy }
  );
  const indSalaryHtml = renderWithContext(indCtx, React.createElement(SalaryPage));
  assert.match(indSalaryHtml, /Eligible HRA Exemption u\/s 10\(13A\)/);
  assert.match(indSalaryHtml, /Unsupported financial year \(FY 2026-27\)/);

  const indTaxHtml = renderWithContext(indCtx, React.createElement(TaxItrPage));
  assert.match(indTaxHtml, /Old vs New Regime Comparison Unavailable/);
  assert.doesNotMatch(indTaxHtml, /saves you ₹0/);
  assert.doesNotMatch(indTaxHtml, /Recommended Regime for FY 2026-27/);

  const gigCtx = buildTestContext(
    'gig',
    { selectedTaxYear: unsupportedFy, hasGigProcessingConsent: true },
    { selectedFY: unsupportedStateFy }
  );
  const gigSalaryHtml = renderWithContext(gigCtx, React.createElement(SalaryPage));
  assert.match(gigSalaryHtml, /Gig Tax &amp; GST Threshold Summary Unavailable/);
  assert.doesNotMatch(gigSalaryHtml, /0\.0%/);

  const gigTaxHtml = renderWithContext(gigCtx, React.createElement(TaxItrPage));
  assert.match(gigTaxHtml, /Gig Presumptive &amp; Income Tax Computation Unavailable/);
  assert.doesNotMatch(gigTaxHtml, /New Tax Regime saves ₹0/);

  const corpCtx = buildTestContext(
    'corporate',
    { selectedTaxYear: unsupportedFy, hasCorporateConsent: true },
    { selectedFY: unsupportedStateFy }
  );
  const corpSalaryHtml = renderWithContext(corpCtx, React.createElement(SalaryPage));
  assert.match(corpSalaryHtml, /Corporate P&amp;L &amp; Payroll TDS Summary Unavailable/);

  const corpTaxHtml = renderWithContext(corpCtx, React.createElement(TaxItrPage));
  assert.match(corpTaxHtml, /Corporate Section 115BAA &amp; Tax Computation Unavailable/);
  assert.doesNotMatch(corpTaxHtml, /saves ₹0/);
});

test('Backend calculation states (loading, consent_required, missing_inputs, engine_unavailable, ready+metadata) render accurately without fake zero figures', () => {
  // 1. Loading state on HomeDashboard & SalaryPage
  const loadingCtx = buildTestContext('individual', {
    calculationStatus: 'loading',
    hasPersonalAdvisoryConsent: true,
  });
  const loadingDashHtml = renderWithContext(loadingCtx, React.createElement(HomeDashboard));
  assert.match(loadingDashHtml, /Running deterministic rules engine for FY 2025-26/);
  assert.match(loadingDashHtml, /Computing…/);
  assert.doesNotMatch(loadingDashHtml, /Optimal \(/);

  // 2. Consent required state on TaxItrPage
  const consentCtx = buildTestContext('individual', {
    calculationStatus: 'consent_required',
    calculationError: 'Explicit consent (PERSONAL_TAX_ADVISORY) is required.',
    hasPersonalAdvisoryConsent: false,
  });
  const consentTaxHtml = renderWithContext(consentCtx, React.createElement(TaxItrPage));
  assert.match(consentTaxHtml, /Consent Required \(PERSONAL_TAX_ADVISORY\)/);
  assert.match(consentTaxHtml, /Grant Consent/);
  assert.doesNotMatch(consentTaxHtml, /Recommended Regime for FY 2025-26/);

  // 3. Missing inputs (e.g. Salary saved in DB, Deductions not saved -> 404)
  const missingInputsCtx = buildTestContext('individual', {
    calculationStatus: 'missing_inputs',
    calculationError: 'Tax deductions have not been saved for FY 2025-26.',
    hasPersonalAdvisoryConsent: true,
    salaryInitialized: true,
    deductionsInitialized: false,
  });
  const missingSalaryHtml = renderWithContext(missingInputsCtx, React.createElement(SalaryPage));
  assert.match(missingSalaryHtml, /Tax deductions have not been saved for FY 2025-26\./);
  assert.match(missingSalaryHtml, /Unavailable/);

  // 4. Engine unavailable / 503 state shows Retry Calculation without falling back silently
  const engineDownCtx = buildTestContext('gig', {
    calculationStatus: 'engine_unavailable',
    calculationError: 'Node rules engine process timed out.',
    hasGigProcessingConsent: true,
  });
  const engineDownHtml = renderWithContext(engineDownCtx, React.createElement(TaxItrPage));
  assert.match(engineDownHtml, /Backend Tax Calculation Error/);
  assert.match(engineDownHtml, /Node rules engine process timed out\./);
  assert.match(engineDownHtml, /Retry Calculation/);
  assert.doesNotMatch(engineDownHtml, /New Tax Regime saves ₹0/);

  // 5. Ready + stale recalculation indicator + ruleVersion metadata
  const readyStaleCtx = buildTestContext('corporate', {
    calculationStatus: 'ready',
    calculationIsStale: true,
    hasCorporateConsent: true,
    canEditCorporateTaxInputs: true,
    organizations: [
      {
        id: 'org-1',
        name: 'Synth Corp',
        gstin: '29ZZZCT1234C1Z0',
        pan: null,
        tan: null,
        status: 'ACTIVE',
        myRole: 'OWNER',
        createdAt: '2026-12-16T10:00:00Z',
      },
    ],
    selectedOrganization: {
      id: 'org-1',
      name: 'Synth Corp',
      gstin: '29ZZZCT1234C1Z0',
      pan: null,
      tan: null,
      status: 'ACTIVE',
      myRole: 'OWNER',
      createdAt: '2026-12-16T10:00:00Z',
    },
    selectedOrganizationId: 'org-1',
  });
  const readyStaleHtml = renderWithContext(readyStaleCtx, React.createElement(TaxItrPage));
  assert.match(readyStaleHtml, /IND_TAX_TS_V1/);
  assert.match(readyStaleHtml, /AY 2026-27/);
  assert.match(readyStaleHtml, /Recalculating…/);
});

test('AiAssistantDrawer shows Ollama status, AI_FINANCIAL_CONTEXT gate, unsupported FY guard, and separates deterministic vs fallback output', () => {
  // 1. FALLBACK_ONLY + Missing AI_FINANCIAL_CONTEXT consent
  const fallbackNoConsentCtx = buildTestContext('individual', {
    isAiDrawerOpen: true,
    hasPersonalAdvisoryConsent: true,
    hasAiFinancialContextConsent: false,
    aiStatus: {
      enabled: true,
      mode: 'FALLBACK_ONLY',
      provider: 'OLLAMA_LOCAL',
      baseUrl: 'http://localhost:11434',
      model: 'llama3.2:1b',
      reachable: false,
      modelInstalled: false,
      installedModels: [],
      statusNote: 'Local Ollama is unreachable at http://localhost:11434.',
    },
  });
  const drawerHtml = renderWithContext(fallbackNoConsentCtx, React.createElement(AiAssistantDrawer));
  assert.match(drawerHtml, /Fallback Mode \(Local Ollama is unreachable at http:\/\/localhost:11434\.\)/);
  assert.match(drawerHtml, /Consent Required: AI_FINANCIAL_CONTEXT/);
  assert.match(drawerHtml, /Grant Consent/);
  assert.match(drawerHtml, /Investments, transactions, and multi-turn chat history are not sent/);

  // 2. Unsupported FY in AiAssistantDrawer warns clearly & does not substitute years
  const unsupportedAiCtx = buildTestContext(
    'gig',
    {
      isAiDrawerOpen: true,
      selectedTaxYear: 'FY 2026-27',
      hasGigProcessingConsent: true,
      hasAiFinancialContextConsent: true,
      aiStatus: {
        enabled: true,
        mode: 'LIVE_OLLAMA',
        provider: 'OLLAMA_LOCAL',
        baseUrl: 'http://localhost:11434',
        model: 'llama3.2:1b',
        reachable: true,
        modelInstalled: true,
        installedModels: ['llama3.2:1b'],
        statusNote: null,
      },
    },
    { selectedFY: 'FY 2026-27' as unknown as FinancialYear }
  );
  const unsupportedDrawerHtml = renderWithContext(
    unsupportedAiCtx,
    React.createElement(AiAssistantDrawer)
  );
  assert.match(unsupportedDrawerHtml, /Live Ollama \(llama3\.2:1b\)/);
  assert.match(
    unsupportedDrawerHtml,
    /FY 2026-27 is unsupported for context-backed AI tax explanations/
  );
  assert.match(unsupportedDrawerHtml, /Ask without financial data/);

  // 3. extractDeterministicSummaryForDrawer cleanly separates deterministic figures from fallback narrative
  const extracted = extractDeterministicSummaryForDrawer({
    workflow: 'GIG',
    engine: 'DETERMINISTIC_FALLBACK',
    model: 'none',
    fallbackUsed: true,
    fallbackReason: 'Ollama timeout',
    financialContextIncluded: true,
    explanation: '[Fallback Notice] Deterministic summary...',
    advisoryDisclaimer: 'Informational only.',
    deterministicResult: {
      metadata: {
        engine: 'NODE_INDIAN_TAX_ENGINE',
        ruleVersion: 'IND_TAX_TS_V1',
        financialYear: 'FY 2025-26',
        assessmentYear: 'AY 2026-27',
        engineSource: 'TaxSphere/src/utils/indianTaxEngine.ts',
        advisoryDisclaimer: 'Informational only.',
      },
      calculation: {
        annualGrossReceipts: 1800000,
        monthlyAvgReceipts: 150000,
        totalDeductibleExpenses: 120000,
        netActualProfit: 1680000,
        presumptive44ADATaxable: 900000,
        presumptive44ADTaxable: 108000,
        activeTaxableProfit: 900000,
        tds194Credit: 180000,
        advanceTaxPaidTotal: 0,
        gstUtilizationPct: 90,
        gstThresholdCrossed: false,
        newRegimeTax: 41600,
        oldRegimeTax: 96200,
        recommendedRegime: 'new',
        savingsAmount: 54600,
        activeTaxLiability: 41600,
        netPayableOrRefund: -138400,
        advanceSchedule: [],
      },
    },
  });
  assert.ok(extracted);
  assert.equal(extracted.financialYear, 'FY 2025-26');
  assert.equal(extracted.assessmentYear, 'AY 2026-27');
  assert.equal(extracted.ruleVersion, 'IND_TAX_TS_V1');
  assert.equal(extracted.highlights[0].value, '₹18,00,000');
  assert.equal(extracted.highlights[4].value, 'New Regime');
});
