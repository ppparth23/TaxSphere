import assert from 'node:assert/strict';
import test from 'node:test';
import {
  BackendApiError,
  backendAiApi,
  backendCalculationsApi,
} from './api.ts';
import {
  emptyCalculationSnapshot,
  requestAiTaxExplanation,
  resolveAuthoritativeCalculation,
  type CalculationApiClient,
} from './taxCalculationCoordinator.ts';

function mockFetchSequence(
  handler: (url: string, init: RequestInit | undefined) => Promise<Response>
) {
  const original = globalThis.fetch;
  globalThis.fetch = (input: URL | RequestInfo, init?: RequestInit) =>
    handler(String(input), init);
  return () => {
    globalThis.fetch = original;
  };
}

const SAMPLE_METADATA = {
  engine: 'NODE_INDIAN_TAX_ENGINE',
  ruleVersion: 'IND_TAX_TS_V1',
  financialYear: 'FY 2025-26',
  assessmentYear: 'AY 2026-27',
  engineSource: 'TaxSphere/src/utils/indianTaxEngine.ts',
  advisoryDisclaimer: 'Informational only.',
};

const SAMPLE_INDIVIDUAL_CALC = {
  salarySummary: {
    grossMonthlySalary: 150000,
    annualFixedSalary: 1800000,
    annualEmployerPf: 21600,
    annualCtc: 1921600,
    grossAnnualIncome: 1900000,
    monthlyDeductions: 18000,
    monthlyTakeHome: 132000,
  },
  comparison: {
    financialYear: 'FY 2025-26',
    assessmentYear: 'AY 2026-27',
    hraExemption: 120000,
    ltaExemption: 0,
    professionalTaxDeduction: 2400,
    oldRegime: {
      regime: 'old',
      label: 'Old Tax Regime',
      grossAnnualIncome: 1900000,
      standardDeduction: 50000,
      exemptionsTotal: 122400,
      chapterVIADeductions: 200000,
      taxableIncome: 1527600,
      slabBreakdown: [],
      baseTaxBeforeRebate: 270780,
      rebate87A: 0,
      marginalRelief: 0,
      taxAfterRebate: 270780,
      surcharge: 0,
      healthEducationCess: 10831,
      totalTaxLiability: 281611,
      effectiveTaxRate: 14.82,
      marginalSlabRate: 30,
    },
    newRegime: {
      regime: 'new',
      label: 'New Tax Regime',
      grossAnnualIncome: 1900000,
      standardDeduction: 75000,
      exemptionsTotal: 0,
      chapterVIADeductions: 0,
      taxableIncome: 1825000,
      slabBreakdown: [],
      baseTaxBeforeRebate: 165000,
      rebate87A: 0,
      marginalRelief: 0,
      taxAfterRebate: 165000,
      surcharge: 0,
      healthEducationCess: 6600,
      totalTaxLiability: 171600,
      effectiveTaxRate: 9.03,
      marginalSlabRate: 20,
    },
    recommendedRegime: 'new',
    savingsAmount: 110011,
    tdsDeductedAnnual: 180000,
    advanceAndSelfTaxPaid: 0,
    totalTaxPaidSoFar: 180000,
    activeRegimeLiability: 171600,
    netTaxPayableOrRefund: -8400,
  },
};

test('backendCalculationsApi hits calculation endpoints cleanly and preserves RuleMetadata + numeric figures', async () => {
  const calls: { url: string; method: string; body: string }[] = [];
  const restore = mockFetchSequence(async (url, init) => {
    calls.push({
      url,
      method: init?.method || 'GET',
      body: String(init?.body || ''),
    });
    if (url.endsWith('/calculations/individual')) {
      return new Response(
        JSON.stringify({
          metadata: SAMPLE_METADATA,
          calculation: SAMPLE_INDIVIDUAL_CALC,
        }),
        { status: 200, headers: { 'Content-Type': 'application/json' } }
      );
    }
    if (url.endsWith('/organizations/org-9/calculations/corporate')) {
      return new Response(
        JSON.stringify({
          metadata: SAMPLE_METADATA,
          calculation: {
            annualRevenue: 50000000,
            monthlyAvgRevenue: 4166667,
            totalOperatingExpenses: 30000000,
            totalAnnualPayroll: 14400000,
            monthlyTotalPayroll: 1200000,
            monthlyTds192: 140000,
            totalHeadcount: 10,
            ebitda: 5600000,
            ebitdaMarginPct: 11.2,
            taxableCorporateProfit: 3100000,
            sec115BAA: {
              label: 'Section 115BAA',
              baseRate: 22,
              baseTax: 682000,
              surcharge: 68200,
              cess: 30008,
              totalTax: 780208,
              effectiveRate: 25.168,
            },
            standardRegime: {
              label: 'Standard Domestic (25%)',
              baseRate: 25,
              baseTax: 775000,
              surcharge: 0,
              cess: 31000,
              totalTax: 806000,
              effectiveRate: 26,
            },
            activeCorporateTax: 780208,
            recommendedSection: '115BAA',
            regimeSavings: 25792,
            totalCreditsAndAdvance: 1250000,
            netCorporateTaxPayable: -469792,
            gstSummary: {
              totalOutputGst: 1800000,
              totalInputCredit: 1240000,
              netGstPayable: 560000,
            },
          },
        }),
        { status: 200, headers: { 'Content-Type': 'application/json' } }
      );
    }
    return new Response(JSON.stringify({}), { status: 404 });
  });

  try {
    const indEnv = await backendCalculationsApi.calculateIndividual('jwt-tok', ' FY 2025-26 ');
    assert.equal(calls[0].url, '/api/v1/calculations/individual');
    assert.equal(calls[0].method, 'POST');
    assert.equal(calls[0].body, JSON.stringify({ financialYear: 'FY 2025-26' }));
    assert.equal(indEnv.metadata.ruleVersion, 'IND_TAX_TS_V1');
    assert.equal(indEnv.calculation.salarySummary.annualCtc, 1921600);
    assert.equal(indEnv.calculation.comparison.recommendedRegime, 'new');

    const corpEnv = await backendCalculationsApi.calculateCorporate('jwt-tok', 'org-9', 'FY 2025-26');
    assert.equal(calls[1].url, '/api/v1/organizations/org-9/calculations/corporate');
    assert.equal(corpEnv.calculation.sec115BAA.totalTax, 780208);
    assert.equal(corpEnv.calculation.gstSummary.netGstPayable, 560000);
  } finally {
    restore();
  }
});

test('resolveAuthoritativeCalculation rejects unsupported years, enforces consent, classifies 404/412/503, and prevents stale fallback', async () => {
  let called = 0;
  const mockApi: CalculationApiClient = {
    calculateIndividual: async (_t, fy) => {
      called += 1;
      if (fy === 'FY 2024-25') {
        throw new BackendApiError(404, 'NOT_FOUND', 'Tax deductions have not been saved for FY 2024-25.');
      }
      throw new BackendApiError(503, 'RULES_ENGINE_UNAVAILABLE', 'Node tax rules engine timed out.');
    },
    calculateGig: async () => {
      called += 1;
      throw new BackendApiError(412, 'CONSENT_REQUIRED', 'GIG_TAX_PROCESSING consent missing.');
    },
    calculateCorporate: async () => {
      called += 1;
      throw new BackendApiError(401, 'TOKEN_EXPIRED', 'Token expired.');
    },
  };

  // 1. Unsupported FY must short-circuit without substituting any year or calling backend
  const unsupported = await resolveAuthoritativeCalculation({
    persona: 'individual',
    financialYear: 'FY 2026-27',
    organizationId: null,
    hasModuleConsent: true,
    token: 'jwt-tok',
    api: mockApi,
  });
  assert.equal(unsupported.status, 'unsupported_year');
  assert.equal(unsupported.taxComparison, null);
  assert.equal(unsupported.salarySummary, null);
  assert.equal(called, 0);

  // 2. Missing consent returns consent_required without calling backend
  const noConsent = await resolveAuthoritativeCalculation({
    persona: 'individual',
    financialYear: 'FY 2025-26',
    organizationId: null,
    hasModuleConsent: false,
    token: 'jwt-tok',
    api: mockApi,
  });
  assert.equal(noConsent.status, 'consent_required');
  assert.equal(noConsent.taxComparison, null);
  assert.equal(called, 0);

  // 3. Missing corporate org returns org_required
  const noOrg = await resolveAuthoritativeCalculation({
    persona: 'corporate',
    financialYear: 'FY 2025-26',
    organizationId: null,
    hasModuleConsent: true,
    token: 'jwt-tok',
    api: mockApi,
  });
  assert.equal(noOrg.status, 'org_required');
  assert.equal(called, 0);

  // 4. Backend 404 -> missing_inputs and null summaries (no stale figures)
  const missingInputs = await resolveAuthoritativeCalculation({
    persona: 'individual',
    financialYear: 'FY 2024-25',
    organizationId: null,
    hasModuleConsent: true,
    token: 'jwt-tok',
    api: mockApi,
  });
  assert.equal(missingInputs.status, 'missing_inputs');
  assert.match(missingInputs.error || '', /Tax deductions have not been saved for FY 2024-25/);
  assert.equal(missingInputs.salarySummary, null);
  assert.equal(missingInputs.taxComparison, null);

  // 5. Backend 503 RULES_ENGINE_UNAVAILABLE -> engine_unavailable (no silent local fallback)
  const engineDown = await resolveAuthoritativeCalculation({
    persona: 'individual',
    financialYear: 'FY 2025-26',
    organizationId: null,
    hasModuleConsent: true,
    token: 'jwt-tok',
    api: mockApi,
  });
  assert.equal(engineDown.status, 'engine_unavailable');
  assert.equal(engineDown.taxComparison, null);

  // 6. Backend 412 -> consent_required
  const backend412 = await resolveAuthoritativeCalculation({
    persona: 'gig',
    financialYear: 'FY 2025-26',
    organizationId: null,
    hasModuleConsent: true,
    token: 'jwt-tok',
    api: mockApi,
  });
  assert.equal(backend412.status, 'consent_required');

  // 7. Backend 401 -> rethrows for sign-out handling
  await assert.rejects(
    () =>
      resolveAuthoritativeCalculation({
        persona: 'corporate',
        financialYear: 'FY 2025-26',
        organizationId: 'org-1',
        hasModuleConsent: true,
        token: 'jwt-tok',
        api: mockApi,
      }),
    (err) => err instanceof BackendApiError && err.isAuthFailure
  );

  // 8. emptyCalculationSnapshot guarantees clean invalidation when loading new year
  const loadingSnap = emptyCalculationSnapshot('loading');
  assert.equal(loadingSnap.status, 'loading');
  assert.equal(loadingSnap.salarySummary, null);
  assert.equal(loadingSnap.taxComparison, null);
  assert.equal(loadingSnap.gigTaxSummary, null);
  assert.equal(loadingSnap.corporateTaxSummary, null);
  assert.equal(loadingSnap.metadata, null);
});

test('requestAiTaxExplanation & backendAiApi handle consent, unsupported year, and Ollama fallback attribution', async () => {
  // 1. Blocks context-backed AI request when AI_FINANCIAL_CONTEXT consent is absent
  await assert.rejects(
    () =>
      requestAiTaxExplanation({
        persona: 'individual',
        financialYear: 'FY 2025-26',
        organizationId: null,
        question: 'Compare my tax regimes',
        includeFinancialContext: true,
        hasAiContextConsent: false,
        hasModuleConsent: true,
        token: 'jwt-tok',
      }),
    (err) => err instanceof BackendApiError && err.isConsentRequired
  );

  // 2. Blocks context-backed AI request for unsupported FY without silent substitution
  await assert.rejects(
    () =>
      requestAiTaxExplanation({
        persona: 'gig',
        financialYear: 'FY 2026-27',
        organizationId: null,
        question: 'Compute my 44ADA',
        includeFinancialContext: true,
        hasAiContextConsent: true,
        hasModuleConsent: true,
        token: 'jwt-tok',
      }),
    (err) => err instanceof BackendApiError && err.isUnsupportedTaxYear
  );

  // 3. Allows general Q&A without AI_FINANCIAL_CONTEXT consent + parses fallback response via HTTP
  const restore = mockFetchSequence(async (url, init) => {
    if (url.endsWith('/ai/status')) {
      return new Response(
        JSON.stringify({
          enabled: true,
          mode: 'FALLBACK_ONLY',
          provider: 'OLLAMA_LOCAL',
          baseUrl: 'http://localhost:11434',
          model: 'llama3.2:1b',
          reachable: false,
          modelInstalled: false,
          installedModels: [],
          statusNote: 'Local Ollama is unreachable at http://localhost:11434.',
        }),
        { status: 200, headers: { 'Content-Type': 'application/json' } }
      );
    }
    if (url.endsWith('/ai/explanations/individual')) {
      const parsed = JSON.parse(String(init?.body || '{}'));
      if (parsed.includeFinancialContext === false) {
        return new Response(
          JSON.stringify({
            workflow: 'INDIVIDUAL',
            engine: 'DETERMINISTIC_FALLBACK',
            model: 'none',
            fallbackUsed: true,
            fallbackReason: 'Local Ollama is unreachable at http://localhost:11434.',
            financialContextIncluded: false,
            explanation: 'Local Ollama is currently unavailable and no financial context was attached.',
            advisoryDisclaimer: 'Informational explanation only.',
            deterministicResult: null,
          }),
          { status: 200, headers: { 'Content-Type': 'application/json' } }
        );
      }
      return new Response(
        JSON.stringify({
          workflow: 'INDIVIDUAL',
          engine: 'DETERMINISTIC_FALLBACK',
          model: 'none',
          fallbackUsed: true,
          fallbackReason: 'Local Ollama is unreachable at http://localhost:11434.',
          financialContextIncluded: true,
          explanation: '[Fallback Notice] Deterministic summary for FY 2025-26...',
          advisoryDisclaimer: 'Informational explanation only.',
          deterministicResult: {
            metadata: SAMPLE_METADATA,
            calculation: SAMPLE_INDIVIDUAL_CALC,
          },
        }),
        { status: 200, headers: { 'Content-Type': 'application/json' } }
      );
    }
    return new Response(JSON.stringify({}), { status: 404 });
  });

  try {
    const status = await backendAiApi.getStatus('jwt-tok');
    assert.equal(status.mode, 'FALLBACK_ONLY');
    assert.equal(status.reachable, false);

    const noCtx = await requestAiTaxExplanation({
      persona: 'individual',
      financialYear: 'FY 2026-27',
      organizationId: null,
      question: 'What is Section 87A?',
      includeFinancialContext: false,
      hasAiContextConsent: false,
      hasModuleConsent: false,
      token: 'jwt-tok',
    });
    assert.equal(noCtx.fallbackUsed, true);
    assert.equal(noCtx.engine, 'DETERMINISTIC_FALLBACK');
    assert.equal(noCtx.financialContextIncluded, false);
    assert.equal(noCtx.deterministicResult, null);

    const withCtxFallback = await requestAiTaxExplanation({
      persona: 'individual',
      financialYear: 'FY 2025-26',
      organizationId: null,
      question: 'Explain my tax savings',
      includeFinancialContext: true,
      hasAiContextConsent: true,
      hasModuleConsent: true,
      token: 'jwt-tok',
    });
    assert.equal(withCtxFallback.fallbackUsed, true);
    assert.equal(withCtxFallback.engine, 'DETERMINISTIC_FALLBACK');
    assert.equal(withCtxFallback.financialContextIncluded, true);
    assert.ok(withCtxFallback.deterministicResult);
    assert.equal(
      withCtxFallback.deterministicResult?.metadata.ruleVersion,
      'IND_TAX_TS_V1'
    );
  } finally {
    restore();
  }
});
