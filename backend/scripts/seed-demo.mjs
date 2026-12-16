import crypto from 'node:crypto';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import {
  DEFAULT_DEMO_SEED,
  generateSyntheticDemoState,
} from '../../TaxSphere/src/data/mockGenerator.ts';

function generateLocalPassword() {
  return `Demo-${crypto.randomBytes(9).toString('base64url')}!1`;
}

function resolvePasswordForPersona(persona, overrides = {}) {
  if (overrides[persona]) {
    return { password: overrides[persona], generated: false };
  }
  const perPersonaEnv = {
    individual: process.env.TAXSPHERE_DEMO_INDIVIDUAL_PASSWORD,
    gig: process.env.TAXSPHERE_DEMO_GIG_PASSWORD,
    corporate: process.env.TAXSPHERE_DEMO_CORP_PASSWORD,
  }[persona];

  if (perPersonaEnv && perPersonaEnv.trim().length >= 8) {
    return { password: perPersonaEnv.trim(), generated: false };
  }
  if (process.env.TAXSPHERE_DEMO_PASSWORD && process.env.TAXSPHERE_DEMO_PASSWORD.trim().length >= 8) {
    return { password: process.env.TAXSPHERE_DEMO_PASSWORD.trim(), generated: false };
  }
  return { password: generateLocalPassword(), generated: true };
}

function sanitizeTwelveDigitUan(raw) {
  return typeof raw === 'string' && /^[0-9]{12}$/.test(raw) ? raw : null;
}

function sanitizeTenCharTan(raw) {
  return typeof raw === 'string' && /^[A-Z]{4}[0-9]{5}[A-Z]$/.test(raw) ? raw : null;
}

function sanitizeTenCharPan(raw) {
  return typeof raw === 'string' && /^[A-Z]{5}[0-9]{4}[A-Z]$/.test(raw) ? raw : null;
}

async function apiJson(fetchImpl, baseUrl, route, options = {}) {
  const headers = { Accept: 'application/json' };
  if (options.body !== undefined) {
    headers['Content-Type'] = 'application/json';
  }
  if (options.token) {
    headers['Authorization'] = `Bearer ${options.token}`;
  }
  const res = await fetchImpl(`${baseUrl}${route}`, {
    method: options.method || 'GET',
    headers,
    body: options.body !== undefined ? JSON.stringify(options.body) : undefined,
  });
  const text = await res.text();
  let data = null;
  if (text) {
    try {
      data = JSON.parse(text);
    } catch {
      data = { raw: text };
    }
  }
  return { ok: res.ok, status: res.status, data };
}

async function authenticateOrRegisterDemoUser(fetchImpl, baseUrl, { email, displayName, password }) {
  const loginFirst = await apiJson(fetchImpl, baseUrl, '/api/v1/auth/login', {
    method: 'POST',
    body: { email, password },
  });
  if (loginFirst.ok && loginFirst.data?.accessToken) {
    return { status: 'existing_logged_in', token: loginFirst.data.accessToken, user: loginFirst.data.user };
  }

  const reg = await apiJson(fetchImpl, baseUrl, '/api/v1/auth/register', {
    method: 'POST',
    body: { email, password, displayName },
  });
  if (reg.status === 409) {
    return {
      status: 'skipped_password_mismatch',
      reason:
        'User already exists in PostgreSQL with a different password; existing records were left untouched.',
    };
  }
  if (!reg.ok) {
    throw new Error(`Registration failed for ${email} (${reg.status}): ${JSON.stringify(reg.data)}`);
  }

  const loginAfter = await apiJson(fetchImpl, baseUrl, '/api/v1/auth/login', {
    method: 'POST',
    body: { email, password },
  });
  if (!loginAfter.ok || !loginAfter.data?.accessToken) {
    throw new Error(`Login after registration failed for ${email} (${loginAfter.status}).`);
  }
  return { status: 'created_logged_in', token: loginAfter.data.accessToken, user: loginAfter.data.user };
}

async function seedUserConsents(fetchImpl, baseUrl, token, purposes) {
  let grantedCount = 0;
  for (const purpose of purposes) {
    const res = await apiJson(fetchImpl, baseUrl, '/api/v1/consents/me', {
      method: 'POST',
      token,
      body: {
        purpose,
        policyVersion: 'v1',
        note: 'Explicit opt-in synthetic demo seed',
      },
    });
    if (!res.ok) {
      throw new Error(`Consent ${purpose} failed (${res.status}): ${JSON.stringify(res.data)}`);
    }
    if (res.status === 201) grantedCount += 1;
  }
  return grantedCount;
}

function appendQueryParams(pathWithOptionalQuery, params) {
  const separator = pathWithOptionalQuery.includes('?') ? '&' : '?';
  const search = new URLSearchParams(params);
  return `${pathWithOptionalQuery}${separator}${search.toString()}`;
}

async function seedPagedCollectionIfEmpty(fetchImpl, baseUrl, token, listPath, createPath, items) {
  const existing = await apiJson(
    fetchImpl,
    baseUrl,
    appendQueryParams(listPath, { page: '0', size: '1' }),
    { token }
  );
  if (!existing.ok) {
    throw new Error(`Failed reading ${listPath} (${existing.status}): ${JSON.stringify(existing.data)}`);
  }
  if ((existing.data?.totalElements ?? 0) > 0) {
    return { inserted: 0, skipped: true };
  }
  let inserted = 0;
  for (const item of items) {
    const created = await apiJson(fetchImpl, baseUrl, createPath, {
      method: 'POST',
      token,
      body: item,
    });
    if (!created.ok) {
      throw new Error(`Failed creating ${createPath} (${created.status}): ${JSON.stringify(created.data)}`);
    }
    inserted += 1;
  }
  return { inserted, skipped: false };
}

export async function runDemoSeed(options = {}) {
  const baseUrl = (
    options.baseUrl ||
    process.env.TAXSPHERE_BACKEND_URL ||
    'http://localhost:8080'
  ).replace(/\/+$/, '');
  const fetchImpl = options.fetchImpl || globalThis.fetch;
  const seed = options.seed ?? DEFAULT_DEMO_SEED;
  const passwordOverrides = options.passwords || {};

  const health = await apiJson(fetchImpl, baseUrl, '/api/v1/health');
  if (!health.ok || health.data?.status !== 'UP' || health.data?.database === 'DOWN') {
    throw new Error(
      `Backend health check failed at ${baseUrl}/api/v1/health (${health.status}): ${JSON.stringify(health.data)}`
    );
  }

  const results = [];
  const personas = ['individual', 'gig', 'corporate'];

  for (const persona of personas) {
    const demoState = generateSyntheticDemoState(persona, seed);
    const { password, generated } = resolvePasswordForPersona(persona, passwordOverrides);

    const auth = await authenticateOrRegisterDemoUser(fetchImpl, baseUrl, {
      email: demoState.profile.email,
      displayName: demoState.profile.fullName,
      password,
    });

    if (auth.status === 'skipped_password_mismatch') {
      results.push({
        persona,
        email: demoState.profile.email,
        status: auth.status,
        reason: auth.reason,
        generatedPassword: null,
      });
      continue;
    }

    const token = auth.token;
    const fy = encodeURIComponent(demoState.selectedFY);

    const consentPurposes =
      persona === 'individual'
        ? ['PERSONAL_TAX_ADVISORY', 'AI_FINANCIAL_CONTEXT']
        : persona === 'gig'
        ? ['GIG_TAX_PROCESSING', 'AI_FINANCIAL_CONTEXT']
        : ['AI_FINANCIAL_CONTEXT'];
    const consentsGranted = await seedUserConsents(fetchImpl, baseUrl, token, consentPurposes);

    // Profile (only initialize if !profileInitialized)
    let profileUpdated = false;
    const profileCheck = await apiJson(fetchImpl, baseUrl, '/api/v1/profile', { token });
    if (profileCheck.ok && profileCheck.data?.profileInitialized === false) {
      const p = demoState.profile;
      const putProfile = await apiJson(fetchImpl, baseUrl, '/api/v1/profile', {
        method: 'PUT',
        token,
        body: {
          fullName: p.fullName,
          phone: p.phone,
          pan: sanitizeTenCharPan(p.pan),
          dateOfBirth: p.dateOfBirth,
          city: p.city,
          isMetroCity: p.isMetroCity,
          residencyStatus: p.residencyStatus,
          preferredRegime: p.preferredRegime,
          employerName: p.employerName,
          designation: p.designation,
          employeeId: p.employeeId,
          uan: sanitizeTwelveDigitUan(p.uan),
          employerTan: sanitizeTenCharTan(p.employerTan),
          joiningDate: p.joiningDate,
        },
      });
      if (!putProfile.ok) {
        throw new Error(`Profile update failed (${putProfile.status}): ${JSON.stringify(putProfile.data)}`);
      }
      profileUpdated = true;
    }

    const investments = await seedPagedCollectionIfEmpty(
      fetchImpl,
      baseUrl,
      token,
      '/api/v1/investments',
      '/api/v1/investments',
      demoState.investments.map((i) => ({
        name: i.name,
        category: i.category,
        investedAmount: i.investedAmount,
        currentValue: i.currentValue,
        realizedGain: i.realizedGain,
        investmentDate: i.investmentDate,
        maturityDate: i.maturityDate || null,
        monthlySip: i.monthlySip ?? 0,
        taxSection: i.taxSection || 'None',
        notes: 'Synthetic demo holding',
      }))
    );

    const insurance = await seedPagedCollectionIfEmpty(
      fetchImpl,
      baseUrl,
      token,
      '/api/v1/insurance',
      '/api/v1/insurance',
      demoState.insurance.map((ins) => ({
        provider: ins.provider,
        policyName: ins.policyName,
        policyNumber: ins.policyNumber,
        category: ins.category,
        coverageAmount: ins.coverageAmount,
        annualPremium: ins.annualPremium,
        paymentFrequency: ins.paymentFrequency,
        startDate: ins.startDate,
        renewalDate: ins.renewalDate,
        expiryDate: ins.expiryDate,
        nomineeName: ins.nomineeName,
        nomineeRelation: ins.nomineeRelation,
        taxSection: ins.taxSection || 'None',
      }))
    );

    const assets = await seedPagedCollectionIfEmpty(
      fetchImpl,
      baseUrl,
      token,
      '/api/v1/assets',
      '/api/v1/assets',
      demoState.assets.map((a) => ({
        name: a.name,
        category: a.category,
        purchaseValue: a.purchaseValue,
        currentValue: a.currentValue,
        purchaseDate: a.purchaseDate,
        valuationMethod: a.valuationMethod,
        locationOrInstitution: a.locationOrInstitution || null,
      }))
    );

    const liabilities = await seedPagedCollectionIfEmpty(
      fetchImpl,
      baseUrl,
      token,
      '/api/v1/liabilities',
      '/api/v1/liabilities',
      demoState.liabilities.map((l) => ({
        name: l.name,
        lender: l.lender,
        category: l.category,
        outstandingBalance: l.outstandingBalance,
        originalPrincipal: l.originalPrincipal,
        monthlyEmi: l.monthlyEmi,
        interestRate: l.interestRate,
        remainingTenureMonths: l.remainingTenureMonths,
        annualInterestPaid: l.annualInterestPaid ?? null,
      }))
    );

    // Representative sample (latest 15 transactions from selected FY)
    const representativeTxns = demoState.transactions
      .filter((t) => t.financialYear === demoState.selectedFY)
      .slice(0, 15)
      .map((t) => ({
        date: t.date,
        description: t.description,
        category: t.category,
        type: t.type,
        amount: t.amount,
        paymentMethod: t.paymentMethod,
        status: t.status,
        financialYear: t.financialYear,
      }));
    const transactions = await seedPagedCollectionIfEmpty(
      fetchImpl,
      baseUrl,
      token,
      '/api/v1/transactions',
      '/api/v1/transactions',
      representativeTxns
    );

    const extras = {};

    if (persona === 'individual') {
      const salCheck = await apiJson(
        fetchImpl,
        baseUrl,
        `/api/v1/tax-inputs/individual/salary?financialYear=${fy}`,
        { token }
      );
      if (salCheck.status === 404) {
        const putSal = await apiJson(
          fetchImpl,
          baseUrl,
          '/api/v1/tax-inputs/individual/salary',
          {
            method: 'PUT',
            token,
            body: { financialYear: demoState.selectedFY, ...demoState.salary },
          }
        );
        if (!putSal.ok) {
          throw new Error(`Salary seed failed (${putSal.status}): ${JSON.stringify(putSal.data)}`);
        }
        extras.salarySeeded = true;
      } else {
        extras.salarySeeded = false;
      }

      const dedCheck = await apiJson(
        fetchImpl,
        baseUrl,
        `/api/v1/tax-inputs/individual/deductions?financialYear=${fy}`,
        { token }
      );
      if (dedCheck.status === 404) {
        const putDed = await apiJson(
          fetchImpl,
          baseUrl,
          '/api/v1/tax-inputs/individual/deductions',
          {
            method: 'PUT',
            token,
            body: { financialYear: demoState.selectedFY, ...demoState.taxDeductions },
          }
        );
        if (!putDed.ok) {
          throw new Error(`Deductions seed failed (${putDed.status}): ${JSON.stringify(putDed.data)}`);
        }
        extras.deductionsSeeded = true;
      } else {
        extras.deductionsSeeded = false;
      }
    }

    if (persona === 'gig') {
      const gpCheck = await apiJson(
        fetchImpl,
        baseUrl,
        `/api/v1/tax-inputs/gig/profile?financialYear=${fy}`,
        { token }
      );
      if (gpCheck.status === 404) {
        const g = demoState.gig;
        const putGp = await apiJson(fetchImpl, baseUrl, '/api/v1/tax-inputs/gig/profile', {
          method: 'PUT',
          token,
          body: {
            financialYear: demoState.selectedFY,
            professionTitle: g.professionTitle,
            presumptiveScheme: g.presumptiveScheme,
            gstRegistered: g.gstRegistered,
            gstThreshold: g.gstThreshold,
            quarterlyAdvancePaid: g.quarterlyAdvancePaid,
          },
        });
        if (!putGp.ok) {
          throw new Error(`Gig profile seed failed (${putGp.status}): ${JSON.stringify(putGp.data)}`);
        }
        extras.gigProfileSeeded = true;
      } else {
        extras.gigProfileSeeded = false;
      }

      extras.gigStreams = await seedPagedCollectionIfEmpty(
        fetchImpl,
        baseUrl,
        token,
        `/api/v1/tax-inputs/gig/streams?financialYear=${fy}`,
        '/api/v1/tax-inputs/gig/streams',
        demoState.gig.streams.map((s) => ({
          financialYear: demoState.selectedFY,
          clientOrPlatform: s.clientOrPlatform,
          streamType: s.streamType,
          monthlyAvgPayout: s.monthlyAvgPayout,
          ytdReceived: s.ytdReceived,
          tdsDeductedRate: s.tdsDeductedRate,
          tdsSection: s.tdsSection,
          gstApplicable: s.gstApplicable,
        }))
      );

      extras.gigExpenses = await seedPagedCollectionIfEmpty(
        fetchImpl,
        baseUrl,
        token,
        `/api/v1/tax-inputs/gig/expenses?financialYear=${fy}`,
        '/api/v1/tax-inputs/gig/expenses',
        demoState.gig.expenses.map((ex) => ({
          financialYear: demoState.selectedFY,
          category: ex.category,
          description: ex.description,
          annualAmount: ex.annualAmount,
          deductiblePercent: ex.deductiblePercent,
        }))
      );
    }

    if (persona === 'corporate') {
      const orgsRes = await apiJson(fetchImpl, baseUrl, '/api/v1/organizations', { token });
      if (!orgsRes.ok) {
        throw new Error(`List organizations failed (${orgsRes.status}): ${JSON.stringify(orgsRes.data)}`);
      }
      let org = Array.isArray(orgsRes.data) && orgsRes.data.length > 0 ? orgsRes.data[0] : null;
      let orgCreated = false;
      const c = demoState.corporate;
      if (!org) {
        const createOrg = await apiJson(fetchImpl, baseUrl, '/api/v1/organizations', {
          method: 'POST',
          token,
          body: {
            name: c.companyName,
            gstin: c.gstin,
            pan: sanitizeTenCharPan(demoState.profile.pan),
            tan: c.tan,
          },
        });
        if (!createOrg.ok) {
          throw new Error(`Create organization failed (${createOrg.status}): ${JSON.stringify(createOrg.data)}`);
        }
        org = createOrg.data;
        orgCreated = true;
      }

      for (const orgPurpose of ['CORPORATE_RECONCILIATION', 'AI_FINANCIAL_CONTEXT']) {
        const orgConsent = await apiJson(
          fetchImpl,
          baseUrl,
          `/api/v1/organizations/${org.id}/consents`,
          {
            method: 'POST',
            token,
            body: {
              purpose: orgPurpose,
              policyVersion: 'v1',
              note: 'Explicit opt-in synthetic demo seed',
            },
          }
        );
        if (!orgConsent.ok) {
          throw new Error(
            `Org consent ${orgPurpose} failed (${orgConsent.status}): ${JSON.stringify(orgConsent.data)}`
          );
        }
      }

      const summaryCheck = await apiJson(
        fetchImpl,
        baseUrl,
        `/api/v1/organizations/${org.id}/tax-inputs/summary?financialYear=${fy}`,
        { token }
      );
      let corpSummarySeeded = false;
      if (summaryCheck.status === 404) {
        const putSummary = await apiJson(
          fetchImpl,
          baseUrl,
          `/api/v1/organizations/${org.id}/tax-inputs/summary`,
          {
            method: 'PUT',
            token,
            body: {
              financialYear: demoState.selectedFY,
              companyName: c.companyName,
              cin: c.cin,
              gstin: c.gstin,
              tan: c.tan,
              incorporationDate: c.incorporationDate,
              taxSection: c.taxSection,
              annualGrossRevenue: c.annualGrossRevenue,
              annualOperatingExpenses: c.annualOperatingExpenses,
              annualDepreciationITAct: c.annualDepreciationITAct,
              annualInterestExpense: c.annualInterestExpense,
              previousYearRevenue: c.previousYearRevenue,
              advanceTaxPaidCorporate: c.advanceTaxPaidCorporate,
              tdsReceivable26AS: c.tdsReceivable26AS,
            },
          }
        );
        if (!putSummary.ok) {
          throw new Error(
            `Corporate summary seed failed (${putSummary.status}): ${JSON.stringify(putSummary.data)}`
          );
        }
        corpSummarySeeded = true;
      }

      const deptsListPath = `/api/v1/organizations/${org.id}/tax-inputs/departments?financialYear=${fy}`;
      const deptsCheck = await apiJson(
        fetchImpl,
        baseUrl,
        appendQueryParams(deptsListPath, { page: '0', size: '1' }),
        { token }
      );
      if (!deptsCheck.ok) {
        throw new Error(
          `List departments failed (${deptsCheck.status}): ${JSON.stringify(deptsCheck.data)}`
        );
      }
      const existingDeptTotal = deptsCheck.data?.totalElements ?? (
        Array.isArray(deptsCheck.data?.content) ? deptsCheck.data.content.length : 0
      );
      let deptsInserted = 0;
      if (existingDeptTotal === 0) {
        for (const dept of c.departments) {
          const postDept = await apiJson(
            fetchImpl,
            baseUrl,
            `/api/v1/organizations/${org.id}/tax-inputs/departments`,
            {
              method: 'POST',
              token,
              body: {
                financialYear: demoState.selectedFY,
                department: dept.department,
                headcount: dept.headcount,
                monthlyGrossPayroll: dept.monthlyGrossPayroll,
                monthlyTds192: dept.monthlyTds192,
                monthlyEmployerPf: dept.monthlyEmployerPf,
              },
            }
          );
          if (!postDept.ok) {
            throw new Error(
              `Department seed failed (${postDept.status}): ${JSON.stringify(postDept.data)}`
            );
          }
          deptsInserted += 1;
        }
      }

      const gstCheck = await apiJson(
        fetchImpl,
        baseUrl,
        `/api/v1/organizations/${org.id}/tax-inputs/gst-quarters?financialYear=${fy}`,
        { token }
      );
      if (!gstCheck.ok) {
        throw new Error(
          `List GST quarters failed (${gstCheck.status}): ${JSON.stringify(gstCheck.data)}`
        );
      }
      let gstUpserted = 0;
      if (Array.isArray(gstCheck.data) && gstCheck.data.length === 0) {
        for (const q of c.gstQuarters) {
          const putQ = await apiJson(
            fetchImpl,
            baseUrl,
            `/api/v1/organizations/${org.id}/tax-inputs/gst-quarters`,
            {
              method: 'PUT',
              token,
              body: {
                financialYear: demoState.selectedFY,
                quarter: q.quarter,
                outputGst: q.outputGst,
                inputTaxCredit: q.inputTaxCredit,
                filedStatus: q.filedStatus,
              },
            }
          );
          if (!putQ.ok) {
            throw new Error(`GST quarter seed failed (${putQ.status}): ${JSON.stringify(putQ.data)}`);
          }
          gstUpserted += 1;
        }
      }

      extras.organizationId = org.id;
      extras.organizationCreated = orgCreated;
      extras.corpSummarySeeded = corpSummarySeeded;
      extras.departmentsInserted = deptsInserted;
      extras.gstQuartersUpserted = gstUpserted;
    }

    results.push({
      persona,
      email: demoState.profile.email,
      status: auth.status,
      consentsGranted,
      profileUpdated,
      investments,
      insurance,
      assets,
      liabilities,
      transactions,
      extras,
      generatedPassword: generated ? password : null,
    });
  }

  return { baseUrl, seed, results };
}

const isCli =
  process.argv[1] &&
  path.resolve(process.argv[1]) === path.resolve(fileURLToPath(import.meta.url));

if (isCli) {
  runDemoSeed()
    .then((summary) => {
      console.log(`TaxSphere opt-in synthetic demo seed completed against ${summary.baseUrl} (seed=${summary.seed}).`);
      for (const r of summary.results) {
        console.log(`\n[${r.persona.toUpperCase()}] ${r.email} -> ${r.status}`);
        if (r.reason) {
          console.log(`  Note: ${r.reason}`);
          continue;
        }
        if (r.generatedPassword) {
          console.log(`  One-time generated local password: ${r.generatedPassword}`);
        } else {
          console.log('  Password: used environment variable (not printed)');
        }
        console.log(
          `  consentsNew=${r.consentsGranted}, profileInitialized=${r.profileUpdated}, ` +
            `investments=+${r.investments.inserted}, insurance=+${r.insurance.inserted}, ` +
            `assets=+${r.assets.inserted}, liabilities=+${r.liabilities.inserted}, ` +
            `transactions=+${r.transactions.inserted}`
        );
        console.log(`  workflowDetails=${JSON.stringify(r.extras)}`);
      }
    })
    .catch((err) => {
      console.error(`Demo seed failed: ${err instanceof Error ? err.message : String(err)}`);
      process.exit(1);
    });
}
