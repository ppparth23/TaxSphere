import {
  CorporateData,
  FinancialYear,
  GigProfileData,
  SalaryStructure,
  TaxDeductionsInput,
} from '../types/finance';

export interface TaxSlabDetail {
  rangeLabel: string;
  ratePercent: number;
  taxableAmount: number;
  taxAmount: number;
}

export interface RegimeCalculationResult {
  regime: 'old' | 'new';
  label: string;
  grossAnnualIncome: number;
  standardDeduction: number;
  exemptionsTotal: number;
  chapterVIADeductions: number;
  taxableIncome: number;
  slabBreakdown: TaxSlabDetail[];
  baseTaxBeforeRebate: number;
  rebate87A: number;
  marginalRelief: number;
  taxAfterRebate: number;
  surcharge: number;
  healthEducationCess: number;
  totalTaxLiability: number;
  effectiveTaxRate: number;
  marginalSlabRate: number;
}

export interface TaxComparisonResult {
  financialYear: FinancialYear;
  assessmentYear: string;
  hraExemption: number;
  ltaExemption: number;
  professionalTaxDeduction: number;
  oldRegime: RegimeCalculationResult;
  newRegime: RegimeCalculationResult;
  recommendedRegime: 'old' | 'new';
  savingsAmount: number;
  tdsDeductedAnnual: number;
  advanceAndSelfTaxPaid: number;
  totalTaxPaidSoFar: number;
  activeRegimeLiability: number;
  netTaxPayableOrRefund: number;
}

export interface GigTaxSummary {
  annualGrossReceipts: number;
  monthlyAvgReceipts: number;
  totalDeductibleExpenses: number;
  netActualProfit: number;
  presumptive44ADATaxable: number;
  presumptive44ADTaxable: number;
  activeTaxableProfit: number;
  tds194Credit: number;
  advanceTaxPaidTotal: number;
  gstUtilizationPct: number;
  gstThresholdCrossed: boolean;
  newRegimeTax: number;
  oldRegimeTax: number;
  recommendedRegime: 'new' | 'old';
  savingsAmount: number;
  activeTaxLiability: number;
  netPayableOrRefund: number;
  advanceSchedule: {
    quarter: string;
    dueDate: string;
    cumulativePct: number;
    cumulativeTarget: number;
    paidSoFar: number;
  }[];
}

export interface CorporateTaxSummary {
  annualRevenue: number;
  monthlyAvgRevenue: number;
  totalOperatingExpenses: number;
  totalAnnualPayroll: number;
  monthlyTotalPayroll: number;
  monthlyTds192: number;
  totalHeadcount: number;
  ebitda: number;
  ebitdaMarginPct: number;
  taxableCorporateProfit: number;
  sec115BAA: {
    baseTax: number;
    surcharge: number;
    cess: number;
    totalTax: number;
    effectiveRate: number;
  };
  standardRegime: {
    label: string;
    baseRate: number;
    baseTax: number;
    surcharge: number;
    cess: number;
    totalTax: number;
    effectiveRate: number;
  };
  activeCorporateTax: number;
  recommendedSection: '115BAA' | 'standard';
  regimeSavings: number;
  totalCreditsAndAdvance: number;
  netCorporateTaxPayable: number;
  gstSummary: {
    totalOutputGst: number;
    totalInputCredit: number;
    netGstPayable: number;
  };
}

interface SlabRule {
  from: number;
  to: number;
  rate: number;
}

const FY_ASSESSMENT_MAP: Record<FinancialYear, string> = {
  'FY 2025-26': 'AY 2026-27',
  'FY 2024-25': 'AY 2025-26',
  'FY 2023-24': 'AY 2024-25',
};

const OLD_REGIME_SLABS: SlabRule[] = [
  { from: 0, to: 2_50_000, rate: 0 },
  { from: 2_50_000, to: 5_00_000, rate: 0.05 },
  { from: 5_00_000, to: 10_00_000, rate: 0.2 },
  { from: 10_00_000, to: Infinity, rate: 0.3 },
];

const NEW_REGIME_SLABS_BY_FY: Record<FinancialYear, SlabRule[]> = {
  'FY 2025-26': [
    { from: 0, to: 4_00_000, rate: 0 },
    { from: 4_00_000, to: 8_00_000, rate: 0.05 },
    { from: 8_00_000, to: 12_00_000, rate: 0.1 },
    { from: 12_00_000, to: 16_00_000, rate: 0.15 },
    { from: 16_00_000, to: 20_00_000, rate: 0.2 },
    { from: 20_00_000, to: 24_00_000, rate: 0.25 },
    { from: 24_00_000, to: Infinity, rate: 0.3 },
  ],
  'FY 2024-25': [
    { from: 0, to: 3_00_000, rate: 0 },
    { from: 3_00_000, to: 7_00_000, rate: 0.05 },
    { from: 7_00_000, to: 10_00_000, rate: 0.1 },
    { from: 10_00_000, to: 12_00_000, rate: 0.15 },
    { from: 12_00_000, to: 15_00_000, rate: 0.2 },
    { from: 15_00_000, to: Infinity, rate: 0.3 },
  ],
  'FY 2023-24': [
    { from: 0, to: 3_00_000, rate: 0 },
    { from: 3_00_000, to: 6_00_000, rate: 0.05 },
    { from: 6_00_000, to: 9_00_000, rate: 0.1 },
    { from: 9_00_000, to: 12_00_000, rate: 0.15 },
    { from: 12_00_000, to: 15_00_000, rate: 0.2 },
    { from: 15_00_000, to: Infinity, rate: 0.3 },
  ],
};

function formatSlabLabel(from: number, to: number): string {
  const fLakh = from / 1_00_000;
  if (!Number.isFinite(to)) {
    return `Above ₹${fLakh}L`;
  }
  const tLakh = to / 1_00_000;
  return `₹${fLakh}L – ₹${tLakh}L`;
}

export function calculateHraExemption(
  annualBasic: number,
  annualHra: number,
  annualRentPaid: number,
  isMetroCity: boolean
): number {
  if (annualRentPaid <= 0 || annualHra <= 0) return 0;
  const rentMinusTenPercentBasic = Math.max(0, annualRentPaid - annualBasic * 0.1);
  const metroCap = annualBasic * (isMetroCity ? 0.5 : 0.4);
  return Math.round(Math.max(0, Math.min(annualHra, rentMinusTenPercentBasic, metroCap)));
}

function computeSlabs(
  taxableIncome: number,
  slabs: SlabRule[]
): { breakdown: TaxSlabDetail[]; baseTax: number; marginalRate: number } {
  let baseTax = 0;
  let marginalRate = 0;
  const breakdown: TaxSlabDetail[] = [];

  for (const slab of slabs) {
    if (taxableIncome <= slab.from) {
      breakdown.push({
        rangeLabel: formatSlabLabel(slab.from, slab.to),
        ratePercent: Math.round(slab.rate * 100),
        taxableAmount: 0,
        taxAmount: 0,
      });
      continue;
    }

    const taxableInSlab = Math.min(taxableIncome, slab.to) - slab.from;
    const taxInSlab = taxableInSlab * slab.rate;
    baseTax += taxInSlab;
    marginalRate = slab.rate;

    breakdown.push({
      rangeLabel: formatSlabLabel(slab.from, slab.to),
      ratePercent: Math.round(slab.rate * 100),
      taxableAmount: Math.round(taxableInSlab),
      taxAmount: Math.round(taxInSlab),
    });
  }

  return { breakdown, baseTax: Math.round(baseTax), marginalRate: Math.round(marginalRate * 100) };
}

function computeSurcharge(
  taxableIncome: number,
  taxAfterRebate: number,
  regime: 'old' | 'new'
): number {
  if (taxAfterRebate <= 0 || taxableIncome <= 50_00_000) return 0;
  let rate = 0;
  if (taxableIncome > 5_00_00_000) {
    rate = regime === 'new' ? 0.25 : 0.37;
  } else if (taxableIncome > 2_00_00_000) {
    rate = 0.25;
  } else if (taxableIncome > 1_00_00_000) {
    rate = 0.15;
  } else if (taxableIncome > 50_00_000) {
    rate = 0.1;
  }
  return Math.round(taxAfterRebate * rate);
}

function computeIndividualTaxForTaxableIncome(
  financialYear: FinancialYear,
  taxableIncome: number,
  regime: 'old' | 'new'
): number {
  const safeIncome = Math.max(0, Math.round(taxableIncome));
  if (regime === 'old') {
    const { baseTax } = computeSlabs(safeIncome, OLD_REGIME_SLABS);
    const rebate = safeIncome <= 5_00_000 ? Math.min(12_500, baseTax) : 0;
    const afterRebate = Math.max(0, baseTax - rebate);
    const surcharge = computeSurcharge(safeIncome, afterRebate, 'old');
    const cess = Math.round((afterRebate + surcharge) * 0.04);
    return afterRebate + surcharge + cess;
  }

  const { baseTax } = computeSlabs(safeIncome, NEW_REGIME_SLABS_BY_FY[financialYear]);
  const threshold = financialYear === 'FY 2025-26' ? 12_00_000 : 7_00_000;
  const maxRebate = financialYear === 'FY 2025-26' ? 60_000 : 25_000;
  let rebate = 0;
  let relief = 0;
  if (safeIncome <= threshold) {
    rebate = Math.min(maxRebate, baseTax);
  } else {
    const excess = safeIncome - threshold;
    if (baseTax > excess) relief = baseTax - excess;
  }
  const afterRebate = Math.max(0, baseTax - rebate - relief);
  const surcharge = computeSurcharge(safeIncome, afterRebate, 'new');
  const cess = Math.round((afterRebate + surcharge) * 0.04);
  return afterRebate + surcharge + cess;
}

export function calculateSalarySummary(salary: SalaryStructure) {
  const grossMonthlySalary =
    salary.basicMonthly +
    salary.hraMonthly +
    salary.specialAllowanceMonthly +
    salary.ltaMonthly;

  const annualFixedSalary = grossMonthlySalary * 12;
  const annualEmployerPf = salary.employerPfMonthly * 12;
  const annualCtc = annualFixedSalary + salary.annualBonus + annualEmployerPf;
  const grossAnnualIncome = annualFixedSalary + salary.annualBonus + salary.otherAnnualIncome;

  const monthlyDeductions =
    salary.employeePfMonthly + salary.professionalTaxMonthly + salary.monthlyTds;
  const monthlyTakeHome = Math.max(0, grossMonthlySalary - monthlyDeductions);

  return {
    grossMonthlySalary,
    annualFixedSalary,
    annualEmployerPf,
    annualCtc,
    grossAnnualIncome,
    monthlyDeductions,
    monthlyTakeHome,
  };
}

export function calculateTaxComparison(
  financialYear: FinancialYear,
  salary: SalaryStructure,
  deductions: TaxDeductionsInput,
  isMetroCity: boolean,
  preferredRegime: 'old' | 'new' = 'new'
): TaxComparisonResult {
  const salarySummary = calculateSalarySummary(salary);
  const grossAnnualIncome = salarySummary.grossAnnualIncome;

  const annualBasic = salary.basicMonthly * 12;
  const annualHra = salary.hraMonthly * 12;
  const annualRentPaid = salary.monthlyRentPaid * 12;

  const hraExemption = calculateHraExemption(annualBasic, annualHra, annualRentPaid, isMetroCity);
  const ltaExemption = Math.min(salary.ltaClaimedAnnual, salary.ltaMonthly * 12);
  const professionalTaxDeduction = Math.min(2_500, salary.professionalTaxMonthly * 12);

  // --- OLD TAX REGIME ---
  const oldStdDeduction = 50_000;
  const oldExemptions = hraExemption + ltaExemption + professionalTaxDeduction;

  const capped80C = Math.min(1_50_000, Math.max(0, deductions.section80C));
  const capped80DSelf = Math.min(25_000, Math.max(0, deductions.section80DSelf));
  const parents80DLimit = deductions.parentsAreSeniorCitizens ? 50_000 : 25_000;
  const capped80DParents = Math.min(parents80DLimit, Math.max(0, deductions.section80DParents));
  const capped80CCD1B = Math.min(50_000, Math.max(0, deductions.section80CCD1B));
  const cappedHomeLoan24b = Math.min(2_00_000, Math.max(0, deductions.homeLoanInterest24b));
  const otherDed = Math.max(0, deductions.otherDeductions80TTA_80G);

  const oldChapterVIA =
    capped80C +
    capped80DSelf +
    capped80DParents +
    capped80CCD1B +
    cappedHomeLoan24b +
    otherDed;

  const oldTaxableIncome = Math.max(
    0,
    Math.round(grossAnnualIncome - oldStdDeduction - oldExemptions - oldChapterVIA)
  );
  const oldSlabCalc = computeSlabs(oldTaxableIncome, OLD_REGIME_SLABS);
  const oldRebate87A = oldTaxableIncome <= 5_00_000 ? Math.min(12_500, oldSlabCalc.baseTax) : 0;
  const oldTaxAfterRebate = Math.max(0, oldSlabCalc.baseTax - oldRebate87A);
  const oldSurcharge = computeSurcharge(oldTaxableIncome, oldTaxAfterRebate, 'old');
  const oldCess = Math.round((oldTaxAfterRebate + oldSurcharge) * 0.04);
  const oldTotalTax = oldTaxAfterRebate + oldSurcharge + oldCess;

  const oldRegime: RegimeCalculationResult = {
    regime: 'old',
    label: 'Old Tax Regime',
    grossAnnualIncome,
    standardDeduction: oldStdDeduction,
    exemptionsTotal: oldExemptions,
    chapterVIADeductions: oldChapterVIA,
    taxableIncome: oldTaxableIncome,
    slabBreakdown: oldSlabCalc.breakdown,
    baseTaxBeforeRebate: oldSlabCalc.baseTax,
    rebate87A: oldRebate87A,
    marginalRelief: 0,
    taxAfterRebate: oldTaxAfterRebate,
    surcharge: oldSurcharge,
    healthEducationCess: oldCess,
    totalTaxLiability: oldTotalTax,
    effectiveTaxRate: grossAnnualIncome > 0 ? (oldTotalTax / grossAnnualIncome) * 100 : 0,
    marginalSlabRate: oldSlabCalc.marginalRate,
  };

  // --- NEW TAX REGIME (Section 115BAC) ---
  const newStdDeduction = financialYear === 'FY 2023-24' ? 50_000 : 75_000;
  const newTaxableIncome = Math.max(0, Math.round(grossAnnualIncome - newStdDeduction));
  const newSlabCalc = computeSlabs(newTaxableIncome, NEW_REGIME_SLABS_BY_FY[financialYear]);

  const rebateThreshold = financialYear === 'FY 2025-26' ? 12_00_000 : 7_00_000;
  const maxRebateCap = financialYear === 'FY 2025-26' ? 60_000 : 25_000;

  let newRebate87A = 0;
  let newMarginalRelief = 0;
  if (newTaxableIncome <= rebateThreshold) {
    newRebate87A = Math.min(maxRebateCap, newSlabCalc.baseTax);
  } else {
    const excessIncome = newTaxableIncome - rebateThreshold;
    if (newSlabCalc.baseTax > excessIncome) {
      newMarginalRelief = newSlabCalc.baseTax - excessIncome;
    }
  }

  const newTaxAfterRebate = Math.max(0, newSlabCalc.baseTax - newRebate87A - newMarginalRelief);
  const newSurcharge = computeSurcharge(newTaxableIncome, newTaxAfterRebate, 'new');
  const newCess = Math.round((newTaxAfterRebate + newSurcharge) * 0.04);
  const newTotalTax = newTaxAfterRebate + newSurcharge + newCess;

  const newRegime: RegimeCalculationResult = {
    regime: 'new',
    label: `New Tax Regime (${financialYear === 'FY 2025-26' ? 'Budget 2025' : 'u/s 115BAC'})`,
    grossAnnualIncome,
    standardDeduction: newStdDeduction,
    exemptionsTotal: 0,
    chapterVIADeductions: 0,
    taxableIncome: newTaxableIncome,
    slabBreakdown: newSlabCalc.breakdown,
    baseTaxBeforeRebate: newSlabCalc.baseTax,
    rebate87A: newRebate87A,
    marginalRelief: newMarginalRelief,
    taxAfterRebate: newTaxAfterRebate,
    surcharge: newSurcharge,
    healthEducationCess: newCess,
    totalTaxLiability: newTotalTax,
    effectiveTaxRate: grossAnnualIncome > 0 ? (newTotalTax / grossAnnualIncome) * 100 : 0,
    marginalSlabRate: newSlabCalc.marginalRate,
  };

  const recommendedRegime: 'old' | 'new' =
    newRegime.totalTaxLiability <= oldRegime.totalTaxLiability ? 'new' : 'old';
  const savingsAmount = Math.abs(oldRegime.totalTaxLiability - newRegime.totalTaxLiability);

  const tdsDeductedAnnual = salary.monthlyTds * 12;
  const advanceAndSelfTaxPaid =
    Math.max(0, deductions.advanceTaxPaid) + Math.max(0, deductions.selfAssessmentTaxPaid);
  const totalTaxPaidSoFar = tdsDeductedAnnual + advanceAndSelfTaxPaid;

  const activeRegimeLiability =
    preferredRegime === 'old' ? oldRegime.totalTaxLiability : newRegime.totalTaxLiability;
  const netTaxPayableOrRefund = activeRegimeLiability - totalTaxPaidSoFar;

  return {
    financialYear,
    assessmentYear: FY_ASSESSMENT_MAP[financialYear],
    hraExemption,
    ltaExemption,
    professionalTaxDeduction,
    oldRegime,
    newRegime,
    recommendedRegime,
    savingsAmount,
    tdsDeductedAnnual,
    advanceAndSelfTaxPaid,
    totalTaxPaidSoFar,
    activeRegimeLiability,
    netTaxPayableOrRefund,
  };
}

/**
 * Deterministic Indian Freelancer & Gig Worker Tax Calculator
 * Supports Section 44ADA (50% presumptive), Section 44AD (6% digital), and Regular Books.
 */
export function calculateGigTaxSummary(
  financialYear: FinancialYear,
  gig: GigProfileData,
  deductions: TaxDeductionsInput,
  preferredRegime: 'old' | 'new'
): GigTaxSummary {
  const annualGrossReceipts = gig.streams.reduce((sum, s) => sum + s.monthlyAvgPayout * 12, 0);
  const monthlyAvgReceipts = Math.round(annualGrossReceipts / 12);

  const totalDeductibleExpenses = gig.expenses.reduce(
    (sum, e) => sum + Math.round((e.annualAmount * e.deductiblePercent) / 100),
    0
  );
  const netActualProfit = Math.max(0, annualGrossReceipts - totalDeductibleExpenses);

  // Section 44ADA: 50% presumptive profit for eligible professionals up to ₹75L digital receipts
  const presumptive44ADATaxable = Math.round(annualGrossReceipts * 0.5);
  // Section 44AD: 6% digital presumptive profit for small businesses
  const presumptive44ADTaxable = Math.round(annualGrossReceipts * 0.06);

  const activeTaxableProfit =
    gig.presumptiveScheme === '44ADA'
      ? presumptive44ADATaxable
      : gig.presumptiveScheme === '44AD'
      ? presumptive44ADTaxable
      : netActualProfit;

  const tds194Credit = gig.streams.reduce(
    (sum, s) => sum + Math.round(((s.monthlyAvgPayout * 12) * s.tdsDeductedRate) / 100),
    0
  );

  const capped80C = Math.min(1_50_000, Math.max(0, deductions.section80C));
  const capped80D =
    Math.min(25_000, Math.max(0, deductions.section80DSelf)) +
    Math.min(
      deductions.parentsAreSeniorCitizens ? 50_000 : 25_000,
      Math.max(0, deductions.section80DParents)
    );
  const capped80CCD = Math.min(50_000, Math.max(0, deductions.section80CCD1B));
  const oldDedTotal = capped80C + capped80D + capped80CCD + Math.max(0, deductions.otherDeductions80TTA_80G);

  const newRegimeTax = computeIndividualTaxForTaxableIncome(financialYear, activeTaxableProfit, 'new');
  const oldRegimeTax = computeIndividualTaxForTaxableIncome(
    financialYear,
    Math.max(0, activeTaxableProfit - oldDedTotal),
    'old'
  );

  const recommendedRegime = newRegimeTax <= oldRegimeTax ? 'new' : 'old';
  const savingsAmount = Math.abs(oldRegimeTax - newRegimeTax);
  const activeTaxLiability = preferredRegime === 'old' ? oldRegimeTax : newRegimeTax;

  const q = gig.quarterlyAdvancePaid;
  const advanceTaxPaidTotal = q.q1Jun + q.q2Sep + q.q3Dec + q.q4Mar;
  const netPayableOrRefund = activeTaxLiability - tds194Credit - advanceTaxPaidTotal;

  const gstUtilizationPct =
    gig.gstThreshold > 0 ? Math.min(150, (annualGrossReceipts / gig.gstThreshold) * 100) : 0;

  const advNetBase = Math.max(0, activeTaxLiability - tds194Credit);

  const advanceSchedule =
    gig.presumptiveScheme === '44ADA' || gig.presumptiveScheme === '44AD'
      ? [
          {
            quarter: 'Presumptive Single Installment (u/s 44ADA/44AD)',
            dueDate: '15 Mar',
            cumulativePct: 100,
            cumulativeTarget: advNetBase,
            paidSoFar: advanceTaxPaidTotal,
          },
        ]
      : [
          {
            quarter: 'Q1 Installment',
            dueDate: '15 Jun',
            cumulativePct: 15,
            cumulativeTarget: Math.round(advNetBase * 0.15),
            paidSoFar: q.q1Jun,
          },
          {
            quarter: 'Q2 Installment',
            dueDate: '15 Sep',
            cumulativePct: 45,
            cumulativeTarget: Math.round(advNetBase * 0.45),
            paidSoFar: q.q1Jun + q.q2Sep,
          },
          {
            quarter: 'Q3 Installment',
            dueDate: '15 Dec',
            cumulativePct: 75,
            cumulativeTarget: Math.round(advNetBase * 0.75),
            paidSoFar: q.q1Jun + q.q2Sep + q.q3Dec,
          },
          {
            quarter: 'Q4 Installment',
            dueDate: '15 Mar',
            cumulativePct: 100,
            cumulativeTarget: advNetBase,
            paidSoFar: advanceTaxPaidTotal,
          },
        ];

  return {
    annualGrossReceipts,
    monthlyAvgReceipts,
    totalDeductibleExpenses,
    netActualProfit,
    presumptive44ADATaxable,
    presumptive44ADTaxable,
    activeTaxableProfit,
    tds194Credit,
    advanceTaxPaidTotal,
    gstUtilizationPct,
    gstThresholdCrossed: annualGrossReceipts >= gig.gstThreshold,
    newRegimeTax,
    oldRegimeTax,
    recommendedRegime,
    savingsAmount,
    activeTaxLiability,
    netPayableOrRefund,
    advanceSchedule,
  };
}

/**
 * Deterministic Indian Corporate Tax & GST Reconciliation Calculator
 * Supports Section 115BAA (22% + 10% surcharge + 4% cess = 25.168%) vs Standard Domestic Rates.
 */
export function calculateCorporateTaxSummary(corp: CorporateData): CorporateTaxSummary {
  const monthlyTotalPayroll = corp.departments.reduce((s, d) => s + d.monthlyGrossPayroll, 0);
  const monthlyTds192 = corp.departments.reduce((s, d) => s + d.monthlyTds192, 0);
  const totalHeadcount = corp.departments.reduce((s, d) => s + d.headcount, 0);
  const totalAnnualPayroll = monthlyTotalPayroll * 12;

  const ebitda = Math.max(0, corp.annualGrossRevenue - corp.annualOperatingExpenses - totalAnnualPayroll);
  const ebitdaMarginPct = corp.annualGrossRevenue > 0 ? (ebitda / corp.annualGrossRevenue) * 100 : 0;

  const taxableCorporateProfit = Math.max(
    0,
    ebitda - corp.annualDepreciationITAct - corp.annualInterestExpense
  );

  // Section 115BAA: 22% base + 10% flat surcharge + 4% cess => 25.168% effective
  const baaBase = Math.round(taxableCorporateProfit * 0.22);
  const baaSurcharge = Math.round(baaBase * 0.1);
  const baaCess = Math.round((baaBase + baaSurcharge) * 0.04);
  const baaTotal = baaBase + baaSurcharge + baaCess;

  // Standard Domestic Company: 25% (turnover <= ₹400Cr) or 30% + 7%/12% surcharge (>₹1Cr / >₹10Cr) + 4% cess
  const stdRate = corp.taxSection === 'standard30' ? 0.3 : 0.25;
  const stdBase = Math.round(taxableCorporateProfit * stdRate);
  const stdSurchargeRate =
    taxableCorporateProfit > 10_00_00_000
      ? 0.12
      : taxableCorporateProfit > 1_00_00_000
      ? 0.07
      : 0;
  const stdSurcharge = Math.round(stdBase * stdSurchargeRate);
  const stdCess = Math.round((stdBase + stdSurcharge) * 0.04);
  const stdTotal = stdBase + stdSurcharge + stdCess;

  const activeCorporateTax = corp.taxSection === '115BAA' ? baaTotal : stdTotal;
  const recommendedSection = baaTotal <= stdTotal ? '115BAA' : 'standard';
  const regimeSavings = Math.abs(baaTotal - stdTotal);

  const totalCreditsAndAdvance = corp.advanceTaxPaidCorporate + corp.tdsReceivable26AS;
  const netCorporateTaxPayable = activeCorporateTax - totalCreditsAndAdvance;

  const totalOutputGst = corp.gstQuarters.reduce((s, q) => s + q.outputGst, 0);
  const totalInputCredit = corp.gstQuarters.reduce((s, q) => s + q.inputTaxCredit, 0);

  return {
    annualRevenue: corp.annualGrossRevenue,
    monthlyAvgRevenue: Math.round(corp.annualGrossRevenue / 12),
    totalOperatingExpenses: corp.annualOperatingExpenses,
    totalAnnualPayroll,
    monthlyTotalPayroll,
    monthlyTds192,
    totalHeadcount,
    ebitda,
    ebitdaMarginPct,
    taxableCorporateProfit,
    sec115BAA: {
      baseTax: baaBase,
      surcharge: baaSurcharge,
      cess: baaCess,
      totalTax: baaTotal,
      effectiveRate: taxableCorporateProfit > 0 ? (baaTotal / taxableCorporateProfit) * 100 : 25.17,
    },
    standardRegime: {
      label: stdRate === 0.3 ? 'Standard Domestic (30%)' : 'Standard Domestic (25%)',
      baseRate: stdRate * 100,
      baseTax: stdBase,
      surcharge: stdSurcharge,
      cess: stdCess,
      totalTax: stdTotal,
      effectiveRate: taxableCorporateProfit > 0 ? (stdTotal / taxableCorporateProfit) * 100 : stdRate * 100,
    },
    activeCorporateTax,
    recommendedSection,
    regimeSavings,
    totalCreditsAndAdvance,
    netCorporateTaxPayable,
    gstSummary: {
      totalOutputGst,
      totalInputCredit,
      netGstPayable: Math.max(0, totalOutputGst - totalInputCredit),
    },
  };
}
