import assert from 'node:assert/strict';
import test from 'node:test';
import { runDemoSeed } from './seed-demo.mjs';

function createInMemoryBackendStub(options = {}) {
  const users = new Map();
  const profiles = new Map();
  const consents = new Map();
  const investments = new Map();
  const insurance = new Map();
  const assets = new Map();
  const liabilities = new Map();
  const transactions = new Map();
  const salaries = new Map();
  const deductions = new Map();
  const gigProfiles = new Map();
  const gigStreams = new Map();
  const gigExpenses = new Map();
  const orgs = new Map();
  const orgConsents = new Map();
  const corpSummaries = new Map();
  const corpDepts = new Map();
  const corpGst = new Map();
  let seq = 1;
  let failOnceOnPath = options.failOnceOnPath || null;

  const jsonRes = (status, body) => ({
    ok: status >= 200 && status < 300,
    status,
    async text() {
      return body === undefined ? '' : JSON.stringify(body);
    },
  });

  const paged = (arr) => ({ content: arr, totalElements: arr.length });

  const fetchImpl = async (url, init = {}) => {
    const parsedUrl = new URL(url);
    const p = parsedUrl.pathname;
    const method = (init.method || 'GET').toUpperCase();
    const body = init.body ? JSON.parse(init.body) : null;
    const authHeader = init.headers?.Authorization || '';
    const userId = authHeader.startsWith('Bearer tok-') ? authHeader.slice('Bearer tok-'.length) : null;

    if (failOnceOnPath && p === failOnceOnPath && method === 'POST') {
      failOnceOnPath = null;
      return jsonRes(500, { error: 'TRANSIENT_ERROR', message: 'Simulated partial failure.' });
    }

    // Mirror Spring MVC + FinanceSupport.requireValidFinancialYear query validation
    const fyParam = parsedUrl.searchParams.get('financialYear');
    if (fyParam !== null && !/^FY [0-9]{4}-[0-9]{2}$/.test(fyParam)) {
      return jsonRes(400, {
        error: 'BAD_REQUEST',
        message: "Financial year must be explicit in format 'FY YYYY-YY' (for example, 'FY 2025-26').",
      });
    }

    if (p === '/api/v1/health') {
      return jsonRes(200, { status: 'UP', database: 'UP' });
    }
    if (p === '/api/v1/auth/register' && method === 'POST') {
      if (users.has(body.email)) return jsonRes(409, { error: 'EMAIL_ALREADY_REGISTERED' });
      const u = { id: `u-${seq++}`, email: body.email, displayName: body.displayName, password: body.password };
      users.set(body.email, u);
      return jsonRes(201, { id: u.id, email: u.email, displayName: u.displayName });
    }
    if (p === '/api/v1/auth/login' && method === 'POST') {
      const u = users.get(body.email);
      if (!u || u.password !== body.password) return jsonRes(401, { error: 'INVALID_CREDENTIALS' });
      return jsonRes(200, {
        accessToken: `tok-${u.id}`,
        tokenType: 'Bearer',
        user: { id: u.id, email: u.email, displayName: u.displayName },
      });
    }
    if (!userId) return jsonRes(401, { error: 'UNAUTHORIZED' });

    if (p === '/api/v1/consents/me' && method === 'POST') {
      const map = consents.get(userId) || new Set();
      const isNew = !map.has(body.purpose);
      map.add(body.purpose);
      consents.set(userId, map);
      return jsonRes(isNew ? 201 : 200, { purpose: body.purpose, granted: true });
    }
    if (p === '/api/v1/profile') {
      if (method === 'GET') {
        const existing = profiles.get(userId);
        return jsonRes(200, existing ? { ...existing, profileInitialized: true } : { profileInitialized: false });
      }
      if (method === 'PUT') {
        profiles.set(userId, body);
        return jsonRes(200, { ...body, profileInitialized: true });
      }
    }

    const listMap = {
      '/api/v1/investments': investments,
      '/api/v1/insurance': insurance,
      '/api/v1/assets': assets,
      '/api/v1/liabilities': liabilities,
      '/api/v1/transactions': transactions,
      '/api/v1/tax-inputs/gig/streams': gigStreams,
      '/api/v1/tax-inputs/gig/expenses': gigExpenses,
    };
    if (listMap[p]) {
      if ((p === '/api/v1/tax-inputs/gig/streams' || p === '/api/v1/tax-inputs/gig/expenses') && method === 'GET') {
        if (!parsedUrl.searchParams.has('financialYear') || !parsedUrl.searchParams.has('page') || !parsedUrl.searchParams.has('size')) {
          return jsonRes(400, { error: 'BAD_REQUEST', message: 'Missing financialYear, page, or size parameter.' });
        }
      }
      const store = listMap[p];
      const arr = store.get(userId) || [];
      if (method === 'GET') return jsonRes(200, paged(arr));
      if (method === 'POST') {
        const item = { id: `rec-${seq++}`, ...body };
        arr.push(item);
        store.set(userId, arr);
        return jsonRes(201, item);
      }
    }

    if (p === '/api/v1/tax-inputs/individual/salary') {
      if (method === 'GET') return salaries.has(userId) ? jsonRes(200, salaries.get(userId)) : jsonRes(404, {});
      if (method === 'PUT') {
        salaries.set(userId, body);
        return jsonRes(200, body);
      }
    }
    if (p === '/api/v1/tax-inputs/individual/deductions') {
      if (method === 'GET') return deductions.has(userId) ? jsonRes(200, deductions.get(userId)) : jsonRes(404, {});
      if (method === 'PUT') {
        deductions.set(userId, body);
        return jsonRes(200, body);
      }
    }
    if (p === '/api/v1/tax-inputs/gig/profile') {
      if (method === 'GET') return gigProfiles.has(userId) ? jsonRes(200, gigProfiles.get(userId)) : jsonRes(404, {});
      if (method === 'PUT') {
        gigProfiles.set(userId, body);
        return jsonRes(200, body);
      }
    }
    if (p === '/api/v1/organizations') {
      const arr = orgs.get(userId) || [];
      if (method === 'GET') return jsonRes(200, arr);
      if (method === 'POST') {
        const org = { id: `org-${seq++}`, ...body };
        arr.push(org);
        orgs.set(userId, arr);
        return jsonRes(201, org);
      }
    }

    const orgMatch = p.match(/^\/api\/v1\/organizations\/([^/]+)\/(.+)$/);
    if (orgMatch) {
      const [, orgId, rest] = orgMatch;
      if (rest === 'consents' && method === 'POST') {
        const set = orgConsents.get(orgId) || new Set();
        const isNew = !set.has(body.purpose);
        set.add(body.purpose);
        orgConsents.set(orgId, set);
        return jsonRes(isNew ? 201 : 200, { purpose: body.purpose, granted: true });
      }
      if (rest === 'tax-inputs/summary') {
        if (method === 'GET') return corpSummaries.has(orgId) ? jsonRes(200, corpSummaries.get(orgId)) : jsonRes(404, {});
        if (method === 'PUT') {
          corpSummaries.set(orgId, body);
          return jsonRes(200, body);
        }
      }
      if (rest === 'tax-inputs/departments') {
        if (method === 'GET') {
          if (!parsedUrl.searchParams.has('financialYear') || !parsedUrl.searchParams.has('page') || !parsedUrl.searchParams.has('size')) {
            return jsonRes(400, { error: 'BAD_REQUEST', message: 'Missing financialYear, page, or size parameter.' });
          }
        }
        const arr = corpDepts.get(orgId) || [];
        if (method === 'GET') return jsonRes(200, paged(arr));
        if (method === 'POST') {
          const item = { id: `dept-${seq++}`, ...body };
          arr.push(item);
          corpDepts.set(orgId, arr);
          return jsonRes(201, item);
        }
      }
      if (rest === 'tax-inputs/gst-quarters') {
        const arr = corpGst.get(orgId) || [];
        if (method === 'GET') return jsonRes(200, arr);
        if (method === 'PUT') {
          arr.push(body);
          corpGst.set(orgId, arr);
          return jsonRes(200, body);
        }
      }
    }

    return jsonRes(404, { error: 'NOT_FOUND', path: p });
  };

  return { fetchImpl, users, profiles, investments, transactions, gigStreams, gigExpenses, orgs, corpDepts };
}

test('opt-in demo seed is idempotent and preserves user-edited data on rerun', async () => {
  const stub = createInMemoryBackendStub();
  const passwords = {
    individual: 'LocalTest#Ind1',
    gig: 'LocalTest#Gig1',
    corporate: 'LocalTest#Corp1',
  };

  const first = await runDemoSeed({
    baseUrl: 'http://localhost:8080',
    fetchImpl: stub.fetchImpl,
    passwords,
  });

  assert.equal(first.results.length, 3);
  assert.equal(first.results[0].status, 'created_logged_in');
  assert.equal(first.results[0].profileUpdated, true);
  assert.ok(first.results[0].investments.inserted > 0);
  assert.equal(first.results[2].extras.organizationCreated, true);
  assert.equal(first.results[2].extras.departmentsInserted, 4);
  assert.equal(first.results[2].extras.gstQuartersUpserted, 4);

  const indUser = stub.users.get('aarav.demo@taxsphere.local');
  const firstInvCount = stub.investments.get(indUser.id).length;
  // Simulate user editing their seeded profile
  stub.profiles.get(indUser.id).fullName = 'Edited Demo User';

  const second = await runDemoSeed({
    baseUrl: 'http://localhost:8080',
    fetchImpl: stub.fetchImpl,
    passwords,
  });

  assert.equal(second.results[0].status, 'existing_logged_in');
  assert.equal(second.results[0].profileUpdated, false);
  assert.equal(second.results[0].investments.inserted, 0);
  assert.equal(second.results[0].investments.skipped, true);
  assert.equal(second.results[2].extras.organizationCreated, false);
  assert.equal(second.results[2].extras.departmentsInserted, 0);
  assert.equal(second.results[2].extras.gstQuartersUpserted, 0);
  assert.equal(stub.investments.get(indUser.id).length, firstInvCount);
  assert.equal(stub.profiles.get(indUser.id).fullName, 'Edited Demo User');
});

test('demo seed leaves existing user accounts untouched when password mismatches', async () => {
  const stub = createInMemoryBackendStub();
  await runDemoSeed({
    baseUrl: 'http://localhost:8080',
    fetchImpl: stub.fetchImpl,
    passwords: {
      individual: 'InitialPwd#1',
      gig: 'InitialPwd#2',
      corporate: 'InitialPwd#3',
    },
  });

  const rerun = await runDemoSeed({
    baseUrl: 'http://localhost:8080',
    fetchImpl: stub.fetchImpl,
    passwords: {
      individual: 'DifferentPwd#9',
      gig: 'InitialPwd#2',
      corporate: 'InitialPwd#3',
    },
  });

  assert.equal(rerun.results[0].status, 'skipped_password_mismatch');
  assert.equal(rerun.results[1].status, 'existing_logged_in');
});

test('demo seed safely resumes after partial failure on gig streams without duplicates or overwriting edits', async () => {
  const stub = createInMemoryBackendStub({ failOnceOnPath: '/api/v1/tax-inputs/gig/streams' });
  const passwords = {
    individual: 'ResumePwd#1',
    gig: 'ResumePwd#2',
    corporate: 'ResumePwd#3',
  };

  await assert.rejects(
    () =>
      runDemoSeed({
        baseUrl: 'http://localhost:8080',
        fetchImpl: stub.fetchImpl,
        passwords,
      }),
    /Failed creating \/api\/v1\/tax-inputs\/gig\/streams/
  );

  // Individual completed, gig user/profile/investments were created before streams failed, corporate hasn't run yet
  const indUser = stub.users.get('aarav.demo@taxsphere.local');
  const gigUser = stub.users.get('kabir.demo@taxsphere.local');
  assert.ok(indUser);
  assert.ok(gigUser);
  assert.equal(stub.orgs.size, 0);
  stub.profiles.get(indUser.id).fullName = 'Edited Individual';
  const indTxnCountBefore = stub.transactions.get(indUser.id).length;
  const gigInvCountBefore = stub.investments.get(gigUser.id).length;

  // Rerun resumes cleanly without duplicating individual/gig data or overwriting edits
  const resumed = await runDemoSeed({
    baseUrl: 'http://localhost:8080',
    fetchImpl: stub.fetchImpl,
    passwords,
  });

  assert.equal(resumed.results[0].status, 'existing_logged_in');
  assert.equal(resumed.results[0].profileUpdated, false);
  assert.equal(resumed.results[1].status, 'existing_logged_in');
  assert.equal(resumed.results[1].profileUpdated, false);
  assert.ok(resumed.results[1].extras.gigStreams.inserted > 0);
  assert.ok(resumed.results[1].extras.gigExpenses.inserted > 0);
  assert.equal(resumed.results[2].status, 'created_logged_in');
  assert.equal(resumed.results[2].extras.organizationCreated, true);
  assert.equal(resumed.results[2].extras.departmentsInserted, 4);
  assert.equal(resumed.results[2].extras.gstQuartersUpserted, 4);
  assert.equal(stub.profiles.get(indUser.id).fullName, 'Edited Individual');
  assert.equal(stub.transactions.get(indUser.id).length, indTxnCountBefore);
  assert.equal(stub.investments.get(gigUser.id).length, gigInvCountBefore);
});
