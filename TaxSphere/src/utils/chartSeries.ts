import type {
  FinancialYear,
  InvestmentRecord,
  TransactionRecord,
} from '../types/finance.ts';

const FY_MONTH_LABELS = ['Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec', 'Jan', 'Feb', 'Mar'] as const;

function getFyMonthIndex(isoDate: string, fy: FinancialYear): number | null {
  const parts = isoDate.split('-');
  if (parts.length < 2) return null;
  const year = Number(parts[0]);
  const month = Number(parts[1]);
  if (!Number.isFinite(year) || !Number.isFinite(month) || month < 1 || month > 12) {
    return null;
  }
  const fyStartYear = fy === 'FY 2023-24' ? 2023 : fy === 'FY 2024-25' ? 2024 : 2025;
  if (month >= 4 && year === fyStartYear) return month - 4;
  if (month <= 3 && year === fyStartYear + 1) return month + 8;
  return null;
}

export interface IndividualMonthlyCashflowPoint {
  month: string;
  salary: number;
  bonus: number;
  otherIncome: number;
  totalIncome: number;
  expenses: number;
  investments: number;
  savings: number;
}

export function buildIndividualMonthlyCashflowSeries(
  transactions: TransactionRecord[],
  fy: FinancialYear
): IndividualMonthlyCashflowPoint[] {
  const fyTxns = transactions.filter((t) => t.financialYear === fy);
  if (fyTxns.length === 0) return [];

  const buckets: IndividualMonthlyCashflowPoint[] = FY_MONTH_LABELS.map((month) => ({
    month,
    salary: 0,
    bonus: 0,
    otherIncome: 0,
    totalIncome: 0,
    expenses: 0,
    investments: 0,
    savings: 0,
  }));

  let matchedCount = 0;
  for (const t of fyTxns) {
    const idx = getFyMonthIndex(t.date, fy);
    if (idx === null) continue;
    matchedCount += 1;
    const b = buckets[idx];
    if (t.type === 'Credit') {
      if (t.category === 'Salary Credit') b.salary += t.amount;
      else if (t.category === 'Bonus & Incentive') b.bonus += t.amount;
      else b.otherIncome += t.amount;
      b.totalIncome += t.amount;
    } else if (t.category === 'Investments' || t.category === 'Savings Transfer') {
      b.investments += t.amount;
    } else {
      b.expenses += t.amount;
    }
  }

  if (matchedCount === 0) return [];

  for (const b of buckets) {
    b.savings = Math.max(0, b.totalIncome - b.expenses - b.investments);
  }
  return buckets;
}

export interface GigMonthlyPoint {
  month: string;
  receipts: number;
  expenses: number;
  netSurplus: number;
}

export function buildGigMonthlySeries(
  transactions: TransactionRecord[],
  fy: FinancialYear
): GigMonthlyPoint[] {
  const fyTxns = transactions.filter((t) => t.financialYear === fy);
  if (fyTxns.length === 0) return [];

  const buckets: GigMonthlyPoint[] = FY_MONTH_LABELS.map((month) => ({
    month,
    receipts: 0,
    expenses: 0,
    netSurplus: 0,
  }));

  let matchedCount = 0;
  for (const t of fyTxns) {
    const idx = getFyMonthIndex(t.date, fy);
    if (idx === null) continue;
    matchedCount += 1;
    const b = buckets[idx];
    if (t.type === 'Credit') {
      b.receipts += t.amount;
    } else if (t.category !== 'Investments' && t.category !== 'Savings Transfer') {
      b.expenses += t.amount;
    }
  }

  if (matchedCount === 0) return [];

  for (const b of buckets) {
    b.netSurplus = Math.max(0, b.receipts - b.expenses);
  }
  return buckets;
}

export interface CorporateQuarterlyPoint {
  quarter: string;
  revenue: number;
  payroll: number;
  opex: number;
  ebitda: number;
}

export function buildCorporateQuarterlySeries(
  transactions: TransactionRecord[],
  fy: FinancialYear
): CorporateQuarterlyPoint[] {
  const fyTxns = transactions.filter((t) => t.financialYear === fy);
  if (fyTxns.length === 0) return [];

  const labels = ['Q1 (Apr–Jun)', 'Q2 (Jul–Sep)', 'Q3 (Oct–Dec)', 'Q4 (Jan–Mar)'];
  const buckets: CorporateQuarterlyPoint[] = labels.map((quarter) => ({
    quarter,
    revenue: 0,
    payroll: 0,
    opex: 0,
    ebitda: 0,
  }));

  let matchedCount = 0;
  for (const t of fyTxns) {
    const mIdx = getFyMonthIndex(t.date, fy);
    if (mIdx === null) continue;
    matchedCount += 1;
    const qIdx = Math.floor(mIdx / 3);
    const b = buckets[qIdx];
    if (t.type === 'Credit') {
      b.revenue += t.amount;
    } else if (t.category === 'Salary Credit') {
      b.payroll += t.amount;
    } else if (t.category !== 'Tax Payments' && t.category !== 'Investments' && t.category !== 'Savings Transfer') {
      b.opex += t.amount;
    }
  }

  if (matchedCount === 0) return [];

  for (const b of buckets) {
    b.ebitda = Math.max(0, b.revenue - b.payroll - b.opex);
  }
  return buckets;
}

export interface InvestmentCumulativePoint {
  label: string;
  invested: number;
}

/**
 * Derives cumulative invested cost strictly from each holding's recorded investmentDate
 * without plotting current market values as historical points.
 */
export function buildInvestmentCostPoints(
  investments: InvestmentRecord[]
): InvestmentCumulativePoint[] {
  if (investments.length === 0) return [];
  const valid = investments
    .filter((i) => Boolean(i.investmentDate) && i.investedAmount > 0)
    .slice()
    .sort((a, b) => a.investmentDate.localeCompare(b.investmentDate));
  if (valid.length === 0) return [];

  const byMonth = new Map<string, number>();
  for (const item of valid) {
    const monthKey = item.investmentDate.slice(0, 7);
    byMonth.set(monthKey, (byMonth.get(monthKey) ?? 0) + item.investedAmount);
  }

  let cumulativeInvested = 0;
  const points: InvestmentCumulativePoint[] = [];
  for (const [label, added] of Array.from(byMonth.entries()).sort((a, b) => a[0].localeCompare(b[0]))) {
    cumulativeInvested += added;
    points.push({
      label,
      invested: Math.round(cumulativeInvested),
    });
  }
  return points.length >= 2 ? points : [];
}
