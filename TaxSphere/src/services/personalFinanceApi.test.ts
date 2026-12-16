import assert from 'node:assert/strict';
import test from 'node:test';
import {
  BackendApiError,
  backendAssetsApi,
  backendInsuranceApi,
  backendInvestmentsApi,
  backendLiabilitiesApi,
  backendProfileApi,
  backendTransactionsApi,
  fetchAllPages,
  mapBackendAsset,
  mapBackendInsurance,
  mapBackendInvestment,
  mapBackendLiability,
  mapBackendProfile,
  mapBackendTransaction,
  storageApi,
  toBackendAssetRequest,
  toBackendInsuranceRequest,
  toBackendInvestmentRequest,
  toBackendLiabilityRequest,
  toBackendProfileRequest,
  toBackendTransactionRequest,
} from './api.ts';

test('profile and personal-finance DTO mappers round-trip backend enums and nullable fields', () => {
  const mappedProfile = mapBackendProfile({
    userId: 'u-1',
    email: 'newuser@example.com',
    fullName: 'Ananya Rao',
    phone: null,
    pan: null,
    dateOfBirth: null,
    city: null,
    isMetroCity: false,
    residencyStatus: 'RESIDENT',
    preferredRegime: 'NEW',
    employerName: null,
    designation: null,
    employeeId: null,
    uan: null,
    employerTan: null,
    joiningDate: null,
    profileInitialized: false,
    updatedAt: '2026-12-16T10:00:00Z',
  });
  assert.equal(mappedProfile.residencyStatus, 'Resident');
  assert.equal(mappedProfile.preferredRegime, 'new');
  assert.equal(mappedProfile.pan, '');
  assert.equal(mappedProfile.dateOfBirth, '');

  const profileReq = toBackendProfileRequest({
    ...mappedProfile,
    pan: '  zzzts1234d ',
    residencyStatus: 'RNOR',
    preferredRegime: 'old',
    phone: '  ',
    dateOfBirth: '',
  });
  assert.equal(profileReq.pan, 'ZZZTS1234D');
  assert.equal(profileReq.residencyStatus, 'RNOR');
  assert.equal(profileReq.preferredRegime, 'OLD');
  assert.equal(profileReq.phone, null);
  assert.equal(profileReq.dateOfBirth, null);

  const inv = mapBackendInvestment({
    id: 'inv-1',
    name: 'Nifty 50 Index',
    category: 'MUTUAL_FUNDS',
    investedAmount: 100000,
    currentValue: 118500,
    realizedGain: 0,
    investmentDate: '2025-04-10',
    maturityDate: null,
    monthlySip: 5000,
    taxSection: 'SECTION_80CCD_1B',
    notes: null,
  });
  assert.equal(inv.category, 'Mutual Funds');
  assert.equal(inv.taxSection, '80CCD(1B)');
  assert.equal(inv.maturityDate, undefined);
  assert.equal(toBackendInvestmentRequest(inv).category, 'MUTUAL_FUNDS');
  assert.equal(toBackendInvestmentRequest(inv).taxSection, 'SECTION_80CCD_1B');

  const ins = mapBackendInsurance({
    id: 'ins-1',
    provider: 'HDFC ERGO',
    policyName: 'Optima Secure',
    policyNumber: 'POL-1',
    category: 'HEALTH_INSURANCE',
    coverageAmount: 1000000,
    annualPremium: 18000,
    paymentFrequency: 'SEMI_ANNUAL',
    startDate: '2025-04-01',
    renewalDate: '2026-04-01',
    expiryDate: '2027-03-31',
    nomineeName: 'Rohan Rao',
    nomineeRelation: 'Spouse',
    taxSection: 'SECTION_80D_SELF',
  });
  assert.equal(ins.category, 'Health Insurance');
  assert.equal(ins.paymentFrequency, 'Semi-Annual');
  assert.equal(ins.taxSection, '80D (Self)');
  assert.equal(toBackendInsuranceRequest(ins).taxSection, 'SECTION_80D_SELF');

  const txn = mapBackendTransaction({
    id: 'txn-1',
    date: '2025-11-15',
    description: 'Salary',
    category: 'SALARY_CREDIT',
    type: 'CREDIT',
    amount: 120000,
    paymentMethod: 'BANK_TRANSFER_NEFT',
    status: 'COMPLETED',
    financialYear: 'FY 2025-26',
  });
  assert.equal(txn.category, 'Salary Credit');
  assert.equal(txn.type, 'Credit');
  assert.equal(txn.paymentMethod, 'Bank Transfer (NEFT)');
  assert.equal(txn.status, 'Completed');
  assert.equal(toBackendTransactionRequest(txn).paymentMethod, 'BANK_TRANSFER_NEFT');

  const asset = mapBackendAsset({
    id: 'ast-1',
    name: 'SBI FD',
    category: 'BANK_DEPOSITS',
    purchaseValue: 200000,
    currentValue: 215000,
    purchaseDate: '2024-06-01',
    valuationMethod: 'FIXED_DEPOSIT_PRINCIPAL',
    locationOrInstitution: null,
  });
  assert.equal(asset.category, 'Bank Deposits');
  assert.equal(asset.valuationMethod, 'Fixed Deposit / Principal');
  assert.equal(toBackendAssetRequest(asset).valuationMethod, 'FIXED_DEPOSIT_PRINCIPAL');

  const liab = mapBackendLiability({
    id: 'lia-1',
    name: 'Home Loan',
    lender: 'SBI',
    category: 'HOME_LOANS',
    outstandingBalance: 1500000,
    originalPrincipal: 2000000,
    monthlyEmi: 22000,
    interestRate: 8.5,
    remainingTenureMonths: 96,
    annualInterestPaid: null,
  });
  assert.equal(liab.category, 'Home Loans');
  assert.equal(liab.annualInterestPaid, undefined);
  assert.equal(toBackendLiabilityRequest(liab).category, 'HOME_LOANS');
});

test('fetchAllPages collects across multiple backend pages without dropping records', async () => {
  const result = await fetchAllPages(async (page) => {
    if (page === 0) {
      return {
        items: [{ id: '1' }, { id: '2' }],
        page: 0,
        size: 2,
        totalElements: 3,
        totalPages: 2,
        hasNext: true,
      };
    }
    return {
      items: [{ id: '3' }],
      page: 1,
      size: 2,
      totalElements: 3,
      totalPages: 2,
      hasNext: false,
    };
  }, 2);

  assert.equal(result.totalElements, 3);
  assert.deepEqual(
    result.items.map((x) => x.id),
    ['1', '2', '3']
  );
});

test('empty new account gets empty PostgreSQL collections and preserves legacy localStorage untouched', async () => {
  const localMap = new Map<string, string>();
  localMap.set(
    'taxsphere_financial_state_v2_individual',
    JSON.stringify({ persona: 'individual', isDemoData: false, marker: 'preserved-v2' })
  );
  Object.defineProperty(globalThis, 'localStorage', {
    value: {
      getItem: (k: string) => localMap.get(k) ?? null,
      setItem: (k: string, v: string) => localMap.set(k, v),
      removeItem: (k: string) => localMap.delete(k),
    },
    configurable: true,
  });

  const originalFetch = globalThis.fetch;
  globalThis.fetch = (async (input: string | URL) => {
    const url = typeof input === 'string' ? input : input.toString();
    const okJson = (status: number, body: unknown) =>
      ({
        ok: true,
        status,
        async text() {
          return JSON.stringify(body);
        },
      }) as Response;

    if (url === '/api/v1/profile') {
      return okJson(200, {
        userId: 'u-empty',
        email: 'fresh@example.com',
        fullName: 'Fresh User',
        phone: null,
        pan: null,
        dateOfBirth: null,
        city: null,
        isMetroCity: false,
        residencyStatus: 'RESIDENT',
        preferredRegime: 'NEW',
        employerName: null,
        designation: null,
        employeeId: null,
        uan: null,
        employerTan: null,
        joiningDate: null,
        profileInitialized: false,
        updatedAt: '2026-12-16T10:00:00Z',
      });
    }
    return okJson(200, {
      items: [],
      page: 0,
      size: 100,
      totalElements: 0,
      totalPages: 0,
      hasNext: false,
    });
  }) as typeof fetch;

  try {
    const [profileRes, inv, ins, txns, ast, lia] = await Promise.all([
      backendProfileApi.get('tok-fresh'),
      backendInvestmentsApi.listAll('tok-fresh'),
      backendInsuranceApi.listAll('tok-fresh'),
      backendTransactionsApi.listAll('tok-fresh'),
      backendAssetsApi.listAll('tok-fresh'),
      backendLiabilitiesApi.listAll('tok-fresh'),
    ]);

    assert.equal(profileRes.profileInitialized, false);
    assert.equal(profileRes.profile.email, 'fresh@example.com');
    assert.equal(profileRes.profile.pan, '');
    assert.equal(inv.items.length, 0);
    assert.equal(ins.items.length, 0);
    assert.equal(txns.items.length, 0);
    assert.equal(ast.items.length, 0);
    assert.equal(lia.items.length, 0);

    // Legacy v2 state must remain untouched for manual export
    const preserved = storageApi.loadLegacyState('individual') as unknown as { marker?: string };
    assert.equal(preserved?.marker, 'preserved-v2');
  } finally {
    globalThis.fetch = originalFetch;
  }
});

test('CRUD persistence, pagination params, validation 400, 401 expiry, and 503 unavailability behave cleanly', async () => {
  const dbTxns: Array<Record<string, unknown>> = [];
  const requestedUrls: string[] = [];
  let forceMode: 'normal' | 'expired' | 'offline' = 'normal';

  const originalFetch = globalThis.fetch;
  globalThis.fetch = (async (input: string | URL, init?: RequestInit) => {
    if (forceMode === 'offline') {
      throw new TypeError('connect ECONNREFUSED');
    }
    const url = typeof input === 'string' ? input : input.toString();
    requestedUrls.push(url);
    const method = init?.method || 'GET';
    const auth = (init?.headers as Record<string, string>)?.Authorization;
    const body = init?.body ? JSON.parse(String(init.body)) : null;

    const respond = (status: number, payload?: unknown) =>
      ({
        ok: status >= 200 && status < 300,
        status,
        async text() {
          return payload !== undefined ? JSON.stringify(payload) : '';
        },
      }) as Response;

    if (forceMode === 'expired' || auth !== 'Bearer valid-jwt') {
      return respond(401, {
        status: 401,
        error: 'TOKEN_EXPIRED',
        message: 'Token has expired.',
      });
    }

    if (url === '/api/v1/profile' && method === 'PUT') {
      if (body.pan && !/^[A-Z]{5}[0-9]{4}[A-Z]$/.test(body.pan)) {
        return respond(400, {
          status: 400,
          error: 'VALIDATION_FAILED',
          message: 'Request validation failed.',
          details: [{ field: 'pan', message: 'PAN must be a valid 10-character Indian PAN.' }],
        });
      }
      return respond(200, {
        userId: 'u-1',
        email: 'user@example.com',
        ...body,
        profileInitialized: true,
        updatedAt: '2026-12-16T10:15:00Z',
      });
    }

    if (url.startsWith('/api/v1/transactions') && method === 'POST') {
      const created = { id: `txn-${dbTxns.length + 1}`, ...body };
      dbTxns.push(created);
      return respond(201, created);
    }

    if (url.startsWith('/api/v1/transactions/') && method === 'PUT') {
      const id = url.split('/').pop()!;
      const idx = dbTxns.findIndex((t) => t.id === id);
      if (idx === -1) return respond(404, { status: 404, error: 'NOT_FOUND', message: 'Not found' });
      dbTxns[idx] = { id, ...body };
      return respond(200, dbTxns[idx]);
    }

    if (url.startsWith('/api/v1/transactions/') && method === 'DELETE') {
      const id = url.split('/').pop()!;
      const idx = dbTxns.findIndex((t) => t.id === id);
      if (idx === -1) return respond(404, { status: 404, error: 'NOT_FOUND', message: 'Not found' });
      dbTxns.splice(idx, 1);
      return respond(204);
    }

    if (url.startsWith('/api/v1/transactions') && method === 'GET') {
      return respond(200, {
        items: dbTxns,
        page: 1,
        size: 10,
        totalElements: dbTxns.length,
        totalPages: 1,
        hasNext: false,
      });
    }

    return respond(404, { status: 404, error: 'NOT_FOUND', message: 'Not found' });
  }) as typeof fetch;

  try {
    // 1. Validation 400 error preserves details
    await assert.rejects(
      () =>
        backendProfileApi.update('valid-jwt', {
          fullName: 'Test User',
          email: 'user@example.com',
          phone: '',
          pan: 'BADPAN',
          dateOfBirth: '',
          city: 'Pune',
          isMetroCity: false,
          residencyStatus: 'Resident',
          employerName: '',
          designation: '',
          employeeId: '',
          uan: '',
          employerTan: '',
          joiningDate: '',
          avatarUrl: '',
          preferredRegime: 'new',
        }),
      (err: unknown) =>
        err instanceof BackendApiError &&
        err.status === 400 &&
        err.details[0]?.field === 'pan' &&
        err.message.includes('PAN must be a valid 10-character Indian PAN')
    );

    // 2. Transaction create -> paginated list query -> update -> delete
    const created = await backendTransactionsApi.create('valid-jwt', {
      date: '2025-11-18',
      description: 'ELSS SIP',
      category: 'Investments',
      type: 'Debit',
      amount: 10000,
      paymentMethod: 'UPI',
      status: 'Completed',
      financialYear: 'FY 2025-26',
    });
    assert.equal(created.id, 'txn-1');

    const pageRes = await backendTransactionsApi.listPage('valid-jwt', {
      category: 'Investments',
      type: 'Debit',
      financialYear: 'FY 2025-26',
      query: 'ELSS',
      sortBy: 'amount',
      sortDir: 'asc',
      page: 1,
      size: 10,
    });
    assert.equal(pageRes.items.length, 1);
    const listUrl = requestedUrls.find((u) => u.startsWith('/api/v1/transactions?'))!;
    assert.ok(listUrl.includes('category=INVESTMENTS'));
    assert.ok(listUrl.includes('type=DEBIT'));
    assert.ok(listUrl.includes('financialYear=FY+2025-26'));
    assert.ok(listUrl.includes('query=ELSS'));
    assert.ok(listUrl.includes('sortBy=amount'));
    assert.ok(listUrl.includes('sortDir=asc'));
    assert.ok(listUrl.includes('page=1'));
    assert.ok(listUrl.includes('size=10'));

    const updated = await backendTransactionsApi.update('valid-jwt', created.id, {
      ...created,
      amount: 12500,
    });
    assert.equal(updated.amount, 12500);

    await backendTransactionsApi.delete('valid-jwt', created.id);
    assert.equal(dbTxns.length, 0);

    // 3. Token expiry (401)
    forceMode = 'expired';
    await assert.rejects(
      () => backendTransactionsApi.listPage('valid-jwt'),
      (err: unknown) => err instanceof BackendApiError && err.status === 401 && err.isAuthFailure
    );

    // 4. Backend unavailable (503)
    forceMode = 'offline';
    await assert.rejects(
      () => backendProfileApi.get('valid-jwt'),
      (err: unknown) =>
        err instanceof BackendApiError && err.status === 503 && err.isBackendUnavailable
    );
  } finally {
    globalThis.fetch = originalFetch;
  }
});
