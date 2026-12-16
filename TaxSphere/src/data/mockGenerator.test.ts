import assert from 'node:assert/strict';
import { register } from 'node:module';
import test from 'node:test';
import {
  createEmptyUserState,
  DEFAULT_DEMO_SEED,
  DEMO_ACCOUNTS,
  resolveDemoPersonaByEmail,
} from './demoData.ts';
import {
  generateSyntheticDemoState,
  inferFinancialYearFromDate,
} from './mockGenerator.ts';
import { storageApi } from '../services/api.ts';
import {
  buildCorporateQuarterlySeries,
  buildGigMonthlySeries,
  buildIndividualMonthlyCashflowSeries,
  buildInvestmentCostPoints,
} from '../utils/chartSeries.ts';

// Self-contained test hook allowing Node 24 to import unmodified indianTaxEngine.ts
const tsTypesStubLoader = `
export async function resolve(specifier, context, nextResolve) {
  if (specifier === '../types/finance' && context.parentURL?.endsWith('indianTaxEngine.ts')) {
    return { url: 'taxsphere-test-types://finance', shortCircuit: true };
  }
  return nextResolve(specifier, context);
}
export async function load(url, context, nextLoad) {
  if (url === 'taxsphere-test-types://finance') {
    const names = [
      'CorporateData', 'FinancialYear', 'GigProfileData',
      'SalaryStructure', 'TaxDeductionsInput', 'TaxRegimeComparison'
    ];
    return {
      format: 'module',
      shortCircuit: true,
      source: names.map((n) => 'export const ' + n + ' = undefined;').join('\\n'),
    };
  }
  return nextLoad(url, context);
}
`;
register(`data:text/javascript,${encodeURIComponent(tsTypesStubLoader)}`);

test('seeded demo generation is deterministic and responsive to seed changes', () => {
  const first = generateSyntheticDemoState('individual', DEFAULT_DEMO_SEED);
  const second = generateSyntheticDemoState('individual', DEFAULT_DEMO_SEED);
  const different = generateSyntheticDemoState('individual', 99887766);

  assert.deepEqual(first, second);
  assert.notEqual(first.salary.basicMonthly, different.salary.basicMonthly);
  assert.equal(first.isDemoData, true);
  assert.equal(first.demoSeed, DEFAULT_DEMO_SEED);
});

test('generated records use synthetic non-real identifiers and consistent FY dates across personas', () => {
  for (const persona of ['individual', 'gig', 'corporate'] as const) {
    const state = generateSyntheticDemoState(persona, DEFAULT_DEMO_SEED);

    assert.equal(state.persona, persona);
    assert.equal(state.isDemoData, true);
    assert.ok(state.profile.email.endsWith('.local'));
    assert.match(state.profile.pan, /^ZZZ(TS|CT)\d{4}[CD]$/);
    assert.match(state.profile.phone, /^\+91 90000 0\d{4}$/);

    if (persona === 'corporate') {
      assert.match(state.corporate.gstin, /^29ZZZCT\d{4}C1Z0$/);
      assert.match(state.corporate.cin, /^U00000ZZ2020PTC\d{6}$/);
      assert.match(state.corporate.tan, /^ZZZT\d{5}A$/);
    }

    assert.ok(state.transactions.length >= 24, `Expected multi-month transactions for ${persona}`);
    for (const txn of state.transactions) {
      assert.equal(
        txn.financialYear,
        inferFinancialYearFromDate(txn.date),
        `FY mismatch on ${txn.id}: ${txn.date} labeled ${txn.financialYear}`
      );
    }
  }

  for (const account of DEMO_ACCOUNTS) {
    assert.equal(resolveDemoPersonaByEmail(account.email), account.persona);
    assert.ok(!account.email.endsWith('@taxsphere.in'));
  }
});

test('generated data computes cleanly in deterministic engine and drives non-empty chart series', async () => {
  const {
    calculateCorporateTaxSummary,
    calculateGigTaxSummary,
    calculateTaxComparison,
  } = await import('../utils/indianTaxEngine.ts');

  const ind = generateSyntheticDemoState('individual', DEFAULT_DEMO_SEED);
  const indComp = calculateTaxComparison(
    ind.selectedFY,
    ind.salary,
    ind.taxDeductions,
    ind.profile.isMetroCity,
    ind.profile.preferredRegime
  );
  assert.ok(indComp.newRegime.totalTaxLiability >= 0);
  assert.ok(indComp.oldRegime.totalTaxLiability >= 0);
  assert.equal(buildIndividualMonthlyCashflowSeries(ind.transactions, 'FY 2025-26').length, 12);
  const costPoints = buildInvestmentCostPoints(ind.investments);
  assert.ok(costPoints.length >= 2);
  assert.equal('currentValue' in costPoints[0], false);

  const gig = generateSyntheticDemoState('gig', DEFAULT_DEMO_SEED);
  const gigSummary = calculateGigTaxSummary(gig.selectedFY, gig.gig, gig.taxDeductions, 'new');
  assert.ok(gigSummary.annualGrossReceipts > 0);
  assert.equal(buildGigMonthlySeries(gig.transactions, 'FY 2025-26').length, 12);

  const corp = generateSyntheticDemoState('corporate', DEFAULT_DEMO_SEED);
  const corpSummary = calculateCorporateTaxSummary(corp.corporate);
  assert.ok(corpSummary.sec115BAA.totalTax > 0);
  assert.equal(buildCorporateQuarterlySeries(corp.transactions, 'FY 2025-26').length, 4);
});

test('non-demo user state stays isolated from demo reset and emits empty chart series', () => {
  const store = new Map<string, string>();
  const mockLocalStorage = {
    getItem: (k: string) => store.get(k) ?? null,
    setItem: (k: string, v: string) => {
      store.set(k, v);
    },
    removeItem: (k: string) => {
      store.delete(k);
    },
  };
  Object.defineProperty(globalThis, 'localStorage', {
    value: mockLocalStorage,
    configurable: true,
  });

  const userState = createEmptyUserState('individual', {
    fullName: 'Real Local User',
    email: 'user@example.com',
  });
  userState.salary.basicMonthly = 80_000;
  storageApi.saveUserState('individual', 'user@example.com', userState);

  // Legacy v2 key must remain preserved and never auto-assigned without verified ownership
  const legacyPayload = createEmptyUserState('individual', {
    fullName: 'Legacy User',
    email: 'other@example.com',
  });
  legacyPayload.salary.basicMonthly = 95_000;
  mockLocalStorage.setItem(
    'taxsphere_financial_state_v2_individual',
    JSON.stringify(legacyPayload)
  );

  const otherUserLoaded = storageApi.loadUserState('individual', 'other@example.com');
  assert.equal(otherUserLoaded, null);
  assert.equal(storageApi.loadLegacyState('individual')?.salary.basicMonthly, 95_000);

  const demoState = generateSyntheticDemoState('individual', DEFAULT_DEMO_SEED);
  storageApi.saveDemoState('individual', demoState);
  storageApi.clearDemoState('individual');

  const reloadedUser = storageApi.loadUserState('individual', 'user@example.com');
  assert.ok(reloadedUser);
  assert.equal(reloadedUser.isDemoData, false);
  assert.equal(reloadedUser.salary.basicMonthly, 80_000);
  assert.equal(storageApi.loadDemoState('individual'), null);
  assert.equal(storageApi.loadLegacyState('individual')?.salary.basicMonthly, 95_000);

  assert.deepEqual(buildIndividualMonthlyCashflowSeries(userState.transactions, 'FY 2025-26'), []);
  assert.deepEqual(buildGigMonthlySeries(userState.transactions, 'FY 2025-26'), []);
  assert.deepEqual(buildCorporateQuarterlySeries(userState.transactions, 'FY 2025-26'), []);
  assert.deepEqual(buildInvestmentCostPoints(userState.investments), []);
});
