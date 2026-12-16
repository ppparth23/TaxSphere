import assert from 'node:assert/strict';
import test from 'node:test';
import {
  BackendApiError,
  backendConsentsApi,
  backendCorporateTaxInputsApi,
  backendGigTaxInputsApi,
  backendIndividualTaxInputsApi,
  backendOrganizationsApi,
  mapBackendCorporateDepartment,
  mapBackendCorporateGstQuarter,
  mapBackendCorporateSummary,
  mapBackendGigExpense,
  mapBackendGigProfile,
  mapBackendGigStream,
  mapBackendTaxDeductions,
  toBackendCorporateSummaryRequest,
  toBackendCorporateGstQuarterRequest,
  toBackendTaxDeductionsRequest,
} from './api.ts';
import {
  describeUnsupportedFinancialYear,
  getAssessmentYearForFy,
  isSupportedFinancialYear,
  isValidFinancialYearFormat,
  SUPPORTED_FINANCIAL_YEARS,
} from '../utils/taxYear.ts';

test('explicit tax-year helper maps supported FYs to AYs and rejects unsupported years without substitution', () => {
  assert.deepEqual(SUPPORTED_FINANCIAL_YEARS, ['FY 2025-26', 'FY 2024-25', 'FY 2023-24']);
  assert.equal(getAssessmentYearForFy('FY 2025-26'), 'AY 2026-27');
  assert.equal(getAssessmentYearForFy('FY 2024-25'), 'AY 2025-26');
  assert.equal(getAssessmentYearForFy('FY 2023-24'), 'AY 2024-25');

  assert.equal(isValidFinancialYearFormat('FY 2026-27'), true);
  assert.equal(isSupportedFinancialYear('FY 2026-27'), false);
  assert.equal(getAssessmentYearForFy('FY 2026-27'), null);
  assert.match(describeUnsupportedFinancialYear('FY 2026-27'), /FY 2026-27.*not supported/i);

  assert.equal(isValidFinancialYearFormat('FY 2025-27'), false);
  assert.equal(isValidFinancialYearFormat('2025-26'), false);
});

test('tax-input DTO mappers round-trip deductions, gig enums, corporate summary, departments, and GST quarters', () => {
  const ded = mapBackendTaxDeductions({
    id: 'ded-1',
    financialYear: 'FY 2025-26',
    section80C: 150000,
    section80DSelf: 25000,
    section80DParents: 35000,
    parentsAreSeniorCitizens: true,
    section80CCD1B: 50000,
    homeLoanInterest24b: 180000,
    otherDeductions80TTA_80G: 12000,
    advanceTaxPaid: 40000,
    selfAssessmentTaxPaid: 5000,
  });
  assert.equal(ded.otherDeductions80TTA_80G, 12000);
  assert.equal(ded.parentsAreSeniorCitizens, true);
  assert.equal(toBackendTaxDeductionsRequest('FY 2024-25', ded).financialYear, 'FY 2024-25');
  assert.equal(toBackendTaxDeductionsRequest('FY 2024-25', ded).otherDeductions80TTA_80G, 12000);

  const gigProf = mapBackendGigProfile({
    id: 'gp-1',
    financialYear: 'FY 2025-26',
    professionTitle: 'Product Designer',
    presumptiveScheme: 'SEC_44ADA',
    gstRegistered: true,
    gstThreshold: 2000000,
    quarterlyAdvancePaid: { q1Jun: 15000, q2Sep: 30000, q3Dec: 0, q4Mar: 0 },
  });
  assert.equal(gigProf.presumptiveScheme, '44ADA');
  assert.equal(gigProf.quarterlyAdvancePaid.q2Sep, 30000);

  const stream = mapBackendGigStream({
    id: 'st-1',
    financialYear: 'FY 2025-26',
    clientOrPlatform: 'Acme Studio',
    streamType: 'CONSULTING_PROJECT',
    monthlyAvgPayout: 85000,
    ytdReceived: 510000,
    tdsDeductedRate: 10,
    tdsSection: 'SEC_194J',
    gstApplicable: true,
  });
  assert.equal(stream.streamType, 'Consulting Project');
  assert.equal(stream.tdsSection, '194J');

  const exp = mapBackendGigExpense({
    id: 'ex-1',
    financialYear: 'FY 2025-26',
    category: 'Software',
    description: 'Cloud IDE',
    annualAmount: 24000,
    deductiblePercent: 100,
  });
  assert.equal(exp.annualAmount, 24000);

  const corp = mapBackendCorporateSummary({
    id: 'cs-1',
    organizationId: 'org-1',
    financialYear: 'FY 2025-26',
    companyName: 'Northstar Pvt Ltd',
    cin: null,
    gstin: null,
    tan: null,
    incorporationDate: null,
    taxSection: 'SEC_115BAA',
    annualGrossRevenue: 50000000,
    annualOperatingExpenses: 32000000,
    annualDepreciationITAct: 2000000,
    annualInterestExpense: 500000,
    previousYearRevenue: 41000000,
    advanceTaxPaidCorporate: 1500000,
    tdsReceivable26AS: 350000,
  });
  assert.equal(corp.taxSection, '115BAA');
  assert.equal(corp.cin, '');
  const corpReq = toBackendCorporateSummaryRequest('FY 2025-26', {
    ...corp,
    gstin: ' 29zzzct1234c1z0 ',
    cin: '  ',
    incorporationDate: '',
  });
  assert.equal(corpReq.gstin, '29ZZZCT1234C1Z0');
  assert.equal(corpReq.cin, null);
  assert.equal(corpReq.incorporationDate, null);

  const dept = mapBackendCorporateDepartment({
    id: 'dp-1',
    organizationId: 'org-1',
    financialYear: 'FY 2025-26',
    department: 'Engineering',
    headcount: 14,
    monthlyGrossPayroll: 1800000,
    monthlyTds192: 210000,
    monthlyEmployerPf: 95000,
  });
  assert.equal(dept.headcount, 14);

  const qtr = mapBackendCorporateGstQuarter({
    id: 'gq-1',
    organizationId: 'org-1',
    financialYear: 'FY 2025-26',
    quarter: 'Q4',
    quarterLabel: 'Q4 (Jan–Mar Est.)',
    outputGst: 180000,
    inputTaxCredit: 120000,
    filedStatus: 'DUE_NEXT_MONTH',
  });
  assert.equal(qtr.quarter, 'Q4 (Jan–Mar Est.)');
  assert.equal(qtr.filedStatus, 'Due Next Month');
  const qtrReq = toBackendCorporateGstQuarterRequest('FY 2025-26', qtr);
  assert.equal(qtrReq.quarter, 'Q4');
  assert.equal(qtrReq.filedStatus, 'DUE_NEXT_MONTH');
});

test('tax-input, consent, and organization APIs handle FY isolation, 412 consent, 404 empty, and 400 unsupported year', async () => {
  const userConsents = new Set<string>();
  const orgConsents = new Set<string>();
  const salariesByFy = new Map<string, Record<string, unknown>>();
  const streamsByFy = new Map<string, Array<Record<string, unknown>>>();
  const gstByFy = new Map<string, Array<Record<string, unknown>>>();

  const originalFetch = globalThis.fetch;
  globalThis.fetch = (async (input: string | URL, init?: RequestInit) => {
    const urlStr = typeof input === 'string' ? input : input.toString();
    const parsedUrl = new URL(urlStr, 'http://localhost');
    const path = parsedUrl.pathname;
    const fyParam = parsedUrl.searchParams.get('financialYear') || '';
    const method = init?.method || 'GET';
    const body = init?.body ? JSON.parse(String(init.body)) : null;

    const respond = (status: number, payload?: unknown) =>
      ({
        ok: status >= 200 && status < 300,
        status,
        async text() {
          return payload !== undefined ? JSON.stringify(payload) : '';
        },
      }) as Response;

    if (path === '/api/v1/consents/me' && method === 'POST') {
      userConsents.add(body.purpose);
      return respond(201, { purpose: body.purpose, status: 'GRANTED', policyVersion: 'v1' });
    }
    if (path === '/api/v1/consents/me/revoke' && method === 'POST') {
      userConsents.delete(body.purpose);
      return respond(200, { purpose: body.purpose, status: 'REVOKED', policyVersion: 'v1' });
    }
    if (path === '/api/v1/consents/me' && method === 'GET') {
      return respond(
        200,
        Array.from(userConsents).map((purpose) => ({
          purpose,
          status: 'GRANTED',
          policyVersion: 'v1',
        }))
      );
    }

    if (path === '/api/v1/organizations' && method === 'POST') {
      return respond(201, {
        id: 'org-100',
        name: body.name,
        gstin: body.gstin,
        pan: body.pan,
        tan: body.tan,
        status: 'ACTIVE',
        myRole: 'OWNER',
        createdAt: '2026-12-16T10:00:00Z',
      });
    }

    if (path === '/api/v1/organizations/org-100/consents' && method === 'POST') {
      orgConsents.add(body.purpose);
      return respond(201, { purpose: body.purpose, status: 'GRANTED', policyVersion: 'v1' });
    }

    if (path === '/api/v1/tax-inputs/individual/salary') {
      if (!userConsents.has('PERSONAL_TAX_ADVISORY')) {
        return respond(412, {
          status: 412,
          error: 'CONSENT_REQUIRED',
          message: 'Active PERSONAL_TAX_ADVISORY consent is required.',
        });
      }
      if (method === 'PUT') {
        if (body.financialYear === 'FY 2026-27') {
          return respond(400, {
            status: 400,
            error: 'UNSUPPORTED_TAX_YEAR',
            message: 'Unsupported financial year FY 2026-27.',
          });
        }
        salariesByFy.set(body.financialYear, { id: 'sal-1', ...body });
        return respond(200, salariesByFy.get(body.financialYear));
      }
      if (method === 'GET') {
        const found = salariesByFy.get(fyParam);
        if (!found) {
          return respond(404, {
            status: 404,
            error: 'NOT_FOUND',
            message: `Salary structure has not been saved for ${fyParam}.`,
          });
        }
        return respond(200, found);
      }
    }

    if (path === '/api/v1/tax-inputs/gig/streams') {
      if (!userConsents.has('GIG_TAX_PROCESSING')) {
        return respond(412, {
          status: 412,
          error: 'CONSENT_REQUIRED',
          message: 'Active GIG_TAX_PROCESSING consent is required.',
        });
      }
      if (method === 'POST') {
        const list = streamsByFy.get(body.financialYear) ?? [];
        const created = { id: `str-${list.length + 1}`, ...body };
        list.push(created);
        streamsByFy.set(body.financialYear, list);
        return respond(201, created);
      }
      if (method === 'GET') {
        const list = streamsByFy.get(fyParam) ?? [];
        return respond(200, {
          items: list,
          page: 0,
          size: 100,
          totalElements: list.length,
          totalPages: list.length > 0 ? 1 : 0,
          hasNext: false,
        });
      }
    }

    if (path === '/api/v1/organizations/org-100/tax-inputs/gst-quarters') {
      if (!orgConsents.has('CORPORATE_RECONCILIATION')) {
        return respond(412, {
          status: 412,
          error: 'CONSENT_REQUIRED',
          message: 'Active CORPORATE_RECONCILIATION consent is required.',
        });
      }
      if (method === 'PUT') {
        const list = gstByFy.get(body.financialYear) ?? [];
        const saved = {
          id: `gq-${body.quarter}`,
          organizationId: 'org-100',
          ...body,
          quarterLabel: `${body.quarter} Label`,
        };
        gstByFy.set(
          body.financialYear,
          [...list.filter((q) => q.quarter !== body.quarter), saved]
        );
        return respond(200, saved);
      }
      if (method === 'GET') {
        return respond(200, gstByFy.get(fyParam) ?? []);
      }
    }

    return respond(403, { status: 403, error: 'FORBIDDEN', message: 'Forbidden' });
  }) as typeof fetch;

  try {
    // Missing consent fails closed with 412 CONSENT_REQUIRED
    await assert.rejects(
      () => backendIndividualTaxInputsApi.getSalary('jwt', 'FY 2025-26'),
      (err: unknown) => err instanceof BackendApiError && err.isConsentRequired
    );

    // Grant PERSONAL_TAX_ADVISORY -> empty FY returns 404 NOT_FOUND
    await backendConsentsApi.grantMyConsent('jwt', 'PERSONAL_TAX_ADVISORY');
    await assert.rejects(
      () => backendIndividualTaxInputsApi.getSalary('jwt', 'FY 2025-26'),
      (err: unknown) => err instanceof BackendApiError && err.isNotFound
    );

    // Save FY 2025-26 salary; verify FY 2024-25 stays separate (404)
    await backendIndividualTaxInputsApi.upsertSalary('jwt', 'FY 2025-26', {
      basicMonthly: 90000,
      hraMonthly: 45000,
      specialAllowanceMonthly: 20000,
      ltaMonthly: 5000,
      annualBonus: 100000,
      otherAnnualIncome: 0,
      employeePfMonthly: 10800,
      employerPfMonthly: 10800,
      professionalTaxMonthly: 200,
      monthlyTds: 15000,
      monthlyRentPaid: 30000,
      ltaClaimedAnnual: 0,
      previousYearCtc: 1800000,
      previousMonthNetSalary: 120000,
    });
    const loaded25 = await backendIndividualTaxInputsApi.getSalary('jwt', 'FY 2025-26');
    assert.equal(loaded25.basicMonthly, 90000);

    await assert.rejects(
      () => backendIndividualTaxInputsApi.getSalary('jwt', 'FY 2024-25'),
      (err: unknown) => err instanceof BackendApiError && err.isNotFound
    );

    // Unsupported year returns 400 UNSUPPORTED_TAX_YEAR
    await assert.rejects(
      () =>
        backendIndividualTaxInputsApi.upsertSalary('jwt', 'FY 2026-27', loaded25),
      (err: unknown) => err instanceof BackendApiError && err.isUnsupportedTaxYear
    );

    // Revoking consent immediately blocks access again
    await backendConsentsApi.revokeMyConsent('jwt', 'PERSONAL_TAX_ADVISORY');
    await assert.rejects(
      () => backendIndividualTaxInputsApi.getSalary('jwt', 'FY 2025-26'),
      (err: unknown) => err instanceof BackendApiError && err.isConsentRequired
    );

    // Gig stream & Corporate GST quarter persistence
    await backendConsentsApi.grantMyConsent('jwt', 'GIG_TAX_PROCESSING');
    const createdStream = await backendGigTaxInputsApi.createStream('jwt', 'FY 2025-26', {
      clientOrPlatform: 'Design Retainer',
      streamType: 'Freelance Retainer',
      monthlyAvgPayout: 50000,
      ytdReceived: 250000,
      tdsDeductedRate: 10,
      tdsSection: '194J',
      gstApplicable: false,
    });
    assert.equal(createdStream.id, 'str-1');
    const all25 = await backendGigTaxInputsApi.listAllStreams('jwt', 'FY 2025-26');
    const all24 = await backendGigTaxInputsApi.listAllStreams('jwt', 'FY 2024-25');
    assert.equal(all25.items.length, 1);
    assert.equal(all24.items.length, 0);

    const org = await backendOrganizationsApi.create('jwt', { name: 'Synth Org Pvt Ltd' });
    assert.equal(org.myRole, 'OWNER');
    await backendConsentsApi.grantOrganizationConsent('jwt', org.id, 'CORPORATE_RECONCILIATION');
    const savedQ1 = await backendCorporateTaxInputsApi.upsertGstQuarter('jwt', org.id, 'FY 2025-26', {
      quarter: 'Q1 (Apr–Jun)',
      outputGst: 90000,
      inputTaxCredit: 60000,
      filedStatus: 'Filed (GSTR-3B)',
    });
    assert.equal(savedQ1.outputGst, 90000);
    assert.equal(savedQ1.filedStatus, 'Filed (GSTR-3B)');
  } finally {
    globalThis.fetch = originalFetch;
  }
});
