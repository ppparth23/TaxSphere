import type {
  AccountPersona,
  AssetRecord,
  CorporateData,
  CorporateDepartmentPayroll,
  CorporateGstQuarter,
  FinancialYear,
  GigExpenseRecord,
  GigIncomeStream,
  GigProfileData,
  InsurancePolicy,
  InvestmentRecord,
  ItrChecklistItem,
  ItrHistoryRecord,
  LiabilityRecord,
  SalaryStructure,
  TaxDeductionsInput,
  TaxSphereState,
  TransactionRecord,
  UserProfile,
} from '../types/finance.ts';

export const DEFAULT_DEMO_SEED = 20260401;

export interface SyntheticAssetPaths {
  backdrop: string;
  orbIndividual: string;
  orbGig: string;
  orbCorporate: string;
  avatarPlaceholder: string;
}

export const SYNTHETIC_VISUAL_ASSETS: SyntheticAssetPaths = {
  backdrop: '/src/assets/images/twilight_horizon_backdrop_1795289487105.jpg',
  orbIndividual: '/src/assets/images/orb_personal_individual_1795289493800.jpg',
  orbGig: '/src/assets/images/orb_gig_worker_1795289491818.jpg',
  orbCorporate: '/src/assets/images/orb_corporate_portal_1795289486770.jpg',
  avatarPlaceholder: '/src/assets/images/avatar_aarav_sharma_1795286114439.jpg',
};

/**
 * Normalizes any numeric or string seed into an unsigned 32-bit integer.
 */
export function normalizeSeed(seed?: number | string): number {
  if (typeof seed === 'number' && Number.isFinite(seed)) {
    const intSeed = Math.floor(Math.abs(seed)) >>> 0;
    return intSeed === 0 ? DEFAULT_DEMO_SEED : intSeed;
  }
  if (typeof seed === 'string' && seed.trim().length > 0) {
    let hash = 2166136261;
    const text = seed.trim();
    for (let i = 0; i < text.length; i += 1) {
      hash ^= text.charCodeAt(i);
      hash = Math.imul(hash, 16777619);
    }
    const out = hash >>> 0;
    return out === 0 ? DEFAULT_DEMO_SEED : out;
  }
  return DEFAULT_DEMO_SEED;
}

/**
 * Mulberry32 deterministic PRNG so seeded demo generation is reproducible.
 */
export function createSeededRng(seed?: number | string): () => number {
  let state = normalizeSeed(seed);
  return () => {
    state = (state + 0x6d2b79f5) >>> 0;
    let t = state;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function randInt(rng: () => number, min: number, max: number): number {
  return Math.floor(rng() * (max - min + 1)) + min;
}

function randStep(rng: () => number, min: number, max: number, step: number): number {
  const count = Math.floor((max - min) / step);
  return min + randInt(rng, 0, Math.max(0, count)) * step;
}

function pick<T>(rng: () => number, items: readonly T[]): T {
  return items[Math.floor(rng() * items.length)];
}

function pad2(n: number): string {
  return String(n).padStart(2, '0');
}

function padDigits(n: number, width: number): string {
  return String(Math.abs(Math.floor(n))).padStart(width, '0').slice(-width);
}

/**
 * Maps an ISO YYYY-MM-DD date to the corresponding Indian Financial Year label (Apr 1 - Mar 31).
 */
export function inferFinancialYearFromDate(isoDate: string): FinancialYear {
  const [yStr, mStr] = isoDate.split('-');
  const year = Number(yStr);
  const month = Number(mStr);
  const fyStartYear = month >= 4 ? year : year - 1;
  if (fyStartYear <= 2023) return 'FY 2023-24';
  if (fyStartYear === 2024) return 'FY 2024-25';
  return 'FY 2025-26';
}

function getFyMonths(fy: FinancialYear): Array<{ year: number; month: number; label: string }> {
  const startYear = fy === 'FY 2023-24' ? 2023 : fy === 'FY 2024-25' ? 2024 : 2025;
  const labels = ['Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec', 'Jan', 'Feb', 'Mar'];
  return labels.map((label, idx) => {
    const month = idx < 9 ? idx + 4 : idx - 8;
    const year = idx < 9 ? startYear : startYear + 1;
    return { year, month, label };
  });
}

function formatIso(year: number, month: number, day: number): string {
  return `${year}-${pad2(month)}-${pad2(day)}`;
}

// Clearly synthetic Indian-style catalog tokens (no real personal details or real statutory IDs)
const SYNTHETIC_FIRST_NAMES = ['Aarav', 'Diya', 'Rohan', 'Meera', 'Vikram', 'Neha', 'Karan', 'Ananya'];
const SYNTHETIC_LAST_NAMES = ['Verma', 'Nair', 'Kulkarni', 'Iyer', 'Menon', 'Kapoor', 'Rao', 'Joshi'];
const SYNTHETIC_CITIES: Array<{ city: string; metro: boolean }> = [
  { city: 'Bengaluru', metro: true },
  { city: 'Mumbai', metro: true },
  { city: 'Pune', metro: false },
  { city: 'Chennai', metro: true },
  { city: 'Hyderabad', metro: true },
];
const SYNTHETIC_EMPLOYERS = [
  'Northstar Sample Cloud Pvt. Ltd.',
  'Kaveri Demo Systems Pvt. Ltd.',
  'Deccan Synthetic FinLabs Pvt. Ltd.',
];
const SYNTHETIC_CORP_NAMES = [
  'Northstar Synthetic Systems Pvt. Ltd.',
  'Sahyadri Demo Technologies Pvt. Ltd.',
  'Vindhya Sample Platforms Pvt. Ltd.',
];

function syntheticPan(rng: () => number, kind: 'individual' | 'corporate'): string {
  const digits = padDigits(randInt(rng, 1000, 8999), 4);
  return kind === 'corporate' ? `ZZZCT${digits}C` : `ZZZTS${digits}D`;
}

function syntheticTan(rng: () => number): string {
  return `ZZZT${padDigits(randInt(rng, 10000, 89999), 5)}A`;
}

function syntheticGstin(corpPan: string): string {
  return `29${corpPan}1Z0`;
}

function syntheticCin(rng: () => number): string {
  return `U00000ZZ2020PTC${padDigits(randInt(rng, 100001, 899999), 6)}`;
}

function syntheticPhone(rng: () => number): string {
  return `+91 90000 0${padDigits(randInt(rng, 1000, 9999), 4)}`;
}

function syntheticAck(rng: () => number): string {
  return `0000${padDigits(randInt(rng, 1000000, 9999999), 7)}${padDigits(randInt(rng, 1000, 9999), 4)}`;
}

function buildDefaultChecklist(persona: AccountPersona, syntheticPanCode: string): ItrChecklistItem[] {
  if (persona === 'gig') {
    return [
      {
        id: 'chk-gig-1',
        label: 'Verify Form 26AS & AIS for Client TDS u/s 194J / 194C / 194O',
        description: `Confirm synthetic demo TDS credits against PAN ${syntheticPanCode || 'on profile'}.`,
        completed: true,
      },
      {
        id: 'chk-gig-2',
        label: 'Compare Section 44ADA (50% Presumptive) vs. Regular Expense Books',
        description: 'Eligible for specified professionals within statutory turnover limits.',
        completed: true,
      },
      {
        id: 'chk-gig-3',
        label: 'Monitor ₹20 Lakh Aggregate Turnover for GST Registration',
        description: 'Track domestic consulting vs. zero-rated export receipts.',
        completed: false,
      },
      {
        id: 'chk-gig-4',
        label: 'Review Advance Tax Schedule by 15 March',
        description: 'Single 100% installment applies when opting into Section 44ADA.',
        completed: false,
      },
      {
        id: 'chk-gig-5',
        label: 'Prepare ITR-4 (Sugam) Summary & Archive Invoices',
        description: 'Log acknowledgement details after filing on the official portal.',
        completed: false,
      },
    ];
  }

  if (persona === 'corporate') {
    return [
      {
        id: 'chk-corp-1',
        label: 'Reconcile GSTR-1, GSTR-2B (ITC) & GSTR-3B Quarterly Filings',
        description: 'Cross-check eligible Input Tax Credit against supplier filings.',
        completed: true,
      },
      {
        id: 'chk-corp-2',
        label: 'Verify Monthly Payroll TDS u/s 192 & Quarterly Form 24Q',
        description: 'Track Challan 281 deposits due by the 7th of each month.',
        completed: true,
      },
      {
        id: 'chk-corp-3',
        label: 'Compare Section 115BAA vs. Standard Corporate Regime',
        description: 'Review concessional 22% base + 10% surcharge + 4% cess computation.',
        completed: true,
      },
      {
        id: 'chk-corp-4',
        label: 'Prepare Tax Audit (Form 3CA/3CD) & Depreciation Schedule',
        description: 'Align IT Act WDV depreciation and interest deductions.',
        completed: false,
      },
      {
        id: 'chk-corp-5',
        label: 'Finalize Corporate ITR-6 Return Package',
        description: 'Verify authorized signatory details and log acknowledgement number.',
        completed: false,
      },
    ];
  }

  return [
    {
      id: 'chk-ind-1',
      label: 'Verify Form 16 (Part A & Part B)',
      description: 'Cross-check gross salary, HRA exemption, and employer TDS deducted.',
      completed: true,
    },
    {
      id: 'chk-ind-2',
      label: 'Reconcile Form 26AS & Annual Information Statement (AIS)',
      description: 'Match payroll TDS, bank deposit interest, and realized capital gains.',
      completed: true,
    },
    {
      id: 'chk-ind-3',
      label: 'Compare Old vs. New Tax Regime before Filing',
      description: 'Check Section 80C, 80D, 80CCD(1B), and Home Loan Section 24(b) eligibility.',
      completed: false,
    },
    {
      id: 'chk-ind-4',
      label: 'Review Mutual Fund & Equity Capital Gains Schedule',
      description: 'Confirm whether ITR-1 or ITR-2 applies based on realized gains.',
      completed: false,
    },
    {
      id: 'chk-ind-5',
      label: 'Complete ITR Submission & e-Verification',
      description: 'Record portal acknowledgement number after Aadhaar OTP e-verification.',
      completed: false,
    },
  ];
}

function buildIndividualBundle(rng: () => number, seed: number): TaxSphereState {
  const firstName = pick(rng, SYNTHETIC_FIRST_NAMES);
  const lastName = pick(rng, SYNTHETIC_LAST_NAMES);
  const fullName = `${firstName} ${lastName} (Demo)`;
  const cityInfo = pick(rng, SYNTHETIC_CITIES);
  const employerName = pick(rng, SYNTHETIC_EMPLOYERS);
  const pan = syntheticPan(rng, 'individual');
  const employerTan = syntheticTan(rng);

  const basicMonthly = randStep(rng, 75_000, 115_000, 5_000);
  const hraMonthly = Math.round(basicMonthly * 0.5);
  const specialAllowanceMonthly = randStep(rng, 35_000, 65_000, 2_500);
  const ltaMonthly = randStep(rng, 4_000, 8_000, 1_000);
  const annualBonus = randStep(rng, 1_50_000, 3_20_000, 10_000);
  const otherAnnualIncome = randStep(rng, 36_000, 84_000, 6_000);
  const employeePfMonthly = Math.round(basicMonthly * 0.12);
  const employerPfMonthly = employeePfMonthly;
  const professionalTaxMonthly = 200;
  const monthlyTds = randStep(rng, 18_000, 32_000, 1_000);
  const monthlyRentPaid = cityInfo.metro ? randStep(rng, 28_000, 42_000, 2_000) : randStep(rng, 18_000, 28_000, 2_000);
  const ltaClaimedAnnual = Math.min(ltaMonthly * 12, 48_000);

  const grossMonthly = basicMonthly + hraMonthly + specialAllowanceMonthly + ltaMonthly;
  const annualCtc = grossMonthly * 12 + employerPfMonthly * 12 + annualBonus;
  const previousYearCtc = Math.round(annualCtc * (0.88 + rng() * 0.06));
  const netMonthlyTakeHome = grossMonthly - employeePfMonthly - professionalTaxMonthly - monthlyTds;
  const previousMonthNetSalary = Math.round(netMonthlyTakeHome * 0.985);

  const salary: SalaryStructure = {
    basicMonthly,
    hraMonthly,
    specialAllowanceMonthly,
    ltaMonthly,
    annualBonus,
    otherAnnualIncome,
    employeePfMonthly,
    employerPfMonthly,
    professionalTaxMonthly,
    monthlyTds,
    monthlyRentPaid,
    ltaClaimedAnnual,
    previousYearCtc,
    previousMonthNetSalary,
  };

  // Investments consistent with 80C and 80CCD(1B)
  const sipFlexi = randStep(rng, 12_000, 22_000, 2_000);
  const sipElss = randStep(rng, 6_000, 12_000, 2_000);
  const invStartYear = 2022;
  const investments: InvestmentRecord[] = [
    {
      id: `demo-ind-inv-${seed}-1`,
      name: 'Synthetic Flexi Cap Direct Growth Fund',
      category: 'Mutual Funds',
      investedAmount: sipFlexi * 24,
      currentValue: Math.round(sipFlexi * 24 * (1.18 + rng() * 0.12)),
      realizedGain: randStep(rng, 12_000, 28_000, 2_000),
      investmentDate: `${invStartYear}-04-12`,
      monthlySip: sipFlexi,
      taxSection: 'None',
    },
    {
      id: `demo-ind-inv-${seed}-2`,
      name: 'Synthetic ELSS Tax Saver Direct Plan',
      category: 'SIPs',
      investedAmount: sipElss * 18,
      currentValue: Math.round(sipElss * 18 * (1.16 + rng() * 0.1)),
      realizedGain: 0,
      investmentDate: '2023-05-05',
      monthlySip: sipElss,
      taxSection: '80C',
    },
    {
      id: `demo-ind-inv-${seed}-3`,
      name: 'Sample Large-Cap Equity Basket',
      category: 'Stocks',
      investedAmount: randStep(rng, 3_00_000, 4_80_000, 20_000),
      currentValue: 0,
      realizedGain: randStep(rng, 18_000, 42_000, 2_000),
      investmentDate: '2021-11-18',
      taxSection: 'None',
    },
    {
      id: `demo-ind-inv-${seed}-4`,
      name: 'Synthetic Public Provident Fund (PPF)',
      category: 'PPF',
      investedAmount: randStep(rng, 3_50_000, 5_20_000, 10_000),
      currentValue: 0,
      realizedGain: 0,
      investmentDate: '2020-08-10',
      maturityDate: '2035-08-10',
      taxSection: '80C',
    },
    {
      id: `demo-ind-inv-${seed}-5`,
      name: 'Synthetic Employee Provident Fund (EPF)',
      category: 'EPF',
      investedAmount: employeePfMonthly * 36,
      currentValue: Math.round(employeePfMonthly * 36 * 1.19),
      realizedGain: 0,
      investmentDate: '2021-06-01',
      taxSection: '80C',
    },
    {
      id: `demo-ind-inv-${seed}-6`,
      name: 'Synthetic NPS Tier-1 Equity Plan',
      category: 'NPS',
      investedAmount: randStep(rng, 1_40_000, 2_40_000, 20_000),
      currentValue: 0,
      realizedGain: 0,
      investmentDate: '2022-03-14',
      taxSection: '80CCD(1B)',
    },
  ];
  investments[2].currentValue = Math.round(investments[2].investedAmount * (1.14 + rng() * 0.12));
  investments[3].currentValue = Math.round(investments[3].investedAmount * 1.18);
  investments[5].currentValue = Math.round(investments[5].investedAmount * 1.24);

  const healthSelfPremium = randStep(rng, 20_000, 26_000, 1_000);
  const healthParentsPremium = randStep(rng, 36_000, 48_000, 2_000);
  const termPremium = randStep(rng, 16_000, 24_000, 1_000);

  const insurance: InsurancePolicy[] = [
    {
      id: `demo-ind-ins-${seed}-1`,
      provider: 'Demo General Insurer',
      policyName: 'Synthetic Family Floater Health',
      policyNumber: `DEMO-HLT-${padDigits(randInt(rng, 100000, 999999), 6)}`,
      category: 'Health Insurance',
      coverageAmount: 20_00_000,
      annualPremium: healthSelfPremium,
      paymentFrequency: 'Annual',
      startDate: '2024-01-10',
      renewalDate: '2027-01-10',
      expiryDate: '2027-01-10',
      nomineeName: 'Spouse (Demo Nominee)',
      nomineeRelation: 'Spouse',
      taxSection: '80D (Self)',
    },
    {
      id: `demo-ind-ins-${seed}-2`,
      provider: 'Demo Senior Care Insurer',
      policyName: 'Synthetic Parents Health Cover',
      policyNumber: `DEMO-PAR-${padDigits(randInt(rng, 100000, 999999), 6)}`,
      category: 'Health Insurance',
      coverageAmount: 15_00_000,
      annualPremium: healthParentsPremium,
      paymentFrequency: 'Annual',
      startDate: '2024-02-15',
      renewalDate: '2027-02-15',
      expiryDate: '2027-02-15',
      nomineeName: fullName,
      nomineeRelation: 'Self',
      taxSection: '80D (Parents)',
    },
    {
      id: `demo-ind-ins-${seed}-3`,
      provider: 'Demo Life Assurance',
      policyName: 'Synthetic Pure Term Shield',
      policyNumber: `DEMO-TRM-${padDigits(randInt(rng, 100000, 999999), 6)}`,
      category: 'Term Insurance',
      coverageAmount: 2_00_00_000,
      annualPremium: termPremium,
      paymentFrequency: 'Annual',
      startDate: '2021-09-01',
      renewalDate: '2027-09-01',
      expiryDate: '2058-09-01',
      nomineeName: 'Spouse (Demo Nominee)',
      nomineeRelation: 'Spouse',
      taxSection: '80C',
    },
    {
      id: `demo-ind-ins-${seed}-4`,
      provider: 'Demo Motor Assurance',
      policyName: 'Synthetic Comprehensive Motor Cover',
      policyNumber: `DEMO-VEH-${padDigits(randInt(rng, 100000, 999999), 6)}`,
      category: 'Vehicle Insurance',
      coverageAmount: 10_50_000,
      annualPremium: 15_500,
      paymentFrequency: 'Annual',
      startDate: '2025-12-20',
      renewalDate: '2026-12-20',
      expiryDate: '2026-12-20',
      nomineeName: 'Spouse (Demo Nominee)',
      nomineeRelation: 'Spouse',
      taxSection: 'None',
    },
  ];

  const homePurchase = randStep(rng, 72_00_000, 92_00_000, 2_00_000);
  const assets: AssetRecord[] = [
    {
      id: `demo-ind-ast-${seed}-1`,
      name: `Sample 3BHK Apartment — ${cityInfo.city}`,
      category: 'Residential Property',
      purchaseValue: homePurchase,
      currentValue: Math.round(homePurchase * 1.24),
      purchaseDate: '2021-10-15',
      valuationMethod: 'Market Value Appreciation',
      locationOrInstitution: `${cityInfo.city} (Synthetic)`,
    },
    {
      id: `demo-ind-ast-${seed}-2`,
      name: 'Synthetic Family Compact SUV',
      category: 'Vehicles',
      purchaseValue: 15_20_000,
      currentValue: 12_10_000,
      purchaseDate: '2024-01-12',
      valuationMethod: 'Market Resale Valuation',
      locationOrInstitution: 'Demo Registry',
    },
    {
      id: `demo-ind-ast-${seed}-3`,
      name: 'Sample Emergency Bank Reserve',
      category: 'Bank Deposits',
      purchaseValue: 5_50_000,
      currentValue: 5_50_000,
      purchaseDate: '2025-04-01',
      valuationMethod: 'Fixed Deposit / Principal',
      locationOrInstitution: 'Demo Savings Bank',
    },
  ];

  const homeLoanOutstanding = randStep(rng, 38_00_000, 52_00_000, 1_00_000);
  const homeLoanEmi = Math.round(homeLoanOutstanding * 0.0095);
  const homeLoanInterestAnnual = Math.min(2_00_000, Math.round(homeLoanOutstanding * 0.045));
  const autoLoanEmi = 18_500;
  const liabilities: LiabilityRecord[] = [
    {
      id: `demo-ind-lia-${seed}-1`,
      name: 'Synthetic Housing Loan',
      lender: 'Demo Housing Finance Bank',
      category: 'Home Loans',
      outstandingBalance: homeLoanOutstanding,
      originalPrincipal: Math.round(homeLoanOutstanding * 1.3),
      monthlyEmi: homeLoanEmi,
      interestRate: 8.5,
      remainingTenureMonths: 156,
      annualInterestPaid: homeLoanInterestAnnual,
    },
    {
      id: `demo-ind-lia-${seed}-2`,
      name: 'Synthetic Vehicle Loan',
      lender: 'Demo Retail Bank',
      category: 'Car Loans',
      outstandingBalance: 5_40_000,
      originalPrincipal: 9_00_000,
      monthlyEmi: autoLoanEmi,
      interestRate: 9.0,
      remainingTenureMonths: 32,
      annualInterestPaid: 49_000,
    },
  ];

  const advanceTaxPaid = randStep(rng, 12_000, 24_000, 2_000);
  const self80CEligible = Math.min(1_50_000, employeePfMonthly * 12 + sipElss * 12 + termPremium);
  const npsVoluntary = 40_000;
  const taxDeductions: TaxDeductionsInput = {
    section80C: self80CEligible,
    section80DSelf: Math.min(25_000, healthSelfPremium),
    section80DParents: Math.min(50_000, healthParentsPremium),
    parentsAreSeniorCitizens: true,
    section80CCD1B: npsVoluntary,
    homeLoanInterest24b: homeLoanInterestAnnual,
    otherDeductions80TTA_80G: 10_000,
    advanceTaxPaid,
    selfAssessmentTaxPaid: 0,
  };

  // Generate consistent monthly transactions across FY 2025-26 and FY 2024-25
  const transactions: TransactionRecord[] = [];
  let txnSeq = 1;
  const addTxn = (
    date: string,
    description: string,
    category: TransactionRecord['category'],
    type: 'Credit' | 'Debit',
    amount: number,
    paymentMethod: TransactionRecord['paymentMethod']
  ) => {
    transactions.push({
      id: `demo-ind-txn-${seed}-${txnSeq++}`,
      date,
      description,
      category,
      type,
      amount: Math.round(amount),
      paymentMethod,
      status: 'Completed',
      financialYear: inferFinancialYearFromDate(date),
    });
  };

  for (const fy of ['FY 2025-26', 'FY 2024-25'] as const) {
    const scale = fy === 'FY 2024-25' ? 0.92 : 1.0;
    const months = getFyMonths(fy);
    months.forEach((m, idx) => {
      addTxn(
        formatIso(m.year, m.month, 28),
        `Monthly Salary Credit — ${employerName}`,
        'Salary Credit',
        'Credit',
        netMonthlyTakeHome * scale,
        'Direct Payroll'
      );
      if (idx === 5 || idx === 11) {
        const bonusShare = idx === 5 ? 0.45 : 0.55;
        addTxn(
          formatIso(m.year, m.month, 27),
          `${m.label} Performance Bonus Payout`,
          'Bonus & Incentive',
          'Credit',
          annualBonus * bonusShare * scale,
          'Direct Payroll'
        );
      }
      if (idx % 3 === 1) {
        addTxn(
          formatIso(m.year, m.month, 18),
          'Quarterly Deposit & Equity Dividend Credit',
          'Other Income',
          'Credit',
          (otherAnnualIncome / 4) * scale,
          'Bank Transfer (NEFT)'
        );
      }
      addTxn(
        formatIso(m.year, m.month, 5),
        'Monthly Rent & Household Utilities',
        'Household Expenses',
        'Debit',
        (monthlyRentPaid + 19_500 + (idx % 2 === 0 ? 2_000 : 0)) * scale,
        'Bank Transfer (NEFT)'
      );
      addTxn(
        formatIso(m.year, m.month, 10),
        'Housing & Vehicle Loan EMIs',
        'Loan Repayments',
        'Debit',
        (homeLoanEmi + autoLoanEmi) * scale,
        'Auto-Debit (ECS)'
      );
      addTxn(
        formatIso(m.year, m.month, 15),
        'Monthly Flexi Cap & ELSS SIP Contributions',
        'Investments',
        'Debit',
        (sipFlexi + sipElss) * scale,
        'Auto-Debit (ECS)'
      );
      if (idx === 9) {
        addTxn(
          formatIso(m.year, m.month, 12),
          'Annual Family & Parents Health Insurance Renewal',
          'Insurance',
          'Debit',
          (healthSelfPremium + healthParentsPremium) * scale,
          'NetBanking'
        );
      }
      if (idx === 5 || idx === 11) {
        addTxn(
          formatIso(m.year, m.month, 14),
          'Advance Tax Challan 280 Installment',
          'Tax Payments',
          'Debit',
          (advanceTaxPaid / 2) * scale,
          'NetBanking'
        );
      }
    });
  }

  transactions.sort((a, b) => b.date.localeCompare(a.date));

  const profile: UserProfile = {
    fullName,
    email: 'aarav.demo@taxsphere.local',
    phone: syntheticPhone(rng),
    pan,
    dateOfBirth: '1993-07-14',
    city: cityInfo.city,
    isMetroCity: cityInfo.metro,
    residencyStatus: 'Resident',
    employerName,
    designation: 'Senior Staff Engineer (Demo)',
    employeeId: `DEMO-IND-${padDigits(seed, 4)}`,
    uan: `000000${padDigits(randInt(rng, 100000, 999999), 6)}`,
    employerTan,
    joiningDate: '2021-06-01',
    avatarUrl: SYNTHETIC_VISUAL_ASSETS.avatarPlaceholder,
    preferredRegime: 'new',
  };

  const itrHistory: ItrHistoryRecord[] = [
    {
      financialYear: 'FY 2024-25',
      assessmentYear: 'AY 2025-26',
      itrForm: 'ITR-2',
      regimeUsed: 'New Regime',
      grossIncome: previousYearCtc,
      taxPaid: Math.round(previousYearCtc * 0.16),
      status: 'Verified & Processed',
      acknowledgementNumber: syntheticAck(rng),
      filedDate: '2025-07-24',
    },
    {
      financialYear: 'FY 2023-24',
      assessmentYear: 'AY 2024-25',
      itrForm: 'ITR-1 (Sahaj)',
      regimeUsed: 'Old Regime',
      grossIncome: Math.round(previousYearCtc * 0.9),
      taxPaid: Math.round(previousYearCtc * 0.145),
      status: 'Verified & Processed',
      acknowledgementNumber: syntheticAck(rng),
      filedDate: '2024-07-19',
    },
  ];

  return {
    persona: 'individual',
    isDemoData: true,
    demoSeed: seed,
    selectedFY: 'FY 2025-26',
    profile,
    salary,
    gig: buildGigBlock(rng, seed),
    corporate: buildCorporateBlock(rng, seed),
    investments,
    insurance,
    assets,
    liabilities,
    transactions,
    taxDeductions,
    form16Uploads: [
      {
        id: `demo-f16-${seed}`,
        fileName: 'Synthetic_Form16_Demo_FY2425.pdf',
        fileSize: 412_400,
        financialYear: 'FY 2024-25',
        uploadedAt: '2025-06-18T09:30:00.000Z',
        partADetected: true,
        partBDetected: true,
        status: 'Synthetic Demo Record',
      },
    ],
    itrChecklist: buildDefaultChecklist('individual', pan),
    itrHistory,
    readNotificationIds: [],
    currentItrAckNumber: '',
    currentItrStatus: 'In Preparation',
  };
}

function buildGigBlock(rng: () => number, seed: number): GigProfileData {
  const s1Monthly = randStep(rng, 70_000, 96_000, 4_000);
  const s2Monthly = randStep(rng, 42_000, 62_000, 2_000);
  const s3Monthly = randStep(rng, 20_000, 32_000, 2_000);

  const streams: GigIncomeStream[] = [
    {
      id: `demo-gig-str-${seed}-1`,
      clientOrPlatform: 'Sample FinTech Retainer (Demo)',
      streamType: 'Freelance Retainer',
      monthlyAvgPayout: s1Monthly,
      ytdReceived: s1Monthly * 9,
      tdsDeductedRate: 10,
      tdsSection: '194J',
      gstApplicable: true,
    },
    {
      id: `demo-gig-str-${seed}-2`,
      clientOrPlatform: 'Synthetic Overseas SaaS Advisory',
      streamType: 'Consulting Project',
      monthlyAvgPayout: s2Monthly,
      ytdReceived: s2Monthly * 9,
      tdsDeductedRate: 0,
      tdsSection: 'None / Export',
      gstApplicable: false,
    },
    {
      id: `demo-gig-str-${seed}-3`,
      clientOrPlatform: 'Demo Creator & Marketplace Payouts',
      streamType: 'Gig Platform',
      monthlyAvgPayout: s3Monthly,
      ytdReceived: s3Monthly * 9,
      tdsDeductedRate: 1,
      tdsSection: '194O',
      gstApplicable: true,
    },
  ];

  const expenses: GigExpenseRecord[] = [
    {
      id: `demo-gig-exp-${seed}-1`,
      category: 'Hardware & Workstations',
      description: 'Synthetic Laptop & Studio Display Setup',
      annualAmount: randStep(rng, 90_000, 1_30_000, 10_000),
      deductiblePercent: 100,
    },
    {
      id: `demo-gig-exp-${seed}-2`,
      category: 'SaaS & Creative Tools',
      description: 'Design, Cloud & Dev Tooling Subscriptions',
      annualAmount: randStep(rng, 60_000, 84_000, 4_000),
      deductiblePercent: 100,
    },
    {
      id: `demo-gig-exp-${seed}-3`,
      category: 'Home Office & Coworking',
      description: 'Workspace Pass & Fiber Internet',
      annualAmount: randStep(rng, 96_000, 1_44_000, 12_000),
      deductiblePercent: 80,
    },
    {
      id: `demo-gig-exp-${seed}-4`,
      category: 'Accounting & Advisory',
      description: 'Bookkeeping & Statutory Compliance Review',
      annualAmount: 24_000,
      deductiblePercent: 100,
    },
  ];

  return {
    professionTitle: 'Synthetic Product Designer & Technical Consultant',
    presumptiveScheme: '44ADA',
    gstRegistered: false,
    gstThreshold: 20_00_000,
    quarterlyAdvancePaid: {
      q1Jun: 15_000,
      q2Sep: 20_000,
      q3Dec: 15_000,
      q4Mar: 0,
    },
    streams,
    expenses,
  };
}

function buildCorporateBlock(rng: () => number, seed: number): CorporateData {
  const companyName = pick(rng, SYNTHETIC_CORP_NAMES);
  const corpPan = syntheticPan(rng, 'corporate');
  const gstin = syntheticGstin(corpPan);
  const tan = syntheticTan(rng);
  const cin = syntheticCin(rng);

  const dept1Payroll = randStep(rng, 14_00_000, 18_00_000, 40_000);
  const dept2Payroll = randStep(rng, 5_00_000, 7_20_000, 20_000);
  const dept3Payroll = randStep(rng, 4_40_000, 6_00_000, 20_000);
  const dept4Payroll = randStep(rng, 2_40_000, 3_60_000, 20_000);

  const departments: CorporateDepartmentPayroll[] = [
    {
      id: `demo-corp-dept-${seed}-1`,
      department: 'Engineering & Platform',
      headcount: 16,
      monthlyGrossPayroll: dept1Payroll,
      monthlyTds192: Math.round(dept1Payroll * 0.145),
      monthlyEmployerPf: Math.round(dept1Payroll * 0.066),
    },
    {
      id: `demo-corp-dept-${seed}-2`,
      department: 'Product & Applied Analytics',
      headcount: 7,
      monthlyGrossPayroll: dept2Payroll,
      monthlyTds192: Math.round(dept2Payroll * 0.135),
      monthlyEmployerPf: Math.round(dept2Payroll * 0.07),
    },
    {
      id: `demo-corp-dept-${seed}-3`,
      department: 'Commercial & Client Delivery',
      headcount: 8,
      monthlyGrossPayroll: dept3Payroll,
      monthlyTds192: Math.round(dept3Payroll * 0.12),
      monthlyEmployerPf: Math.round(dept3Payroll * 0.07),
    },
    {
      id: `demo-corp-dept-${seed}-4`,
      department: 'Finance & Operations',
      headcount: 5,
      monthlyGrossPayroll: dept4Payroll,
      monthlyTds192: Math.round(dept4Payroll * 0.1),
      monthlyEmployerPf: Math.round(dept4Payroll * 0.075),
    },
  ];

  const totalAnnualPayroll = departments.reduce((s, d) => s + d.monthlyGrossPayroll, 0) * 12;
  const annualOperatingExpenses = randStep(rng, 1_60_00_000, 2_20_00_000, 5_00_000);
  const annualGrossRevenue =
    totalAnnualPayroll + annualOperatingExpenses + randStep(rng, 1_50_00_000, 2_40_00_000, 5_00_000);
  const previousYearRevenue = Math.round(annualGrossRevenue * 0.82);

  const qBaseOut = Math.round((annualGrossRevenue * 0.18) / 4);
  const gstQuarters: CorporateGstQuarter[] = [
    {
      quarter: 'Q1 (Apr–Jun)',
      outputGst: Math.round(qBaseOut * 0.92),
      inputTaxCredit: Math.round(qBaseOut * 0.38),
      filedStatus: 'Filed (GSTR-3B)',
    },
    {
      quarter: 'Q2 (Jul–Sep)',
      outputGst: Math.round(qBaseOut * 0.98),
      inputTaxCredit: Math.round(qBaseOut * 0.4),
      filedStatus: 'Filed (GSTR-3B)',
    },
    {
      quarter: 'Q3 (Oct–Dec)',
      outputGst: Math.round(qBaseOut * 1.06),
      inputTaxCredit: Math.round(qBaseOut * 0.42),
      filedStatus: 'Reconciling',
    },
    {
      quarter: 'Q4 (Jan–Mar Est.)',
      outputGst: Math.round(qBaseOut * 1.04),
      inputTaxCredit: Math.round(qBaseOut * 0.4),
      filedStatus: 'Due Next Month',
    },
  ];

  return {
    companyName,
    cin,
    gstin,
    tan,
    incorporationDate: '2020-04-16',
    taxSection: '115BAA',
    annualGrossRevenue,
    annualOperatingExpenses,
    annualDepreciationITAct: randStep(rng, 22_00_000, 34_00_000, 2_00_000),
    annualInterestExpense: randStep(rng, 10_00_000, 18_00_000, 1_00_000),
    previousYearRevenue,
    advanceTaxPaidCorporate: randStep(rng, 28_00_000, 40_00_000, 2_00_000),
    tdsReceivable26AS: randStep(rng, 10_00_000, 16_00_000, 1_00_000),
    departments,
    gstQuarters,
  };
}

/**
 * Generates a reproducible, internally consistent synthetic TaxSphereState for explicit demo mode.
 * Never uses real PANs, GSTINs, personal details, or real credentials.
 */
export function generateSyntheticDemoState(
  persona: AccountPersona = 'individual',
  seedInput?: number | string
): TaxSphereState {
  const seed = normalizeSeed(seedInput);
  const rng = createSeededRng(seed);
  const base = buildIndividualBundle(rng, seed);

  if (persona === 'gig') {
    const gigPan = syntheticPan(rng, 'individual');
    const gig = base.gig;
    const monthlyReceipts = gig.streams.reduce((s, x) => s + x.monthlyAvgPayout, 0);
    const totalAnnualExp = gig.expenses.reduce(
      (s, x) => s + Math.round((x.annualAmount * x.deductiblePercent) / 100),
      0
    );
    const monthlyExp = Math.round(totalAnnualExp / 12);

    const gigTxns: TransactionRecord[] = [];
    let gSeq = 1;
    const addGigTxn = (
      date: string,
      description: string,
      category: TransactionRecord['category'],
      type: 'Credit' | 'Debit',
      amount: number,
      paymentMethod: TransactionRecord['paymentMethod']
    ) => {
      gigTxns.push({
        id: `demo-gig-txn-${seed}-${gSeq++}`,
        date,
        description,
        category,
        type,
        amount: Math.round(amount),
        paymentMethod,
        status: 'Completed',
        financialYear: inferFinancialYearFromDate(date),
      });
    };

    for (const fy of ['FY 2025-26', 'FY 2024-25'] as const) {
      const scale = fy === 'FY 2024-25' ? 0.88 : 1.0;
      const months = getFyMonths(fy);
      months.forEach((m, idx) => {
        // Vary slightly by deterministic cycle while summing consistently
        const cycle = idx % 3 === 0 ? 0.96 : idx % 3 === 1 ? 1.0 : 1.04;
        addGigTxn(
          formatIso(m.year, m.month, 25),
          'Client Retainers & Platform Settlements (Demo)',
          'Salary Credit',
          'Credit',
          monthlyReceipts * cycle * scale,
          'Bank Transfer (NEFT)'
        );
        addGigTxn(
          formatIso(m.year, m.month, 14),
          'Studio, SaaS & Workspace Operating Expenses',
          'Household Expenses',
          'Debit',
          monthlyExp * scale,
          'Credit Card'
        );
        addGigTxn(
          formatIso(m.year, m.month, 16),
          'Monthly Tax-Saver & Index SIP',
          'Investments',
          'Debit',
          20_000 * scale,
          'Auto-Debit (ECS)'
        );
        if (idx === 2) {
          addGigTxn(
            formatIso(m.year, m.month, 15),
            'Advance Tax Q1 Installment (Challan 280)',
            'Tax Payments',
            'Debit',
            gig.quarterlyAdvancePaid.q1Jun * scale,
            'NetBanking'
          );
        } else if (idx === 5) {
          addGigTxn(
            formatIso(m.year, m.month, 15),
            'Advance Tax Q2 Installment (Challan 280)',
            'Tax Payments',
            'Debit',
            gig.quarterlyAdvancePaid.q2Sep * scale,
            'NetBanking'
          );
        } else if (idx === 8) {
          addGigTxn(
            formatIso(m.year, m.month, 15),
            'Advance Tax Q3 Installment (Challan 280)',
            'Tax Payments',
            'Debit',
            gig.quarterlyAdvancePaid.q3Dec * scale,
            'NetBanking'
          );
        }
      });
    }
    gigTxns.sort((a, b) => b.date.localeCompare(a.date));

    const advTotal =
      gig.quarterlyAdvancePaid.q1Jun +
      gig.quarterlyAdvancePaid.q2Sep +
      gig.quarterlyAdvancePaid.q3Dec +
      gig.quarterlyAdvancePaid.q4Mar;

    return {
      ...base,
      persona: 'gig',
      isDemoData: true,
      demoSeed: seed,
      profile: {
        ...base.profile,
        fullName: 'Kabir Rao (Demo)',
        email: 'kabir.demo@taxsphere.local',
        phone: syntheticPhone(rng),
        pan: gigPan,
        city: 'Mumbai',
        isMetroCity: true,
        employerName: 'Synthetic Freelance Studio (Demo)',
        designation: 'Product Designer & Consultant (Demo)',
        employeeId: `DEMO-GIG-${padDigits(seed, 4)}`,
        uan: 'N/A (Self-Employed Demo)',
        employerTan: 'Multiple Demo Clients',
      },
      investments: [
        {
          id: `demo-gig-inv-${seed}-1`,
          name: 'Synthetic Nifty 50 Index Direct SIP',
          category: 'SIPs',
          investedAmount: 3_60_000,
          currentValue: 4_32_000,
          realizedGain: 10_000,
          investmentDate: '2023-02-10',
          monthlySip: 20_000,
          taxSection: 'None',
        },
        {
          id: `demo-gig-inv-${seed}-2`,
          name: 'Synthetic PPF Retirement Account',
          category: 'PPF',
          investedAmount: 2_80_000,
          currentValue: 3_24_500,
          realizedGain: 0,
          investmentDate: '2021-04-05',
          maturityDate: '2036-04-05',
          taxSection: '80C',
        },
        {
          id: `demo-gig-inv-${seed}-3`,
          name: 'Synthetic Liquid Tax Reserve Fund',
          category: 'Mutual Funds',
          investedAmount: 2_40_000,
          currentValue: 2_58_400,
          realizedGain: 5_200,
          investmentDate: '2024-06-15',
          taxSection: 'None',
        },
      ],
      transactions: gigTxns,
      taxDeductions: {
        ...base.taxDeductions,
        section80C: 1_20_000,
        homeLoanInterest24b: 0,
        advanceTaxPaid: advTotal,
      },
      itrChecklist: buildDefaultChecklist('gig', gigPan),
      itrHistory: [
        {
          financialYear: 'FY 2024-25',
          assessmentYear: 'AY 2025-26',
          itrForm: 'ITR-4 (Sugam)',
          regimeUsed: 'Sec 44ADA + New',
          grossIncome: Math.round(monthlyReceipts * 10.5),
          taxPaid: advTotal,
          status: 'Verified & Processed',
          acknowledgementNumber: syntheticAck(rng),
          filedDate: '2025-07-22',
        },
      ],
    };
  }

  if (persona === 'corporate') {
    const corp = base.corporate;
    const corpPan = corp.gstin.slice(2, 12);
    const monthlyPayroll = corp.departments.reduce((s, d) => s + d.monthlyGrossPayroll, 0);
    const monthlyTds192 = corp.departments.reduce((s, d) => s + d.monthlyTds192, 0);

    const corpTxns: TransactionRecord[] = [];
    let cSeq = 1;
    const addCorpTxn = (
      date: string,
      description: string,
      category: TransactionRecord['category'],
      type: 'Credit' | 'Debit',
      amount: number,
      paymentMethod: TransactionRecord['paymentMethod']
    ) => {
      corpTxns.push({
        id: `demo-corp-txn-${seed}-${cSeq++}`,
        date,
        description,
        category,
        type,
        amount: Math.round(amount),
        paymentMethod,
        status: 'Completed',
        financialYear: inferFinancialYearFromDate(date),
      });
    };

    const quarterlyRevShares = [0.22, 0.25, 0.26, 0.27];
    for (const fy of ['FY 2025-26', 'FY 2024-25'] as const) {
      const scale = fy === 'FY 2024-25' ? corp.previousYearRevenue / corp.annualGrossRevenue : 1.0;
      const months = getFyMonths(fy);
      months.forEach((m, idx) => {
        const qIdx = Math.floor(idx / 3);
        const monthlyRev = (corp.annualGrossRevenue * quarterlyRevShares[qIdx] * scale) / 3;
        const monthlyOpex = (corp.annualOperatingExpenses * quarterlyRevShares[qIdx] * scale) / 3;
        addCorpTxn(
          formatIso(m.year, m.month, 26),
          `Enterprise SaaS Revenue Settlement (${m.label})`,
          'Other Income',
          'Credit',
          monthlyRev,
          'Bank Transfer (NEFT)'
        );
        addCorpTxn(
          formatIso(m.year, m.month, 28),
          `Monthly Employee Payroll Disbursement (${m.label})`,
          'Salary Credit',
          'Debit',
          monthlyPayroll * scale,
          'Direct Payroll'
        );
        addCorpTxn(
          formatIso(m.year, m.month, 18),
          `Cloud Infrastructure & Operating Expenses (${m.label})`,
          'Household Expenses',
          'Debit',
          monthlyOpex,
          'Bank Transfer (NEFT)'
        );
        addCorpTxn(
          formatIso(m.year, m.month, 7),
          `TDS u/s 192 Challan 281 Deposit (${m.label})`,
          'Tax Payments',
          'Debit',
          monthlyTds192 * scale,
          'NetBanking'
        );
        if (idx % 3 === 2) {
          addCorpTxn(
            formatIso(m.year, m.month, 15),
            `Corporate Advance Tax Q${qIdx + 1} Installment`,
            'Tax Payments',
            'Debit',
            (corp.advanceTaxPaidCorporate / 4) * scale,
            'NetBanking'
          );
        }
      });
    }
    corpTxns.sort((a, b) => b.date.localeCompare(a.date));

    return {
      ...base,
      persona: 'corporate',
      isDemoData: true,
      demoSeed: seed,
      profile: {
        ...base.profile,
        fullName: 'Ananya Joshi (Demo CFO)',
        email: 'cfo.demo@synthetic-corp.local',
        phone: syntheticPhone(rng),
        pan: corpPan,
        city: 'Bengaluru',
        isMetroCity: true,
        employerName: corp.companyName,
        designation: 'Chief Financial Officer (Demo)',
        employeeId: `DEMO-CORP-${padDigits(seed, 3)}`,
        uan: 'Synthetic Employer Code',
        employerTan: corp.tan,
        gstin: corp.gstin,
        cin: corp.cin,
      },
      investments: [
        {
          id: `demo-corp-inv-${seed}-1`,
          name: 'Synthetic Corporate Liquid Treasury Fund',
          category: 'Mutual Funds',
          investedAmount: 75_00_000,
          currentValue: 81_20_000,
          realizedGain: 2_80_000,
          investmentDate: '2024-04-02',
          taxSection: 'None',
        },
        {
          id: `demo-corp-inv-${seed}-2`,
          name: 'Synthetic Corporate Sweep FD',
          category: 'Fixed Deposits',
          investedAmount: 55_00_000,
          currentValue: 59_40_000,
          realizedGain: 1_65_000,
          investmentDate: '2024-09-15',
          maturityDate: '2027-09-15',
          taxSection: 'None',
        },
      ],
      insurance: [
        {
          id: `demo-corp-ins-${seed}-1`,
          provider: 'Demo Group Insurer',
          policyName: 'Synthetic Employee Group Mediclaim',
          policyNumber: `DEMO-GMC-${padDigits(randInt(rng, 100000, 999999), 6)}`,
          category: 'Health Insurance',
          coverageAmount: 2_00_00_000,
          annualPremium: 4_20_000,
          paymentFrequency: 'Annual',
          startDate: '2025-04-01',
          renewalDate: '2027-03-31',
          expiryDate: '2027-03-31',
          nomineeName: `${corp.companyName} Trust`,
          nomineeRelation: 'Group Policy',
          taxSection: 'None',
        },
      ],
      assets: [
        {
          id: `demo-corp-ast-${seed}-1`,
          name: 'Synthetic HQ Office Fit-out',
          category: 'Residential Property',
          purchaseValue: 68_00_000,
          currentValue: 62_00_000,
          purchaseDate: '2022-05-01',
          valuationMethod: 'Market Resale Valuation',
          locationOrInstitution: 'Bengaluru (Synthetic)',
        },
        {
          id: `demo-corp-ast-${seed}-2`,
          name: 'Synthetic Operating Cash Buffer',
          category: 'Bank Deposits',
          purchaseValue: 48_00_000,
          currentValue: 48_00_000,
          purchaseDate: '2025-04-01',
          valuationMethod: 'Fixed Deposit / Principal',
          locationOrInstitution: 'Demo Corporate Bank',
        },
      ],
      liabilities: [
        {
          id: `demo-corp-lia-${seed}-1`,
          name: 'Synthetic Working Capital Facility',
          lender: 'Demo Corporate Bank',
          category: 'Personal Loans',
          outstandingBalance: 36_00_000,
          originalPrincipal: 64_00_000,
          monthlyEmi: 1_55_000,
          interestRate: 9.25,
          remainingTenureMonths: 24,
        },
      ],
      transactions: corpTxns,
      itrChecklist: buildDefaultChecklist('corporate', corpPan),
      itrHistory: [
        {
          financialYear: 'FY 2024-25',
          assessmentYear: 'AY 2025-26',
          itrForm: 'ITR-6 (Corporate)',
          regimeUsed: 'Sec 115BAA (22%)',
          grossIncome: corp.previousYearRevenue,
          taxPaid: Math.round(corp.advanceTaxPaidCorporate * 0.85),
          status: 'Verified & Processed',
          acknowledgementNumber: syntheticAck(rng),
          filedDate: '2025-10-18',
        },
      ],
    };
  }

  return base;
}

/**
 * Clean empty state for non-demo user accounts so demo financial figures never bleed into user workspaces.
 */
export function createEmptyUserState(
  persona: AccountPersona,
  identity?: { fullName?: string; email?: string }
): TaxSphereState {
  const fullName = identity?.fullName?.trim() || 'TaxSphere User';
  const email = identity?.email?.trim() || '';

  return {
    persona,
    isDemoData: false,
    selectedFY: 'FY 2025-26',
    profile: {
      fullName,
      email,
      phone: '',
      pan: '',
      dateOfBirth: '',
      city: '',
      isMetroCity: true,
      residencyStatus: 'Resident',
      employerName: persona === 'corporate' ? fullName : '',
      designation: '',
      employeeId: '',
      uan: '',
      employerTan: '',
      joiningDate: '',
      avatarUrl: '',
      preferredRegime: 'new',
      gstin: persona === 'corporate' ? '' : undefined,
      cin: persona === 'corporate' ? '' : undefined,
    },
    salary: {
      basicMonthly: 0,
      hraMonthly: 0,
      specialAllowanceMonthly: 0,
      ltaMonthly: 0,
      annualBonus: 0,
      otherAnnualIncome: 0,
      employeePfMonthly: 0,
      employerPfMonthly: 0,
      professionalTaxMonthly: 0,
      monthlyTds: 0,
      monthlyRentPaid: 0,
      ltaClaimedAnnual: 0,
      previousYearCtc: 0,
      previousMonthNetSalary: 0,
    },
    gig: {
      professionTitle: '',
      presumptiveScheme: '44ADA',
      gstRegistered: false,
      gstThreshold: 20_00_000,
      quarterlyAdvancePaid: { q1Jun: 0, q2Sep: 0, q3Dec: 0, q4Mar: 0 },
      streams: [],
      expenses: [],
    },
    corporate: {
      companyName: persona === 'corporate' ? fullName : '',
      cin: '',
      gstin: '',
      tan: '',
      incorporationDate: '',
      taxSection: '115BAA',
      annualGrossRevenue: 0,
      annualOperatingExpenses: 0,
      annualDepreciationITAct: 0,
      annualInterestExpense: 0,
      previousYearRevenue: 0,
      advanceTaxPaidCorporate: 0,
      tdsReceivable26AS: 0,
      departments: [],
      gstQuarters: [],
    },
    investments: [],
    insurance: [],
    assets: [],
    liabilities: [],
    transactions: [],
    taxDeductions: {
      section80C: 0,
      section80DSelf: 0,
      section80DParents: 0,
      parentsAreSeniorCitizens: false,
      section80CCD1B: 0,
      homeLoanInterest24b: 0,
      otherDeductions80TTA_80G: 0,
      advanceTaxPaid: 0,
      selfAssessmentTaxPaid: 0,
    },
    form16Uploads: [],
    itrChecklist: buildDefaultChecklist(persona, ''),
    itrHistory: [],
    readNotificationIds: [],
    currentItrAckNumber: '',
    currentItrStatus: 'Not Started',
  };
}
