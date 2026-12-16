import React, { useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { motion } from 'motion/react';
import {
  Area,
  AreaChart,
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  Pie,
  PieChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import {
  ArrowDownRight,
  ArrowUpRight,
  Bot,
  Briefcase,
  Building2,
  ChevronRight,
  Edit3,
  ReceiptIndianRupee,
  TrendingUp,
} from 'lucide-react';
import { useFinance } from '../context/FinanceContext';
import { TaxCalculationStatusNotice } from '../components/TaxCalculationStatusNotice';
import { formatINR, formatINRCompact, formatPercent } from '../utils/formatters';
import {
  buildCorporateQuarterlySeries,
  buildGigMonthlySeries,
  buildIndividualMonthlyCashflowSeries,
} from '../utils/chartSeries';
import { Modal } from '../components/Modal';
import { SPRING_SNAPPY, StaggerGrid, StaggerItem } from '../components/MotionPrimitives';

interface SparklinePoint {
  v: number;
}

const MiniSparkline: React.FC<{ data: SparklinePoint[]; color: string; id: string }> = ({
  data,
  color,
  id,
}) => {
  if (data.length < 2) {
    return null;
  }
  return (
    <div className="w-16 sm:w-24 h-10 shrink-0">
      <ResponsiveContainer width="100%" height="100%">
        <AreaChart data={data} margin={{ top: 2, right: 2, bottom: 2, left: 2 }}>
          <defs>
            <linearGradient id={id} x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor={color} stopOpacity={0.32} />
              <stop offset="100%" stopColor={color} stopOpacity={0.02} />
            </linearGradient>
          </defs>
          <Area
            type="monotone"
            dataKey="v"
            stroke={color}
            strokeWidth={2}
            fill={`url(#${id})`}
            isAnimationActive={false}
          />
        </AreaChart>
      </ResponsiveContainer>
    </div>
  );
};

const ALLOCATION_COLORS = ['#141316', '#B46927', '#059669', '#D97706', '#57534E', '#A89F96'];

const CHART_TOOLTIP_STYLE = {
  borderRadius: 16,
  border: '1px solid rgba(20, 19, 22, 0.12)',
  backgroundColor: 'rgba(252, 250, 247, 0.96)',
  fontSize: 12,
  color: '#141316',
};

export const HomeDashboard: React.FC = () => {
  const {
    state,
    selectedTaxYear,
    isSupportedTaxYear,
    selectedAssessmentYear,
    unsupportedTaxYearMessage,
    setFinancialYear,
    calculationStatus,
    calculationError,
    calculationMetadata,
    calculationIsStale,
    refreshCalculations,
    selectedOrganization,
    canEditCorporateTaxInputs,
    grantUserConsent,
    grantOrganizationConsent,
    salarySummary,
    taxComparison,
    gigTaxSummary,
    corporateTaxSummary,
    portfolioSummary,
    insuranceSummary,
    netWorthSummary,
    updateSalary,
    openAiDrawer,
  } = useFinance();

  const effectiveCalcStatus = !isSupportedTaxYear ? 'unsupported_year' : calculationStatus;
  const effectiveCalcError =
    (!isSupportedTaxYear ? unsupportedTaxYearMessage : calculationError) ?? null;

  const handleGrantCalcConsent = async () => {
    if (state.persona === 'corporate' && selectedOrganization) {
      await grantOrganizationConsent(
        selectedOrganization.id,
        'CORPORATE_RECONCILIATION',
        'Explicit consent granted from dashboard'
      );
      return;
    }
    await grantUserConsent(
      state.persona === 'gig' ? 'GIG_TAX_PROCESSING' : 'PERSONAL_TAX_ADVISORY',
      'Explicit consent granted from dashboard'
    );
  };

  const [chartMode, setChartMode] = useState<'cashflow' | 'savings'>('cashflow');
  const [editSalaryOpen, setEditSalaryOpen] = useState(false);
  const [salaryForm, setSalaryForm] = useState(state.salary);
  const [isSavingSalary, setIsSavingSalary] = useState(false);
  const [salaryModalError, setSalaryModalError] = useState<string | null>(null);

  const openSalaryEditor = () => {
    setSalaryForm(state.salary);
    setSalaryModalError(null);
    setEditSalaryOpen(true);
  };

  const handleSaveSalary = async (e: React.FormEvent) => {
    e.preventDefault();
    setIsSavingSalary(true);
    setSalaryModalError(null);
    try {
      await updateSalary(salaryForm);
      setEditSalaryOpen(false);
    } catch (err) {
      setSalaryModalError(
        err instanceof Error ? err.message : 'Failed to save salary structure to PostgreSQL.'
      );
    } finally {
      setIsSavingSalary(false);
    }
  };

  // --- INDIVIDUAL METRICS ---
  const ctcGrowthPct =
    salarySummary && state.salary.previousYearCtc > 0
      ? ((salarySummary.annualCtc - state.salary.previousYearCtc) / state.salary.previousYearCtc) *
        100
      : 0;

  const takeHomeChangePct =
    salarySummary && state.salary.previousMonthNetSalary > 0
      ? ((salarySummary.monthlyTakeHome - state.salary.previousMonthNetSalary) /
          state.salary.previousMonthNetSalary) *
        100
      : 0;

  const monthlyInsurance = Math.round(insuranceSummary.totalAnnualPremium / 12);
  const monthlyTax = taxComparison ? Math.round(taxComparison.activeRegimeLiability / 12) : 0;
  const monthlyInvestment = portfolioSummary.monthlySipTotal;
  const monthlyLoanEmi = netWorthSummary.totalMonthlyEmi;
  const monthlyHousehold = salarySummary
    ? state.salary.monthlyRentPaid > 0 || salarySummary.monthlyTakeHome > 0
      ? state.salary.monthlyRentPaid + Math.round(salarySummary.monthlyTakeHome * 0.12)
      : 0
    : state.salary.monthlyRentPaid;
  const monthlySavings = salarySummary
    ? Math.max(
        0,
        salarySummary.monthlyTakeHome -
          monthlyHousehold -
          monthlyInvestment -
          monthlyInsurance -
          monthlyLoanEmi
      )
    : 0;

  const monthlyCashflowData = useMemo(
    () => buildIndividualMonthlyCashflowSeries(state.transactions, state.selectedFY),
    [state.transactions, state.selectedFY]
  );

  const unavailableStatusLabel =
    effectiveCalcStatus === 'loading'
      ? 'Computing…'
      : effectiveCalcStatus === 'unsupported_year'
      ? `Unsupported (${selectedTaxYear})`
      : effectiveCalcStatus === 'consent_required'
      ? 'Consent required'
      : effectiveCalcStatus === 'missing_inputs'
      ? 'Inputs required'
      : 'Unavailable';

  const individualOverviewCards = [
    salarySummary
      ? {
          id: 'monthly-salary',
          title: 'Monthly Salary',
          amount: formatINR(salarySummary.grossMonthlySalary),
          change:
            monthlyCashflowData.length > 0 ? `${monthlyCashflowData.length} mo ledger` : 'Backend computed',
          positive: salarySummary.grossMonthlySalary > 0,
          comparison: state.selectedFY,
          tag: state.isDemoData ? 'Demo · Gross' : 'Actual · Gross',
          color: '#141316',
          spark: monthlyCashflowData.map((p) => ({ v: p.salary })),
          route: '/salary',
        }
      : {
          id: 'monthly-salary',
          title: 'Monthly Salary',
          amount: effectiveCalcStatus === 'loading' ? 'Computing…' : 'Unavailable',
          change: unavailableStatusLabel,
          positive: false,
          comparison: effectiveCalcError || 'Requires saved salary & deductions in PostgreSQL',
          tag: selectedTaxYear,
          color: '#141316',
          spark: [] as SparklinePoint[],
          route: '/salary',
        },
    salarySummary
      ? {
          id: 'annual-ctc',
          title: 'Annual CTC',
          amount: formatINR(salarySummary.annualCtc),
          change: state.salary.previousYearCtc > 0 ? formatPercent(ctcGrowthPct) : 'No prev FY',
          positive: ctcGrowthPct >= 0,
          comparison:
            state.salary.previousYearCtc > 0
              ? `vs ${formatINRCompact(state.salary.previousYearCtc)} prev FY`
              : 'Add previous FY CTC to compare',
          tag: state.isDemoData ? 'Demo · Fixed + Bonus' : 'Actual · CTC',
          color: '#B46927',
          spark:
            state.salary.previousYearCtc > 0 && salarySummary.annualCtc > 0
              ? [{ v: state.salary.previousYearCtc }, { v: salarySummary.annualCtc }]
              : [],
          route: '/salary',
        }
      : {
          id: 'annual-ctc',
          title: 'Annual CTC',
          amount: effectiveCalcStatus === 'loading' ? 'Computing…' : 'Unavailable',
          change: unavailableStatusLabel,
          positive: false,
          comparison: 'Calculated by backend rules engine',
          tag: selectedTaxYear,
          color: '#B46927',
          spark: [] as SparklinePoint[],
          route: '/salary',
        },
    salarySummary
      ? {
          id: 'take-home',
          title: 'Take-Home Salary',
          amount: formatINR(salarySummary.monthlyTakeHome),
          change:
            state.salary.previousMonthNetSalary > 0 ? formatPercent(takeHomeChangePct) : 'Current FY',
          positive: takeHomeChangePct >= 0,
          comparison:
            state.salary.previousMonthNetSalary > 0
              ? 'vs previous month credit'
              : 'Monthly net estimate',
          tag: 'Estimated · Net / mo',
          color: '#059669',
          spark:
            state.salary.previousMonthNetSalary > 0 && salarySummary.monthlyTakeHome > 0
              ? [{ v: state.salary.previousMonthNetSalary }, { v: salarySummary.monthlyTakeHome }]
              : [],
          route: '/salary',
        }
      : {
          id: 'take-home',
          title: 'Take-Home Salary',
          amount: effectiveCalcStatus === 'loading' ? 'Computing…' : 'Unavailable',
          change: unavailableStatusLabel,
          positive: false,
          comparison: 'Requires persisted salary & deductions',
          tag: selectedTaxYear,
          color: '#059669',
          spark: [] as SparklinePoint[],
          route: '/salary',
        },
    {
      id: 'net-worth',
      title: 'Total Net Worth',
      amount: formatINRCompact(netWorthSummary.netWorth),
      change: netWorthSummary.totalAssets > 0 ? 'Assets − Debt' : 'No assets yet',
      positive: netWorthSummary.netWorth >= 0,
      comparison: `Assets ${formatINRCompact(netWorthSummary.totalAssets)} − Debt ${formatINRCompact(
        netWorthSummary.totalLiabilities
      )}`,
      tag: 'Estimated · Consolidated',
      color: '#57534E',
      spark: [] as SparklinePoint[],
      route: '/assets',
    },
    {
      id: 'total-investments',
      title: 'Total Investments',
      amount: formatINR(portfolioSummary.currentValue),
      change: formatPercent(portfolioSummary.returnPercent),
      positive: portfolioSummary.returnPercent >= 0,
      comparison: `Invested ${formatINRCompact(portfolioSummary.totalInvested)}`,
      tag: `${state.investments.length} Holdings · Market Val`,
      color: '#141316',
      spark: [] as SparklinePoint[],
      route: '/investments',
    },
    taxComparison
      ? {
          id: 'tax-liability',
          title: 'Estimated Tax Liability',
          amount: formatINR(taxComparison.activeRegimeLiability),
          change:
            taxComparison.recommendedRegime === state.profile.preferredRegime
              ? `Optimal (${taxComparison.recommendedRegime === 'new' ? 'New' : 'Old'})`
              : `Save ${formatINRCompact(taxComparison.savingsAmount)}`,
          positive: taxComparison.recommendedRegime === state.profile.preferredRegime,
          comparison: `${state.selectedFY} · Effective ${(
            state.profile.preferredRegime === 'new'
              ? taxComparison.newRegime.effectiveTaxRate
              : taxComparison.oldRegime.effectiveTaxRate
          ).toFixed(1)}%`,
          tag: 'Deterministic Engine',
          color: '#D97706',
          spark: [] as SparklinePoint[],
          route: '/tax',
        }
      : {
          id: 'tax-liability',
          title: 'Estimated Tax Liability',
          amount: effectiveCalcStatus === 'loading' ? 'Computing…' : 'Unavailable',
          change: unavailableStatusLabel,
          positive: false,
          comparison: effectiveCalcError || 'Tax rules or persisted inputs unavailable',
          tag: selectedTaxYear,
          color: '#D97706',
          spark: [] as SparklinePoint[],
          route: '/tax',
        },
  ];

  // --- GIG WORKER CHARTS ---
  const gigMonthlyChartData = useMemo(
    () => buildGigMonthlySeries(state.transactions, state.selectedFY),
    [state.transactions, state.selectedFY]
  );

  const gigStreamMixData = useMemo(
    () =>
      state.gig.streams.map((s) => ({
        name: s.clientOrPlatform,
        value: s.monthlyAvgPayout * 12,
      })),
    [state.gig.streams]
  );

  // --- CORPORATE CHARTS ---
  const corpQuarterlyChartData = useMemo(
    () => buildCorporateQuarterlySeries(state.transactions, state.selectedFY),
    [state.transactions, state.selectedFY]
  );

  const allocationData = useMemo(
    () => [
      { name: 'Household Expenses', value: monthlyHousehold },
      { name: 'Investments', value: monthlyInvestment },
      { name: 'Insurance', value: monthlyInsurance },
      ...(taxComparison ? [{ name: 'Tax Payments', value: monthlyTax }] : []),
      ...(salarySummary ? [{ name: 'Savings', value: monthlySavings }] : []),
      { name: 'Loan Repayments', value: monthlyLoanEmi },
    ],
    [
      monthlyHousehold,
      monthlyInvestment,
      monthlyInsurance,
      taxComparison,
      monthlyTax,
      salarySummary,
      monthlySavings,
      monthlyLoanEmi,
    ]
  );

  const totalAllocation = allocationData.reduce((s, item) => s + item.value, 0);

  const salaryBreakdownRows = [
    { label: 'Basic Salary', value: state.salary.basicMonthly, type: 'earning' as const },
    { label: 'House Rent Allowance (HRA)', value: state.salary.hraMonthly, type: 'earning' as const },
    { label: 'Special Allowance', value: state.salary.specialAllowanceMonthly, type: 'earning' as const },
    { label: 'Leave Travel Allowance (LTA)', value: state.salary.ltaMonthly, type: 'earning' as const },
    {
      label: 'Bonus (Monthly Avg)',
      value: Math.round(state.salary.annualBonus / 12),
      type: 'earning' as const,
      sub: `${formatINR(state.salary.annualBonus)} / yr`,
    },
    { label: 'Employee PF Contribution', value: -state.salary.employeePfMonthly, type: 'deduction' as const },
    { label: 'Professional Tax', value: -state.salary.professionalTaxMonthly, type: 'deduction' as const },
    { label: 'Monthly TDS Deducted', value: -state.salary.monthlyTds, type: 'deduction' as const },
  ];

  const corpOutflowDonut = useMemo(
    () =>
      corporateTaxSummary
        ? [
            { name: 'Annual Payroll', value: corporateTaxSummary.totalAnnualPayroll },
            { name: 'Operating Expenses', value: corporateTaxSummary.totalOperatingExpenses },
            { name: 'Corporate Tax Prov.', value: corporateTaxSummary.activeCorporateTax },
            { name: 'Net GST Outflow', value: corporateTaxSummary.gstSummary.netGstPayable },
            {
              name: 'Retained Surplus',
              value: Math.max(0, corporateTaxSummary.ebitda - corporateTaxSummary.activeCorporateTax),
            },
          ]
        : [],
    [corporateTaxSummary]
  );

  // =========================================================================
  // VIEW B: GIG WORKER / FREELANCER DASHBOARD (01B)
  // =========================================================================
  if (state.persona === 'gig') {
    const gigCards = [
      gigTaxSummary
        ? {
            id: 'gig-monthly',
            title: 'Monthly Avg Payouts',
            amount: formatINR(gigTaxSummary.monthlyAvgReceipts),
            change: `${state.gig.streams.length} Active Streams`,
            positive: true,
            comparison: 'Retainers, platforms & exports',
            tag: 'Personal · Gig Worker',
            color: '#141316',
            spark: gigMonthlyChartData.map((p) => ({ v: p.receipts })),
            route: '/salary',
          }
        : {
            id: 'gig-monthly',
            title: 'Monthly Avg Payouts',
            amount: effectiveCalcStatus === 'loading' ? 'Computing…' : 'Unavailable',
            change: unavailableStatusLabel,
            positive: false,
            comparison: effectiveCalcError || 'Gig tax calculations unavailable',
            tag: selectedTaxYear,
            color: '#141316',
            spark: [] as SparklinePoint[],
            route: '/salary',
          },
      gigTaxSummary
        ? {
            id: 'gig-annual',
            title: 'Projected Annual Receipts',
            amount: formatINR(gigTaxSummary.annualGrossReceipts),
            change: `${gigTaxSummary.gstUtilizationPct.toFixed(0)}% of ₹20L GST`,
            positive: !gigTaxSummary.gstThresholdCrossed,
            comparison: gigTaxSummary.gstThresholdCrossed ? 'GST registration required' : 'Below ₹20L threshold',
            tag: state.selectedFY,
            color: '#B46927',
            spark: [] as SparklinePoint[],
            route: '/salary',
          }
        : {
            id: 'gig-annual',
            title: 'Projected Annual Receipts',
            amount: effectiveCalcStatus === 'loading' ? 'Computing…' : 'Unavailable',
            change: unavailableStatusLabel,
            positive: false,
            comparison: 'Requires persisted gig profile + consent',
            tag: selectedTaxYear,
            color: '#B46927',
            spark: [] as SparklinePoint[],
            route: '/salary',
          },
      gigTaxSummary
        ? {
            id: 'gig-expenses',
            title: 'Deductible Business Expenses',
            amount: formatINR(gigTaxSummary.totalDeductibleExpenses),
            change: `${state.gig.expenses.length} Categories`,
            positive: true,
            comparison: `Actual Net: ${formatINRCompact(gigTaxSummary.netActualProfit)}`,
            tag: 'Software, Hardware & Studio',
            color: '#57534E',
            spark: gigMonthlyChartData.map((p) => ({ v: p.expenses })),
            route: '/salary',
          }
        : {
            id: 'gig-expenses',
            title: 'Deductible Business Expenses',
            amount: effectiveCalcStatus === 'loading' ? 'Computing…' : 'Unavailable',
            change: unavailableStatusLabel,
            positive: false,
            comparison: 'Net profit computation unavailable',
            tag: selectedTaxYear,
            color: '#57534E',
            spark: [] as SparklinePoint[],
            route: '/salary',
          },
      gigTaxSummary
        ? {
            id: 'gig-44ada',
            title: `Taxable Profit (${state.gig.presumptiveScheme === '44ADA' ? 'Sec 44ADA · 50%' : state.gig.presumptiveScheme === '44AD' ? 'Sec 44AD · 6%' : 'Regular Books'})`,
            amount: formatINR(gigTaxSummary.activeTaxableProfit),
            change: state.gig.presumptiveScheme === '44ADA' ? '50% Flat Deduction' : 'Active Scheme',
            positive: true,
            comparison: `vs ${formatINRCompact(gigTaxSummary.netActualProfit)} regular profit`,
            tag: 'ITR-4 Sugam Eligible',
            color: '#059669',
            spark: [] as SparklinePoint[],
            route: '/tax',
          }
        : {
            id: 'gig-44ada',
            title: `Taxable Profit (${state.gig.presumptiveScheme === '44ADA' ? 'Sec 44ADA' : state.gig.presumptiveScheme === '44AD' ? 'Sec 44AD' : 'Regular Books'})`,
            amount: effectiveCalcStatus === 'loading' ? 'Computing…' : 'Unavailable',
            change: unavailableStatusLabel,
            positive: false,
            comparison: 'Presumptive tax computation unavailable',
            tag: selectedTaxYear,
            color: '#059669',
            spark: [] as SparklinePoint[],
            route: '/tax',
          },
      {
        id: 'gig-investments',
        title: 'Total Investments & Corpus',
        amount: formatINR(portfolioSummary.currentValue),
        change: formatPercent(portfolioSummary.returnPercent),
        positive: portfolioSummary.returnPercent >= 0,
        comparison: `Invested ${formatINRCompact(portfolioSummary.totalInvested)}`,
        tag: `${state.investments.length} Holdings`,
        color: '#141316',
        spark: [] as SparklinePoint[],
        route: '/investments',
      },
      gigTaxSummary
        ? {
            id: 'gig-tax',
            title: 'Estimated Tax Liability',
            amount: formatINR(gigTaxSummary.activeTaxLiability),
            change:
              gigTaxSummary.netPayableOrRefund <= 0
                ? `Refund ${formatINRCompact(Math.abs(gigTaxSummary.netPayableOrRefund))}`
                : `Due ${formatINRCompact(gigTaxSummary.netPayableOrRefund)}`,
            positive: gigTaxSummary.netPayableOrRefund <= 0,
            comparison: `194J/O TDS ${formatINRCompact(gigTaxSummary.tds194Credit)} · Adv ${formatINRCompact(
              gigTaxSummary.advanceTaxPaidTotal
            )}`,
            tag: 'Deterministic Engine',
            color: '#D97706',
            spark: [] as SparklinePoint[],
            route: '/tax',
          }
        : {
            id: 'gig-tax',
            title: 'Estimated Tax Liability',
            amount: effectiveCalcStatus === 'loading' ? 'Computing…' : 'Unavailable',
            change: unavailableStatusLabel,
            positive: false,
            comparison: effectiveCalcError || 'Backend gig tax calculation unavailable',
            tag: selectedTaxYear,
            color: '#D97706',
            spark: [] as SparklinePoint[],
            route: '/tax',
          },
    ];

    const totalStreamVal = gigStreamMixData.reduce((s, i) => s + i.value, 0);

    return (
      <div className="space-y-7">
        {/* High-Contrast Twilight Spatial Hero Header */}
        <section className="flex flex-col md:flex-row md:items-end justify-between gap-4 pt-1">
          <div className="flex items-start gap-4">
            <span className="font-condensed text-5xl sm:text-6xl font-bold leading-none text-white/95 tracking-tight select-none">
              01B
            </span>
            <div>
              <p className="text-xs font-medium text-white/75 flex items-center gap-2 flex-wrap">
                <span>Personal · Gig Worker &amp; Freelancer</span>
                <span aria-hidden="true">·</span>
                <span className="font-mono-num">{state.selectedFY}</span>
                <span aria-hidden="true">·</span>
                <span>
                  Scheme:{' '}
                  <strong className="text-[#F4D3A1]">
                    {state.gig.presumptiveScheme === '44ADA'
                      ? 'Section 44ADA (50% Presumptive)'
                      : state.gig.presumptiveScheme === '44AD'
                      ? 'Section 44AD (6% Digital)'
                      : 'Regular Books'}
                  </strong>
                </span>
              </p>
              <h1 className="mt-1 text-2xl sm:text-3xl font-bold tracking-tight text-white font-display text-balance">
                Welcome back, {state.profile.fullName}
              </h1>
              <p className="mt-1 text-sm text-white/80">
                {state.gig.professionTitle} · Client retainers, 194J TDS credits, GST ₹20L watch &amp; 44ADA tax picture.
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2.5 flex-wrap">
            <Link
              to="/salary"
              className="inline-flex items-center gap-2 rounded-full glass-pill-light px-4 py-2 text-xs font-semibold transition-transform hover:scale-[1.01] whitespace-nowrap"
            >
              <Briefcase className="w-3.5 h-3.5 text-[#141316]" />
              Manage Gig Income
            </Link>
            <button
              type="button"
              onClick={() =>
                openAiDrawer(
                  `Analyze my Section 44ADA presumptive tax vs Regular Books for ${state.selectedFY}, my 194J TDS credits, and GST ₹20L threshold readiness.`
                )
              }
              className="inline-flex items-center gap-2 rounded-full glass-pill-active px-4 py-2 text-xs font-semibold text-white hover:opacity-95 transition-opacity cursor-pointer whitespace-nowrap"
            >
              <Bot className="w-3.5 h-3.5" />
              Ask AI Tax Assistant
            </button>
          </div>
        </section>

        {effectiveCalcStatus !== 'ready' && (
          <TaxCalculationStatusNotice
            status={effectiveCalcStatus}
            selectedTaxYear={selectedTaxYear}
            persona="gig"
            error={effectiveCalcError}
            title="Gig Tax & Presumptive Calculations Unavailable"
            onGrantConsent={handleGrantCalcConsent}
            onSelectYear={(fy) => void setFinancialYear(fy)}
            onRetry={refreshCalculations}
          />
        )}

        {/* 6 Gig KPI Cards */}
        <section aria-label="Gig Financial Overview">
          <StaggerGrid className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3.5 sm:gap-5">
            {gigCards.map((card, index) => (
              <StaggerItem key={card.id} hoverLift>
                <Link
                  to={card.route}
                  className={`group rounded-3xl p-4 sm:p-6 flex flex-col justify-between h-full ${
                    index === 0 ? 'glass-card-lavender' : 'glass-card'
                  }`}
                >
                  <div className="flex items-start justify-between gap-2">
                    <div>
                      <p className="text-xs font-semibold text-[#524C48]">{card.title}</p>
                      <p className="mt-0.5 text-[11px] text-[#7A716A]">{card.tag}</p>
                    </div>
                    <span className="text-[#141316]/50 group-hover:text-[#141316] group-hover:translate-x-0.5 transition-all">
                      <ChevronRight className="w-4 h-4" />
                    </span>
                  </div>

                  <div className="mt-3.5 sm:mt-4 flex items-end justify-between gap-3">
                    <div className="min-w-0">
                      <p className="text-xl sm:text-[26px] font-bold text-[#141316] font-mono-num tracking-tight truncate">
                        {card.amount}
                      </p>
                      <div className="mt-1.5 flex items-center gap-1.5 text-xs flex-wrap">
                        <span
                          className={`inline-flex items-center gap-0.5 font-semibold font-mono-num ${
                            card.positive ? 'text-emerald-800' : 'text-amber-800'
                          }`}
                        >
                          {card.positive ? (
                            <ArrowUpRight className="w-3.5 h-3.5" />
                          ) : (
                            <ArrowDownRight className="w-3.5 h-3.5" />
                          )}
                          {card.change}
                        </span>
                        <span className="text-[#6B625B] text-[11px] truncate">{card.comparison}</span>
                      </div>
                    </div>
                    <MiniSparkline data={card.spark} color={card.color} id={`spark-${card.id}`} />
                  </div>
                </Link>
              </StaggerItem>
            ))}
          </StaggerGrid>
        </section>

        {/* Main Analytics Row: Payouts vs Expenses + Stream Mix & GST Gauge */}
        <section className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-stretch">
          <div className="lg:col-span-8 glass-card rounded-3xl p-5 sm:p-6 flex flex-col">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 mb-5">
              <div>
                <h2 className="text-base sm:text-lg font-bold text-[#141316] font-display">
                  Monthly Gig Payouts vs Business Expenses
                </h2>
                <p className="text-xs text-[#524C48] mt-0.5">
                  Client retainers, platform payouts, deductible studio expenses &amp; monthly surplus ({state.selectedFY})
                </p>
              </div>
              <Link
                to="/salary"
                className="text-xs font-semibold text-[#141316] hover:underline whitespace-nowrap"
              >
                Edit Streams →
              </Link>
            </div>

            <div className="h-72 w-full">
              {gigMonthlyChartData.length === 0 ? (
                <div className="h-full rounded-2xl border border-dashed border-black/15 flex flex-col items-center justify-center text-center px-4">
                  <p className="text-sm font-semibold text-[#141316]">
                    No monthly transaction history recorded for {state.selectedFY}
                  </p>
                  <p className="text-xs text-[#6B625B] mt-1 max-w-sm">
                    Add transactions or switch to a financial year with recorded entries to view monthly payouts vs. expenses.
                  </p>
                </div>
              ) : (
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={gigMonthlyChartData} barGap={4} margin={{ top: 8, right: 8, left: -8, bottom: 0 }}>
                    <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#E4DDD5" />
                    <XAxis dataKey="month" axisLine={false} tickLine={false} tick={{ fill: '#524C48', fontSize: 12 }} />
                    <YAxis
                      axisLine={false}
                      tickLine={false}
                      tick={{ fill: '#524C48', fontSize: 11 }}
                      tickFormatter={(v) => `₹${Math.round(v / 1000)}k`}
                    />
                    <Tooltip
                      cursor={{ fill: 'rgba(20, 19, 22, 0.05)' }}
                      contentStyle={CHART_TOOLTIP_STYLE}
                      formatter={(value, name) => [formatINR(Number(value ?? 0)), String(name ?? '')]}
                    />
                    <Bar dataKey="receipts" name="Gross Payouts" fill="#141316" radius={[6, 6, 0, 0]} maxBarSize={22} />
                    <Bar dataKey="expenses" name="Deductible Expenses" fill="#B46927" radius={[6, 6, 0, 0]} maxBarSize={22} />
                  </BarChart>
                </ResponsiveContainer>
              )}
            </div>

            {gigTaxSummary ? (
              <div className="mt-4 pt-4 border-t border-black/10 grid grid-cols-2 sm:grid-cols-4 gap-3 text-xs">
                <div>
                  <p className="text-[#6B625B]">Annual Receipts</p>
                  <p className="font-bold text-[#141316] font-mono-num mt-0.5">
                    {formatINR(gigTaxSummary.annualGrossReceipts)}
                  </p>
                </div>
                <div>
                  <p className="text-[#6B625B]">TDS 194J / 194O Credit</p>
                  <p className="font-bold text-[#B46927] font-mono-num mt-0.5">
                    {formatINR(gigTaxSummary.tds194Credit)}
                  </p>
                </div>
                <div>
                  <p className="text-[#6B625B]">Advance Tax Paid</p>
                  <p className="font-bold text-[#141316] font-mono-num mt-0.5">
                    {formatINR(gigTaxSummary.advanceTaxPaidTotal)}
                  </p>
                </div>
                <div>
                  <p className="text-[#6B625B]">Net Surplus (Pre-Tax)</p>
                  <p className="font-bold text-emerald-800 font-mono-num mt-0.5">
                    {formatINR(gigTaxSummary.netActualProfit)}
                  </p>
                </div>
              </div>
            ) : (
              <div className="mt-4 pt-4 border-t border-black/10">
                <p className="text-xs font-medium text-amber-800">
                  Annual gig tax and TDS summary is unavailable for unsupported {selectedTaxYear}.
                </p>
              </div>
            )}
          </div>

          {/* Right: Stream Mix Donut + GST Threshold */}
          <div className="lg:col-span-4 glass-card rounded-3xl p-5 sm:p-6 flex flex-col justify-between gap-4">
            <div>
              <h2 className="text-base sm:text-lg font-bold text-[#141316] font-display">
                Client &amp; Platform Mix
              </h2>
              <p className="text-xs text-[#524C48] mt-0.5">
                Projected annual contribution across streams
              </p>
            </div>

            <div className="h-44 w-full relative">
              {totalStreamVal === 0 ? (
                <div className="h-full rounded-2xl border border-dashed border-black/15 flex items-center justify-center text-center px-3">
                  <p className="text-xs text-[#6B625B]">Add gig income streams to view annualized mix.</p>
                </div>
              ) : (
                <>
                  <ResponsiveContainer width="100%" height="100%">
                    <PieChart>
                      <Pie
                        data={gigStreamMixData}
                        dataKey="value"
                        nameKey="name"
                        cx="50%"
                        cy="50%"
                        innerRadius={48}
                        outerRadius={72}
                        paddingAngle={3}
                        stroke="none"
                      >
                        {gigStreamMixData.map((entry, idx) => (
                          <Cell key={entry.name} fill={ALLOCATION_COLORS[idx % ALLOCATION_COLORS.length]} />
                        ))}
                      </Pie>
                      <Tooltip contentStyle={CHART_TOOLTIP_STYLE} formatter={(val) => formatINR(Number(val ?? 0))} />
                    </PieChart>
                  </ResponsiveContainer>
                  <div className="absolute inset-0 flex flex-col items-center justify-center pointer-events-none">
                    <span className="text-[11px] text-[#6B625B]">Annualized</span>
                    <span className="text-sm font-bold text-[#141316] font-mono-num">
                      {formatINRCompact(totalStreamVal)}
                    </span>
                  </div>
                </>
              )}
            </div>

            <div className="space-y-1.5 text-xs">
              {gigStreamMixData.map((item, idx) => (
                <div key={item.name} className="flex items-center justify-between gap-2">
                  <div className="flex items-center gap-2 min-w-0">
                    <span
                      className="w-2.5 h-2.5 rounded-full shrink-0"
                      style={{ backgroundColor: ALLOCATION_COLORS[idx % ALLOCATION_COLORS.length] }}
                    />
                    <span className="text-[#3E3936] truncate">{item.name}</span>
                  </div>
                  <span className="font-mono-num font-semibold text-[#141316] shrink-0">
                    {formatINRCompact(item.value)}
                  </span>
                </div>
              ))}
            </div>

            {/* GST ₹20L Threshold Watch */}
            {gigTaxSummary ? (
              <div className="pt-3 border-t border-black/10">
                <div className="flex items-center justify-between text-xs mb-1.5">
                  <span className="font-semibold text-[#141316]">GST ₹20L Threshold Watch</span>
                  <span
                    className={`font-mono-num font-bold ${
                      gigTaxSummary.gstThresholdCrossed ? 'text-amber-800' : 'text-emerald-800'
                    }`}
                  >
                    {gigTaxSummary.gstUtilizationPct.toFixed(0)}%
                  </span>
                </div>
                <div className="w-full h-2 rounded-full bg-black/10 overflow-hidden">
                  <motion.div
                    initial={{ scaleX: 0 }}
                    animate={{ scaleX: 1 }}
                    transition={{ duration: 0.6, ease: [0.16, 1, 0.3, 1] }}
                    className={`h-full rounded-full origin-left ${
                      gigTaxSummary.gstThresholdCrossed ? 'bg-amber-700' : 'bg-[#141316]'
                    }`}
                    style={{ width: `${Math.min(100, gigTaxSummary.gstUtilizationPct)}%` }}
                  />
                </div>
                <p className="text-[11px] text-[#6B625B] mt-1.5">
                  {formatINR(gigTaxSummary.annualGrossReceipts)} of {formatINR(state.gig.gstThreshold)} service turnover limit.
                </p>
              </div>
            ) : (
              <div className="pt-3 border-t border-black/10 text-xs font-medium text-amber-800">
                GST threshold utilization is unavailable for unsupported {selectedTaxYear}.
              </div>
            )}
          </div>
        </section>

        {/* Bottom Row: Active Client Streams + 44ADA Tax Snapshot */}
        <section className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-stretch">
          <div className="lg:col-span-7 glass-card rounded-3xl p-5 sm:p-6">
            <div className="flex items-center justify-between gap-3 mb-4">
              <div>
                <h2 className="text-base sm:text-lg font-bold text-[#141316] font-display">
                  Active Gig &amp; Client Streams
                </h2>
                <p className="text-xs text-[#524C48] mt-0.5">
                  Retainers, international exports, and TDS u/s 194J / 194O tracking
                </p>
              </div>
              <Link to="/salary" className="text-xs font-semibold text-[#141316] hover:underline whitespace-nowrap">
                Manage all →
              </Link>
            </div>

            <div className="divide-y divide-black/8">
              {state.gig.streams.map((stream) => (
                <div key={stream.id} className="py-3 flex items-center justify-between gap-3 text-sm">
                  <div className="min-w-0">
                    <p className="font-semibold text-[#141316] truncate">{stream.clientOrPlatform}</p>
                    <p className="text-xs text-[#6B625B] mt-0.5">
                      {stream.streamType} · TDS {stream.tdsSection} ({stream.tdsDeductedRate}%)
                    </p>
                  </div>
                  <div className="text-right shrink-0">
                    <p className="font-mono-num font-bold text-[#141316]">
                      {formatINR(stream.monthlyAvgPayout)}/mo
                    </p>
                    <p className="text-[11px] font-mono-num text-[#6B625B]">
                      YTD {formatINRCompact(stream.ytdReceived)}
                    </p>
                  </div>
                </div>
              ))}
            </div>
          </div>

          <div className="lg:col-span-5 glass-card-lavender rounded-3xl p-5 sm:p-6 flex flex-col justify-between">
            {gigTaxSummary ? (
              <>
                <div>
                  <div className="flex items-center justify-between gap-2">
                    <h2 className="text-base font-bold text-[#141316] font-display">
                      Presumptive 44ADA Tax Snapshot
                    </h2>
                    <Link to="/tax" className="text-xs font-semibold text-[#141316] hover:underline">
                      Open Tax &amp; ITR-4
                    </Link>
                  </div>
                  <p className="text-xs text-[#524C48] mt-1">
                    Deterministic slab computation on {formatINR(gigTaxSummary.activeTaxableProfit)} taxable profit
                  </p>

                  <div className="mt-4 grid grid-cols-2 gap-3">
                    <div className="rounded-2xl glass-subcard p-3.5">
                      <p className="text-[11px] font-medium text-[#524C48]">New Regime Tax</p>
                      <p className="mt-1 text-base sm:text-lg font-bold text-[#141316] font-mono-num">
                        {formatINR(gigTaxSummary.newRegimeTax)}
                      </p>
                      <p className="text-[11px] text-[#6B625B] mt-0.5">
                        {gigTaxSummary.recommendedRegime === 'new' ? 'Recommended ★' : 'Alternative'}
                      </p>
                    </div>
                    <div className="rounded-2xl glass-subcard p-3.5">
                      <p className="text-[11px] font-medium text-[#524C48]">Old Regime Tax</p>
                      <p className="mt-1 text-base sm:text-lg font-bold text-[#141316] font-mono-num">
                        {formatINR(gigTaxSummary.oldRegimeTax)}
                      </p>
                      <p className="text-[11px] text-[#6B625B] mt-0.5">
                        {gigTaxSummary.recommendedRegime === 'old' ? 'Recommended ★' : 'With 80C/80D'}
                      </p>
                    </div>
                  </div>
                </div>

                <div className="mt-4 pt-3.5 border-t border-black/10 space-y-2 text-xs">
                  <div className="flex justify-between">
                    <span className="text-[#524C48]">Section 44ADA Advance Tax Due</span>
                    <span className="font-mono-num font-semibold text-[#141316]">15 Mar (100% single)</span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-[#524C48]">
                      {gigTaxSummary.netPayableOrRefund >= 0 ? 'Net Balance Payable' : 'Estimated Tax Refund'}
                    </span>
                    <span
                      className={`font-mono-num font-bold ${
                        gigTaxSummary.netPayableOrRefund > 0 ? 'text-amber-800' : 'text-emerald-800'
                      }`}
                    >
                      {formatINR(Math.abs(gigTaxSummary.netPayableOrRefund))}
                    </span>
                  </div>
                </div>
              </>
            ) : (
              <TaxCalculationStatusNotice
                compact
                status={effectiveCalcStatus}
                selectedTaxYear={selectedTaxYear}
                persona="gig"
                error={effectiveCalcError}
                title="Presumptive Tax Snapshot Unavailable"
                onGrantConsent={handleGrantCalcConsent}
                onSelectYear={(fy) => void setFinancialYear(fy)}
                onRetry={refreshCalculations}
              />
            )}
          </div>
        </section>
      </div>
    );
  }

  // =========================================================================
  // VIEW C: CORPORATE FINANCE PORTAL DASHBOARD (02)
  // =========================================================================
  if (state.persona === 'corporate') {
    const revGrowthPct =
      corporateTaxSummary && state.corporate.previousYearRevenue > 0
        ? ((corporateTaxSummary.annualRevenue - state.corporate.previousYearRevenue) /
            state.corporate.previousYearRevenue) *
          100
        : 0;

    const corpCards = [
      corporateTaxSummary
        ? {
            id: 'corp-monthly-rev',
            title: 'Monthly Avg Revenue',
            amount: formatINRCompact(corporateTaxSummary.monthlyAvgRevenue),
            change: formatPercent(revGrowthPct),
            positive: revGrowthPct >= 0,
            comparison: 'vs previous FY monthly run-rate',
            tag: 'Corporate · Top-line',
            color: '#141316',
            spark: corpQuarterlyChartData.map((q) => ({ v: q.revenue })),
            route: '/salary',
          }
        : {
            id: 'corp-monthly-rev',
            title: 'Monthly Avg Revenue',
            amount: effectiveCalcStatus === 'loading' ? 'Computing…' : 'Unavailable',
            change: unavailableStatusLabel,
            positive: false,
            comparison: effectiveCalcError || 'Corporate financial summary unavailable',
            tag: selectedTaxYear,
            color: '#141316',
            spark: [] as SparklinePoint[],
            route: '/salary',
          },
      corporateTaxSummary
        ? {
            id: 'corp-turnover',
            title: 'Annual Turnover',
            amount: formatINRCompact(corporateTaxSummary.annualRevenue),
            change:
              state.corporate.previousYearRevenue > 0
                ? `Prev ${formatINRCompact(state.corporate.previousYearRevenue)}`
                : 'Current FY',
            positive: true,
            comparison: `${state.selectedFY} · Domestic Entity`,
            tag: state.corporate.gstin || 'GSTIN Pending',
            color: '#B46927',
            spark: corpQuarterlyChartData.map((q) => ({ v: q.revenue })),
            route: '/salary',
          }
        : {
            id: 'corp-turnover',
            title: 'Annual Turnover',
            amount: effectiveCalcStatus === 'loading' ? 'Computing…' : 'Unavailable',
            change: unavailableStatusLabel,
            positive: false,
            comparison: 'Requires persisted corporate tax summary',
            tag: state.corporate.gstin || selectedTaxYear,
            color: '#B46927',
            spark: [] as SparklinePoint[],
            route: '/salary',
          },
      corporateTaxSummary
        ? {
            id: 'corp-ebitda',
            title: 'Operating EBITDA',
            amount: formatINRCompact(corporateTaxSummary.ebitda),
            change: `${corporateTaxSummary.ebitdaMarginPct.toFixed(1)}% Margin`,
            positive: corporateTaxSummary.ebitdaMarginPct >= 15,
            comparison: `Taxable PBT: ${formatINRCompact(corporateTaxSummary.taxableCorporateProfit)}`,
            tag: 'Revenue − OpEx − Payroll',
            color: '#059669',
            spark: corpQuarterlyChartData.map((q) => ({ v: q.ebitda })),
            route: '/salary',
          }
        : {
            id: 'corp-ebitda',
            title: 'Operating EBITDA',
            amount: effectiveCalcStatus === 'loading' ? 'Computing…' : 'Unavailable',
            change: unavailableStatusLabel,
            positive: false,
            comparison: 'Corporate computation unavailable',
            tag: selectedTaxYear,
            color: '#059669',
            spark: [] as SparklinePoint[],
            route: '/salary',
          },
      {
        id: 'corp-treasury',
        title: 'Corporate Treasury & Net Worth',
        amount: formatINRCompact(netWorthSummary.netWorth),
        change: formatPercent(portfolioSummary.returnPercent),
        positive: portfolioSummary.returnPercent >= 0,
        comparison: `Liquid Treasury ${formatINRCompact(portfolioSummary.currentValue)}`,
        tag: `${state.investments.length} Treasury Instruments`,
        color: '#57534E',
        spark: [] as SparklinePoint[],
        route: '/investments',
      },
      corporateTaxSummary
        ? {
            id: 'corp-payroll',
            title: 'Monthly Payroll & TDS 192',
            amount: formatINRCompact(corporateTaxSummary.monthlyTotalPayroll),
            change: `${corporateTaxSummary.totalHeadcount} Employees`,
            positive: true,
            comparison: `Monthly TDS 192: ${formatINR(corporateTaxSummary.monthlyTds192)}`,
            tag: `${state.corporate.departments.length} Departments`,
            color: '#141316',
            spark: corpQuarterlyChartData.map((q) => ({ v: q.payroll })),
            route: '/salary',
          }
        : {
            id: 'corp-payroll',
            title: 'Monthly Payroll & TDS 192',
            amount: effectiveCalcStatus === 'loading' ? 'Computing…' : 'Unavailable',
            change: unavailableStatusLabel,
            positive: false,
            comparison: 'Payroll TDS summary unavailable',
            tag: `${state.corporate.departments.length} Departments`,
            color: '#141316',
            spark: [] as SparklinePoint[],
            route: '/salary',
          },
      corporateTaxSummary
        ? {
            id: 'corp-tax',
            title: `Corporate Tax (${state.corporate.taxSection === '115BAA' ? 'Sec 115BAA' : 'Standard'})`,
            amount: formatINRCompact(corporateTaxSummary.activeCorporateTax),
            change:
              corporateTaxSummary.recommendedSection === '115BAA'
                ? `Saves ${formatINRCompact(corporateTaxSummary.regimeSavings)}`
                : 'Review 115BAA',
            positive: true,
            comparison: `Eff. ${corporateTaxSummary.sec115BAA.effectiveRate.toFixed(2)}% · Net GST ${formatINRCompact(
              corporateTaxSummary.gstSummary.netGstPayable
            )}`,
            tag: 'ITR-6 Deterministic Engine',
            color: '#D97706',
            spark: [] as SparklinePoint[],
            route: '/tax',
          }
        : {
            id: 'corp-tax',
            title: `Corporate Tax (${state.corporate.taxSection === '115BAA' ? 'Sec 115BAA' : 'Standard'})`,
            amount: effectiveCalcStatus === 'loading' ? 'Computing…' : 'Unavailable',
            change: unavailableStatusLabel,
            positive: false,
            comparison: effectiveCalcError || 'Corporate tax calculation unavailable',
            tag: selectedTaxYear,
            color: '#D97706',
            spark: [] as SparklinePoint[],
            route: '/tax',
          },
    ];

    const totalCorpOutflow = corpOutflowDonut.reduce((s, x) => s + x.value, 0);

    return (
      <div className="space-y-7">
        {/* High-Contrast Twilight Spatial Hero Header */}
        <section className="flex flex-col md:flex-row md:items-end justify-between gap-4 pt-1">
          <div className="flex items-start gap-4">
            <span className="font-condensed text-5xl sm:text-6xl font-bold leading-none text-white/95 tracking-tight select-none">
              02
            </span>
            <div>
              <p className="text-xs font-medium text-white/75 flex items-center gap-2 flex-wrap">
                <span>Corporate Finance Portal</span>
                <span aria-hidden="true">·</span>
                <span className="font-mono-num">{state.selectedFY}</span>
                <span aria-hidden="true">·</span>
                <span className="font-mono-num">GSTIN {state.corporate.gstin}</span>
                <span aria-hidden="true">·</span>
                <span className={corporateTaxSummary ? 'text-[#F4D3A1] font-semibold' : 'text-amber-200 font-semibold'}>
                  {corporateTaxSummary
                    ? `Sec 115BAA saves ${formatINRCompact(corporateTaxSummary.regimeSavings)}`
                    : `Tax computation unavailable (${selectedTaxYear})`}
                </span>
              </p>
              <h1 className="mt-1 text-2xl sm:text-3xl font-bold tracking-tight text-white font-display text-balance">
                {state.corporate.companyName}
              </h1>
              <p className="mt-1 text-sm text-white/80">
                Executive P&amp;L, department payroll TDS u/s 192, GSTR-3B ITC reconciliation &amp; Section 115BAA tax command.
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2.5 flex-wrap">
            <Link
              to="/salary"
              className="inline-flex items-center gap-2 rounded-full glass-pill-light px-4 py-2 text-xs font-semibold transition-transform hover:scale-[1.01] whitespace-nowrap"
            >
              <Building2 className="w-3.5 h-3.5 text-[#141316]" />
              Payroll &amp; P&amp;L
            </Link>
            <button
              type="button"
              onClick={() =>
                openAiDrawer(
                  `Provide an executive CFO brief for ${state.corporate.companyName} covering Section 115BAA vs Standard corporate tax, GST Input Tax Credit position, and monthly TDS 192 compliance.`
                )
              }
              className="inline-flex items-center gap-2 rounded-full glass-pill-active px-4 py-2 text-xs font-semibold text-white hover:opacity-95 transition-opacity cursor-pointer whitespace-nowrap"
            >
              <Bot className="w-3.5 h-3.5" />
              Ask AI Corporate Advisor
            </button>
          </div>
        </section>

        {effectiveCalcStatus !== 'ready' && (
          <TaxCalculationStatusNotice
            status={effectiveCalcStatus}
            selectedTaxYear={selectedTaxYear}
            persona="corporate"
            error={effectiveCalcError}
            title="Corporate Tax & GST Calculations Unavailable"
            canEditOrgConsent={canEditCorporateTaxInputs}
            onGrantConsent={handleGrantCalcConsent}
            onSelectYear={(fy) => void setFinancialYear(fy)}
            onRetry={refreshCalculations}
          />
        )}

        {/* 6 Corporate KPI Cards */}
        <section aria-label="Corporate Financial Overview">
          <StaggerGrid className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3.5 sm:gap-5">
            {corpCards.map((card, index) => (
              <StaggerItem key={card.id} hoverLift>
                <Link
                  to={card.route}
                  className={`group rounded-3xl p-4 sm:p-6 flex flex-col justify-between h-full ${
                    index === 0 ? 'glass-card-lavender' : 'glass-card'
                  }`}
                >
                  <div className="flex items-start justify-between gap-2">
                    <div>
                      <p className="text-xs font-semibold text-[#524C48]">{card.title}</p>
                      <p className="mt-0.5 text-[11px] text-[#7A716A] font-mono-num">{card.tag}</p>
                    </div>
                    <span className="text-[#141316]/50 group-hover:text-[#141316] group-hover:translate-x-0.5 transition-all">
                      <ChevronRight className="w-4 h-4" />
                    </span>
                  </div>

                  <div className="mt-3.5 sm:mt-4 flex items-end justify-between gap-3">
                    <div className="min-w-0">
                      <p className="text-xl sm:text-[26px] font-bold text-[#141316] font-mono-num tracking-tight truncate">
                        {card.amount}
                      </p>
                      <div className="mt-1.5 flex items-center gap-1.5 text-xs flex-wrap">
                        <span
                          className={`inline-flex items-center gap-0.5 font-semibold font-mono-num ${
                            card.positive ? 'text-emerald-800' : 'text-amber-800'
                          }`}
                        >
                          <ArrowUpRight className="w-3.5 h-3.5" />
                          {card.change}
                        </span>
                        <span className="text-[#6B625B] text-[11px] truncate">{card.comparison}</span>
                      </div>
                    </div>
                    <MiniSparkline data={card.spark} color={card.color} id={`spark-${card.id}`} />
                  </div>
                </Link>
              </StaggerItem>
            ))}
          </StaggerGrid>
        </section>

        {/* Main Analytics Row: Quarterly P&L + Outflow Allocation */}
        <section className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-stretch">
          <div className="lg:col-span-8 glass-card rounded-3xl p-5 sm:p-6 flex flex-col">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 mb-5">
              <div>
                <h2 className="text-base sm:text-lg font-bold text-[#141316] font-display">
                  Quarterly Revenue, Payroll &amp; EBITDA ({state.selectedFY})
                </h2>
                <p className="text-xs text-[#524C48] mt-0.5">
                  Consolidated corporate operating cadence across Q1–Q4
                </p>
              </div>
              <Link to="/tax" className="text-xs font-semibold text-[#141316] hover:underline whitespace-nowrap">
                GST &amp; 115BAA View →
              </Link>
            </div>

            <div className="h-72 w-full">
              {corpQuarterlyChartData.length === 0 ? (
                <div className="h-full rounded-2xl border border-dashed border-black/15 flex flex-col items-center justify-center text-center px-4">
                  <p className="text-sm font-semibold text-[#141316]">
                    No quarterly corporate ledger entries recorded for {state.selectedFY}
                  </p>
                  <p className="text-xs text-[#6B625B] mt-1 max-w-sm">
                    Record corporate revenue and payroll/operating transactions or switch financial years to plot Q1–Q4 cadence.
                  </p>
                </div>
              ) : (
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={corpQuarterlyChartData} barGap={6} margin={{ top: 8, right: 8, left: 0, bottom: 0 }}>
                    <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#E4DDD5" />
                    <XAxis dataKey="quarter" axisLine={false} tickLine={false} tick={{ fill: '#524C48', fontSize: 12 }} />
                    <YAxis
                      axisLine={false}
                      tickLine={false}
                      tick={{ fill: '#524C48', fontSize: 11 }}
                      tickFormatter={(v) => `₹${(v / 1_00_00_000).toFixed(1)}Cr`}
                    />
                    <Tooltip
                      cursor={{ fill: 'rgba(20, 19, 22, 0.05)' }}
                      contentStyle={CHART_TOOLTIP_STYLE}
                      formatter={(value, name) => [formatINR(Number(value ?? 0)), String(name ?? '')]}
                    />
                    <Bar dataKey="revenue" name="Gross Revenue" fill="#141316" radius={[6, 6, 0, 0]} maxBarSize={28} />
                    <Bar dataKey="payroll" name="Payroll Cost" fill="#B46927" radius={[6, 6, 0, 0]} maxBarSize={28} />
                    <Bar dataKey="ebitda" name="EBITDA" fill="#059669" radius={[6, 6, 0, 0]} maxBarSize={28} />
                  </BarChart>
                </ResponsiveContainer>
              )}
            </div>

            {corporateTaxSummary ? (
              <div className="mt-4 pt-4 border-t border-black/10 grid grid-cols-2 sm:grid-cols-4 gap-3 text-xs">
                <div>
                  <p className="text-[#6B625B]">Annual Payroll</p>
                  <p className="font-bold text-[#141316] font-mono-num mt-0.5">
                    {formatINRCompact(corporateTaxSummary.totalAnnualPayroll)}
                  </p>
                </div>
                <div>
                  <p className="text-[#6B625B]">Operating Expenses</p>
                  <p className="font-bold text-[#141316] font-mono-num mt-0.5">
                    {formatINRCompact(corporateTaxSummary.totalOperatingExpenses)}
                  </p>
                </div>
                <div>
                  <p className="text-[#6B625B]">IT Act Depreciation</p>
                  <p className="font-bold text-[#B46927] font-mono-num mt-0.5">
                    {formatINRCompact(state.corporate.annualDepreciationITAct)}
                  </p>
                </div>
                <div>
                  <p className="text-[#6B625B]">Taxable PBT</p>
                  <p className="font-bold text-emerald-800 font-mono-num mt-0.5">
                    {formatINRCompact(corporateTaxSummary.taxableCorporateProfit)}
                  </p>
                </div>
              </div>
            ) : (
              <div className="mt-4 pt-4 border-t border-black/10">
                <p className="text-xs font-medium text-amber-800">
                  Corporate tax &amp; payroll summary is unavailable for unsupported {selectedTaxYear}.
                </p>
              </div>
            )}
          </div>

          <div className="lg:col-span-4 glass-card rounded-3xl p-5 sm:p-6 flex flex-col justify-between">
            <div>
              <h2 className="text-base sm:text-lg font-bold text-[#141316] font-display">
                Capital &amp; Expense Split
              </h2>
              <p className="text-xs text-[#524C48] mt-0.5">Annual revenue utilization across outflows</p>
            </div>

            <div className="h-52 w-full my-2 relative">
              {totalCorpOutflow === 0 ? (
                <div className="h-full rounded-2xl border border-dashed border-black/15 flex items-center justify-center text-center px-3">
                  <p className="text-xs text-[#6B625B]">
                    {corporateTaxSummary
                      ? 'Enter corporate P&L and payroll figures to see expense split.'
                      : `Corporate expense and tax split is unavailable for unsupported ${selectedTaxYear}.`}
                  </p>
                </div>
              ) : (
                <>
                  <ResponsiveContainer width="100%" height="100%">
                    <PieChart>
                      <Pie
                        data={corpOutflowDonut}
                        dataKey="value"
                        nameKey="name"
                        cx="50%"
                        cy="50%"
                        innerRadius={56}
                        outerRadius={82}
                        paddingAngle={3}
                        stroke="none"
                      >
                        {corpOutflowDonut.map((entry, idx) => (
                          <Cell key={entry.name} fill={ALLOCATION_COLORS[idx % ALLOCATION_COLORS.length]} />
                        ))}
                      </Pie>
                      <Tooltip contentStyle={CHART_TOOLTIP_STYLE} formatter={(val) => formatINR(Number(val ?? 0))} />
                    </PieChart>
                  </ResponsiveContainer>
                  <div className="absolute inset-0 flex flex-col items-center justify-center pointer-events-none">
                    <span className="text-[11px] text-[#6B625B]">Total Outlay</span>
                    <span className="text-sm font-bold text-[#141316] font-mono-num">
                      {formatINRCompact(totalCorpOutflow)}
                    </span>
                  </div>
                </>
              )}
            </div>

            <div className="space-y-2 text-xs">
              {corpOutflowDonut.map((item, idx) => {
                const pct = totalCorpOutflow > 0 ? (item.value / totalCorpOutflow) * 100 : 0;
                return (
                  <div key={item.name} className="flex items-center justify-between gap-2">
                    <div className="flex items-center gap-2 min-w-0">
                      <span
                        className="w-2.5 h-2.5 rounded-full shrink-0"
                        style={{ backgroundColor: ALLOCATION_COLORS[idx % ALLOCATION_COLORS.length] }}
                      />
                      <span className="text-[#3E3936] truncate">{item.name}</span>
                    </div>
                    <div className="flex items-center gap-2 shrink-0 font-mono-num">
                      <span className="font-semibold text-[#141316]">{formatINRCompact(item.value)}</span>
                      <span className="text-[#7A716A] w-9 text-right">{pct.toFixed(0)}%</span>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        </section>

        {/* Bottom Row: Department Payroll Table + Sec 115BAA & GST ITC Snapshot */}
        <section className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-stretch">
          <div className="lg:col-span-7 glass-card rounded-3xl p-5 sm:p-6">
            <div className="flex items-center justify-between gap-3 mb-4">
              <div>
                <h2 className="text-base sm:text-lg font-bold text-[#141316] font-display">
                  Department Payroll &amp; TDS u/s 192
                </h2>
                <p className="text-xs text-[#524C48] mt-0.5">
                  {state.corporate.departments.reduce((sum, d) => sum + d.headcount, 0)} total employees · TAN {state.corporate.tan}
                </p>
              </div>
              <Link to="/salary" className="text-xs font-semibold text-[#141316] hover:underline whitespace-nowrap">
                Manage Payroll →
              </Link>
            </div>

            <div className="divide-y divide-black/8">
              {state.corporate.departments.map((dept) => (
                <div key={dept.id} className="py-3 flex items-center justify-between gap-4 text-xs sm:text-sm">
                  <div className="min-w-0">
                    <p className="font-semibold text-[#141316] truncate">{dept.department}</p>
                    <p className="text-[11px] text-[#6B625B]">
                      {dept.headcount} employees · Employer PF {formatINR(dept.monthlyEmployerPf)}/mo
                    </p>
                  </div>
                  <div className="text-right shrink-0 font-mono-num">
                    <p className="font-bold text-[#141316]">{formatINR(dept.monthlyGrossPayroll)}/mo</p>
                    <p className="text-[11px] text-[#B46927]">TDS 192: {formatINR(dept.monthlyTds192)}</p>
                  </div>
                </div>
              ))}
            </div>
          </div>

          <div className="lg:col-span-5 flex flex-col gap-5">
            <div className="glass-card-lavender rounded-3xl p-5 sm:p-6 flex-1 flex flex-col justify-between">
              {corporateTaxSummary ? (
                <>
                  <div>
                    <div className="flex items-center justify-between gap-2">
                      <h2 className="text-base font-bold text-[#141316] font-display">
                        Section 115BAA vs Standard Tax
                      </h2>
                      <Link to="/tax" className="text-xs font-semibold text-[#141316] hover:underline">
                        Open ITR-6
                      </Link>
                    </div>
                    <p className="text-xs text-[#524C48] mt-1">
                      22% base + 10% surcharge + 4% cess (25.168% effective)
                    </p>
                    <div className="mt-4 grid grid-cols-2 gap-3">
                      <div className="rounded-2xl glass-subcard p-3.5">
                        <p className="text-[11px] font-medium text-[#524C48]">Section 115BAA</p>
                        <p className="mt-1 text-base sm:text-lg font-bold text-[#141316] font-mono-num">
                          {formatINRCompact(corporateTaxSummary.sec115BAA.totalTax)}
                        </p>
                        <p className="text-[11px] text-emerald-800 font-semibold mt-0.5">
                          {corporateTaxSummary.sec115BAA.effectiveRate.toFixed(2)}% eff.
                        </p>
                      </div>
                      <div className="rounded-2xl glass-subcard p-3.5">
                        <p className="text-[11px] font-medium text-[#524C48]">
                          {corporateTaxSummary.standardRegime.label}
                        </p>
                        <p className="mt-1 text-base sm:text-lg font-bold text-[#141316] font-mono-num">
                          {formatINRCompact(corporateTaxSummary.standardRegime.totalTax)}
                        </p>
                        <p className="text-[11px] text-[#6B625B] mt-0.5">
                          {corporateTaxSummary.standardRegime.effectiveRate.toFixed(2)}% eff.
                        </p>
                      </div>
                    </div>
                  </div>

                  <div className="mt-4 pt-3.5 border-t border-black/10 flex items-center justify-between text-xs">
                    <span className="text-[#3E3936]">
                      <strong>Section 115BAA</strong> saves{' '}
                      <span className="font-mono-num font-bold text-emerald-800">
                        {formatINR(corporateTaxSummary.regimeSavings)}
                      </span>
                    </span>
                    <Link to="/tax" className="font-semibold text-[#141316] hover:underline">
                      Full table →
                    </Link>
                  </div>
                </>
              ) : (
                <TaxCalculationStatusNotice
                  compact
                  status={effectiveCalcStatus}
                  selectedTaxYear={selectedTaxYear}
                  persona="corporate"
                  error={effectiveCalcError}
                  title="Section 115BAA Comparison Unavailable"
                  canEditOrgConsent={canEditCorporateTaxInputs}
                  onGrantConsent={handleGrantCalcConsent}
                  onSelectYear={(fy) => void setFinancialYear(fy)}
                  onRetry={refreshCalculations}
                />
              )}
            </div>

            <div className="glass-card rounded-3xl p-5 sm:p-6">
              <div className="flex items-center justify-between gap-2 mb-3">
                <h3 className="text-sm font-bold text-[#141316] font-display flex items-center gap-2">
                  <ReceiptIndianRupee className="w-4 h-4 text-[#B46927]" />
                  GST Output vs ITC Reconciliation
                </h3>
                <Link to="/tax" className="text-xs font-semibold text-[#141316] hover:underline">
                  GSTR-3B
                </Link>
              </div>
              {corporateTaxSummary ? (
                <div className="space-y-2 text-xs">
                  <div className="flex justify-between">
                    <span className="text-[#524C48]">Total Output GST (GSTR-1)</span>
                    <span className="font-mono-num font-semibold text-[#141316]">
                      {formatINR(corporateTaxSummary.gstSummary.totalOutputGst)}
                    </span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-[#524C48]">Input Tax Credit (GSTR-2B ITC)</span>
                    <span className="font-mono-num font-semibold text-emerald-800">
                      − {formatINR(corporateTaxSummary.gstSummary.totalInputCredit)}
                    </span>
                  </div>
                  <div className="flex justify-between pt-2 border-t border-black/10">
                    <span className="font-bold text-[#141316]">Net GST Cash Payable</span>
                    <span className="font-mono-num font-bold text-[#B46927]">
                      {formatINR(corporateTaxSummary.gstSummary.netGstPayable)}
                    </span>
                  </div>
                </div>
              ) : (
                <p className="text-xs font-medium text-amber-800">
                  GST reconciliation totals are unavailable for unsupported {selectedTaxYear}.
                </p>
              )}
            </div>
          </div>
        </section>
      </div>
    );
  }

  // =========================================================================
  // VIEW A: PERSONAL · SALARIED INDIVIDUAL DASHBOARD (01A)
  // =========================================================================
  return (
    <div className="space-y-7">
      {/* High-Contrast Twilight Spatial Hero Header */}
      <section className="flex flex-col md:flex-row md:items-end justify-between gap-4 pt-1">
        <div className="flex items-start gap-4">
          <span className="font-condensed text-5xl sm:text-6xl font-bold leading-none text-white/95 tracking-tight select-none">
            01A
          </span>
          <div>
            <p className="text-xs font-medium text-white/75 flex items-center gap-2 flex-wrap">
              <span>{state.isDemoData ? 'Personal · Salaried Individual' : 'Personal Workspace'}</span>
              <span aria-hidden="true">·</span>
              <span className="font-mono-num">{state.selectedFY}</span>
              <span aria-hidden="true">·</span>
              <span>
                {taxComparison ? (
                  <>
                    Recommended:{' '}
                    <strong className="text-[#F4D3A1]">
                      {taxComparison.recommendedRegime === 'new' ? 'New Tax Regime' : 'Old Tax Regime'}
                    </strong>{' '}
                    (saves {formatINR(taxComparison.savingsAmount)})
                  </>
                ) : (
                  <span className="text-amber-200 font-semibold">
                    Tax calculation unavailable ({selectedTaxYear})
                  </span>
                )}
              </span>
            </p>
            <h1 className="mt-1 text-2xl sm:text-3xl font-bold tracking-tight text-white font-display text-balance">
              Welcome back, {state.profile.fullName}
            </h1>
            <p className="mt-1 text-sm text-white/80">
              Your complete personal financial picture.
            </p>
          </div>
        </div>

        <div className="flex items-center gap-2.5 flex-wrap">
          <button
            type="button"
            onClick={openSalaryEditor}
            className="inline-flex items-center gap-2 rounded-full glass-pill-light px-4 py-2 text-xs font-semibold transition-transform hover:scale-[1.01] cursor-pointer whitespace-nowrap"
          >
            <Edit3 className="w-3.5 h-3.5 text-[#141316]" />
            Update Salary
          </button>
          <button
            type="button"
            onClick={() =>
              openAiDrawer(
                `Give me a concise executive summary of my ${state.selectedFY} financial health, tax liability, and best next step.`
              )
            }
            className="inline-flex items-center gap-2 rounded-full glass-pill-active px-4 py-2 text-xs font-semibold text-white hover:opacity-95 transition-opacity cursor-pointer whitespace-nowrap"
          >
            <Bot className="w-3.5 h-3.5" />
            Ask AI Tax Assistant
          </button>
        </div>
      </section>

      {effectiveCalcStatus !== 'ready' && (
        <TaxCalculationStatusNotice
          status={effectiveCalcStatus}
          selectedTaxYear={selectedTaxYear}
          persona="individual"
          error={effectiveCalcError}
          title="Personal Income Tax Calculations Unavailable"
          onGrantConsent={handleGrantCalcConsent}
          onSelectYear={(fy) => void setFinancialYear(fy)}
          onRetry={refreshCalculations}
        />
      )}

      {/* Six Financial Overview Cards */}
      <section aria-label="Financial Overview">
        <StaggerGrid className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3.5 sm:gap-5">
          {individualOverviewCards.map((card, index) => (
            <StaggerItem key={card.id} hoverLift>
              <Link
                to={card.route}
                className={`group rounded-3xl p-4 sm:p-6 flex flex-col justify-between h-full ${
                  index === 0 ? 'glass-card-lavender' : 'glass-card'
                }`}
              >
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <p className="text-xs font-semibold text-[#524C48]">{card.title}</p>
                    <p className="mt-0.5 text-[11px] text-[#7A716A]">{card.tag}</p>
                  </div>
                  <span className="text-[#141316]/50 group-hover:text-[#141316] group-hover:translate-x-0.5 transition-all">
                    <ChevronRight className="w-4 h-4" />
                  </span>
                </div>

                <div className="mt-3.5 sm:mt-4 flex items-end justify-between gap-3">
                  <div className="min-w-0">
                    <p className="text-xl sm:text-[26px] font-bold text-[#141316] font-mono-num tracking-tight truncate">
                      {card.amount}
                    </p>
                    <div className="mt-1.5 flex items-center gap-1.5 text-xs flex-wrap">
                      <span
                        className={`inline-flex items-center gap-0.5 font-semibold font-mono-num ${
                          card.positive ? 'text-emerald-800' : 'text-amber-800'
                        }`}
                      >
                        {card.positive ? (
                          <ArrowUpRight className="w-3.5 h-3.5" />
                        ) : (
                          <ArrowDownRight className="w-3.5 h-3.5" />
                        )}
                        {card.change}
                      </span>
                      <span className="text-[#6B625B] text-[11px] truncate">{card.comparison}</span>
                    </div>
                  </div>
                  <MiniSparkline data={card.spark} color={card.color} id={`spark-${card.id}`} />
                </div>
              </Link>
            </StaggerItem>
          ))}
        </StaggerGrid>
      </section>

      {/* Main Analytics Row: Income & Expense Analysis + Financial Allocation */}
      <section className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-stretch">
        <div className="lg:col-span-8 glass-card rounded-3xl p-4 sm:p-6 flex flex-col">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 mb-5">
            <div>
              <h2 className="text-base sm:text-lg font-bold text-[#141316] font-display">
                Income &amp; Expense Analysis
              </h2>
              <p className="text-xs text-[#524C48] mt-0.5">
                Monthly salary credits, bonuses, other income, expenses, savings &amp; investments ({state.selectedFY})
              </p>
            </div>
            <div className="flex items-center gap-1 p-1 rounded-full glass-subcard w-fit">
              {(
                [
                  { id: 'cashflow' as const, label: 'Income vs Expense' },
                  { id: 'savings' as const, label: 'Savings & SIPs' },
                ] as const
              ).map((tab) => {
                const active = chartMode === tab.id;
                return (
                  <button
                    key={tab.id}
                    type="button"
                    onClick={() => setChartMode(tab.id)}
                    className={`relative px-3.5 py-1.5 min-h-[34px] rounded-full text-xs font-semibold transition-colors cursor-pointer whitespace-nowrap ${
                      active ? 'text-white' : 'text-[#524C48] hover:text-[#141316]'
                    }`}
                  >
                    {active && (
                      <motion.span
                        layoutId="dashChartModePill"
                        transition={SPRING_SNAPPY}
                        className="absolute inset-0 rounded-full glass-pill-active"
                      />
                    )}
                    <span className="relative z-10">{tab.label}</span>
                  </button>
                );
              })}
            </div>
          </div>

          <div className="h-72 w-full">
            {monthlyCashflowData.length === 0 ? (
              <div className="h-full rounded-2xl border border-dashed border-black/15 flex flex-col items-center justify-center text-center px-4">
                <p className="text-sm font-semibold text-[#141316]">
                  No transaction history recorded for {state.selectedFY}
                </p>
                <p className="text-xs text-[#6B625B] mt-1 max-w-sm">
                  Add transactions or switch to a financial year with entries to view monthly income, expenses, and SIPs.
                </p>
              </div>
            ) : (
              <ResponsiveContainer width="100%" height="100%">
                {chartMode === 'cashflow' ? (
                  <BarChart data={monthlyCashflowData} barGap={4} margin={{ top: 8, right: 8, left: -8, bottom: 0 }}>
                    <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#E4DDD5" />
                    <XAxis dataKey="month" axisLine={false} tickLine={false} tick={{ fill: '#524C48', fontSize: 12 }} />
                    <YAxis
                      axisLine={false}
                      tickLine={false}
                      tick={{ fill: '#524C48', fontSize: 11 }}
                      tickFormatter={(v) => `₹${Math.round(v / 1000)}k`}
                    />
                    <Tooltip
                      cursor={{ fill: 'rgba(20, 19, 22, 0.05)' }}
                      contentStyle={CHART_TOOLTIP_STYLE}
                      formatter={(value, name) => [formatINR(Number(value ?? 0)), String(name ?? '')]}
                    />
                    <Bar dataKey="salary" name="Salary Credit" stackId="inc" fill="#141316" radius={[0, 0, 4, 4]} maxBarSize={22} />
                    <Bar dataKey="bonus" name="Bonus & Incentives" stackId="inc" fill="#78716C" maxBarSize={22} />
                    <Bar dataKey="otherIncome" name="Other Income" stackId="inc" fill="#D6CFC7" radius={[6, 6, 0, 0]} maxBarSize={22} />
                    <Bar dataKey="expenses" name="Monthly Expenses" fill="#B46927" radius={[6, 6, 4, 4]} maxBarSize={22} />
                  </BarChart>
                ) : (
                  <AreaChart data={monthlyCashflowData} margin={{ top: 8, right: 8, left: -8, bottom: 0 }}>
                    <defs>
                      <linearGradient id="gradInv" x1="0" y1="0" x2="0" y2="1">
                        <stop offset="0%" stopColor="#141316" stopOpacity={0.28} />
                        <stop offset="100%" stopColor="#141316" stopOpacity={0.02} />
                      </linearGradient>
                      <linearGradient id="gradSav" x1="0" y1="0" x2="0" y2="1">
                        <stop offset="0%" stopColor="#059669" stopOpacity={0.3} />
                        <stop offset="100%" stopColor="#059669" stopOpacity={0.02} />
                      </linearGradient>
                    </defs>
                    <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#E4DDD5" />
                    <XAxis dataKey="month" axisLine={false} tickLine={false} tick={{ fill: '#524C48', fontSize: 12 }} />
                    <YAxis
                      axisLine={false}
                      tickLine={false}
                      tick={{ fill: '#524C48', fontSize: 11 }}
                      tickFormatter={(v) => `₹${Math.round(v / 1000)}k`}
                    />
                    <Tooltip
                      contentStyle={CHART_TOOLTIP_STYLE}
                      formatter={(value, name) => [formatINR(Number(value ?? 0)), String(name ?? '')]}
                    />
                    <Area
                      type="monotone"
                      dataKey="savings"
                      name="Monthly Savings"
                      stroke="#059669"
                      strokeWidth={2.5}
                      fill="url(#gradSav)"
                    />
                    <Area
                      type="monotone"
                      dataKey="investments"
                      name="Investment Contributions"
                      stroke="#141316"
                      strokeWidth={2.5}
                      fill="url(#gradInv)"
                    />
                  </AreaChart>
                )}
              </ResponsiveContainer>
            )}
          </div>

          <div className="mt-4 pt-4 border-t border-black/10 grid grid-cols-2 sm:grid-cols-4 gap-3 text-xs">
            <div>
              <p className="text-[#6B625B]">Annual Gross Income</p>
              <p className="font-bold text-[#141316] font-mono-num mt-0.5">
                {salarySummary ? formatINR(salarySummary.grossAnnualIncome) : 'Unavailable'}
              </p>
            </div>
            <div>
              <p className="text-[#6B625B]">Bonuses &amp; Other</p>
              <p className="font-bold text-[#B46927] font-mono-num mt-0.5">
                {formatINR(state.salary.annualBonus + state.salary.otherAnnualIncome)}
              </p>
            </div>
            <div>
              <p className="text-[#6B625B]">Monthly SIP Flow</p>
              <p className="font-bold text-[#141316] font-mono-num mt-0.5">
                {formatINR(monthlyInvestment)}/mo
              </p>
            </div>
            <div>
              <p className="text-[#6B625B]">Est. Monthly Savings</p>
              <p className="font-bold text-emerald-800 font-mono-num mt-0.5">
                {salarySummary ? `${formatINR(monthlySavings)}/mo` : 'Unavailable'}
              </p>
            </div>
          </div>
        </div>

        {/* Financial Allocation Donut Chart */}
        <div className="lg:col-span-4 glass-card rounded-3xl p-5 sm:p-6 flex flex-col justify-between">
          <div>
            <h2 className="text-base sm:text-lg font-bold text-[#141316] font-display">
              Financial Allocation
            </h2>
            <p className="text-xs text-[#524C48] mt-0.5">
              Monthly income distribution across core outflows
            </p>
          </div>

          <div className="h-52 w-full my-2 relative">
            {totalAllocation === 0 ? (
              <div className="h-full rounded-2xl border border-dashed border-black/15 flex items-center justify-center text-center px-3">
                <p className="text-xs text-[#6B625B]">Add salary or investment details to compute monthly allocation.</p>
              </div>
            ) : (
              <>
                <ResponsiveContainer width="100%" height="100%">
                  <PieChart>
                    <Pie
                      data={allocationData}
                      dataKey="value"
                      nameKey="name"
                      cx="50%"
                      cy="50%"
                      innerRadius={56}
                      outerRadius={82}
                      paddingAngle={3}
                      stroke="none"
                    >
                      {allocationData.map((entry, idx) => (
                        <Cell key={entry.name} fill={ALLOCATION_COLORS[idx % ALLOCATION_COLORS.length]} />
                      ))}
                    </Pie>
                    <Tooltip contentStyle={CHART_TOOLTIP_STYLE} formatter={(val) => formatINR(Number(val ?? 0))} />
                  </PieChart>
                </ResponsiveContainer>
                <div className="absolute inset-0 flex flex-col items-center justify-center pointer-events-none">
                  <span className="text-[11px] text-[#6B625B]">Monthly Outlay</span>
                  <span className="text-base font-bold text-[#141316] font-mono-num">
                    {formatINRCompact(totalAllocation)}
                  </span>
                </div>
              </>
            )}
          </div>

          <div className="space-y-2 text-xs">
            {allocationData.map((item, idx) => {
              const pct = totalAllocation > 0 ? (item.value / totalAllocation) * 100 : 0;
              return (
                <div key={item.name} className="flex items-center justify-between gap-2">
                  <div className="flex items-center gap-2 min-w-0">
                    <span
                      className="w-2.5 h-2.5 rounded-full shrink-0"
                      style={{ backgroundColor: ALLOCATION_COLORS[idx % ALLOCATION_COLORS.length] }}
                    />
                    <span className="text-[#3E3936] truncate">{item.name}</span>
                  </div>
                  <div className="flex items-center gap-2 shrink-0 font-mono-num">
                    <span className="font-semibold text-[#141316]">{formatINR(item.value)}</span>
                    <span className="text-[#7A716A] w-10 text-right">{pct.toFixed(0)}%</span>
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      </section>

      {/* Bottom Row: Salary Breakdown + Tax Regime & Quick Action Highlights */}
      <section className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-stretch">
        <div className="lg:col-span-7 glass-card rounded-3xl p-5 sm:p-6">
          <div className="flex items-center justify-between gap-3 mb-4">
            <div>
              <h2 className="text-base sm:text-lg font-bold text-[#141316] font-display">
                Salary Breakdown
              </h2>
              <p className="text-xs text-[#524C48] mt-0.5">
                {state.profile.employerName} · Monthly payroll structure
              </p>
            </div>
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={openSalaryEditor}
                className="inline-flex items-center gap-1.5 rounded-full bg-black/5 hover:bg-black/10 border border-black/10 px-3 py-1.5 text-xs font-semibold text-[#141316] transition-colors cursor-pointer whitespace-nowrap"
              >
                <Edit3 className="w-3.5 h-3.5" />
                Edit Salary
              </button>
              <Link
                to="/salary"
                className="text-xs font-semibold text-[#141316] hover:underline whitespace-nowrap"
              >
                Full view
              </Link>
            </div>
          </div>

          <div className="divide-y divide-black/8">
            {salaryBreakdownRows.map((row) => (
              <div key={row.label} className="py-2.5 flex items-center justify-between gap-4 text-sm">
                <div className="min-w-0">
                  <span className="text-[#2C2826] font-medium">{row.label}</span>
                  {row.sub && <span className="ml-2 text-xs text-[#7A716A]">{row.sub}</span>}
                </div>
                <span
                  className={`font-mono-num font-semibold shrink-0 ${
                    row.type === 'deduction' ? 'text-rose-700' : 'text-[#141316]'
                  }`}
                >
                  {row.value < 0 ? `− ${formatINR(Math.abs(row.value))}` : formatINR(row.value)}
                </span>
              </div>
            ))}
          </div>

          <div className="mt-4 pt-4 border-t border-black/12 flex items-center justify-between gap-4">
            <div>
              <p className="text-xs text-[#524C48]">Estimated Monthly Net Take-Home (excl. annual bonus)</p>
              <p className="text-xs text-[#7A716A] mt-0.5">
                {salarySummary
                  ? `Gross Monthly: ${formatINR(salarySummary.grossMonthlySalary)} − Deductions: ${formatINR(salarySummary.monthlyDeductions)}`
                  : 'Waiting on backend salary + deduction calculation'}
              </p>
            </div>
            <p className="text-xl font-bold text-[#141316] font-mono-num shrink-0">
              {salarySummary ? formatINR(salarySummary.monthlyTakeHome) : 'Unavailable'}
            </p>
          </div>
        </div>

        <div className="lg:col-span-5 flex flex-col gap-5">
          <div className="glass-card-lavender rounded-3xl p-5 sm:p-6 flex-1 flex flex-col justify-between">
            {taxComparison ? (
              <>
                <div>
                  <div className="flex items-center justify-between gap-2">
                    <h2 className="text-base font-bold text-[#141316] font-display">
                      Tax Regime Snapshot ({state.selectedFY})
                    </h2>
                    <Link
                      to="/tax"
                      className="text-xs font-semibold text-[#141316] hover:underline whitespace-nowrap"
                    >
                      Open Tax &amp; ITR
                    </Link>
                  </div>
                  <p className="text-xs text-[#524C48] mt-1">
                    {calculationMetadata
                      ? `${calculationMetadata.engine} · ${calculationMetadata.ruleVersion} · ${calculationMetadata.assessmentYear}`
                      : `Deterministic Indian tax slab computation for ${selectedAssessmentYear ?? 'Unsupported AY'}`}
                    {calculationIsStale ? ' · Recalculating…' : ''}
                  </p>

                  <div className="mt-4 grid grid-cols-2 gap-3">
                    <div className="rounded-2xl glass-subcard p-3.5">
                      <p className="text-[11px] font-medium text-[#524C48]">New Tax Regime</p>
                      <p className="mt-1 text-base sm:text-lg font-bold text-[#141316] font-mono-num">
                        {formatINR(taxComparison.newRegime.totalTaxLiability)}
                      </p>
                      <p className="text-[11px] text-[#6B625B] mt-0.5">
                        Taxable: {formatINRCompact(taxComparison.newRegime.taxableIncome)}
                      </p>
                    </div>
                    <div className="rounded-2xl glass-subcard p-3.5">
                      <p className="text-[11px] font-medium text-[#524C48]">Old Tax Regime</p>
                      <p className="mt-1 text-base sm:text-lg font-bold text-[#141316] font-mono-num">
                        {formatINR(taxComparison.oldRegime.totalTaxLiability)}
                      </p>
                      <p className="text-[11px] text-[#6B625B] mt-0.5">
                        Taxable: {formatINRCompact(taxComparison.oldRegime.taxableIncome)}
                      </p>
                    </div>
                  </div>
                </div>

                <div className="mt-4 pt-3.5 border-t border-black/10 flex items-center justify-between gap-3">
                  <div className="text-xs text-[#2C2826]">
                    <strong>
                      {taxComparison.recommendedRegime === 'new' ? 'New Regime' : 'Old Regime'}
                    </strong>{' '}
                    saves{' '}
                    <span className="font-mono-num font-bold text-emerald-800">
                      {formatINR(taxComparison.savingsAmount)}
                    </span>
                  </div>
                  <button
                    type="button"
                    onClick={() =>
                      openAiDrawer('Compare my Old vs New Tax Regime and explain why one saves more')
                    }
                    className="text-xs font-semibold text-[#141316] hover:underline cursor-pointer whitespace-nowrap"
                  >
                    Explain with AI →
                  </button>
                </div>
              </>
            ) : (
              <TaxCalculationStatusNotice
                compact
                status={effectiveCalcStatus}
                selectedTaxYear={selectedTaxYear}
                persona="individual"
                error={effectiveCalcError}
                title="Tax Regime Snapshot Unavailable"
                onGrantConsent={handleGrantCalcConsent}
                onSelectYear={(fy) => void setFinancialYear(fy)}
                onRetry={refreshCalculations}
              />
            )}
          </div>

          <div className="glass-card rounded-3xl p-5 sm:p-6">
            <div className="flex items-center justify-between gap-2 mb-3">
              <h3 className="text-sm font-bold text-[#141316] font-display flex items-center gap-2">
                <TrendingUp className="w-4 h-4 text-[#B46927]" />
                Key Portfolio &amp; Protection Ratios
              </h3>
              <Link to="/insurance" className="text-xs font-semibold text-[#141316] hover:underline">
                Details
              </Link>
            </div>
            <div className="space-y-2.5 text-xs">
              <div className="flex items-center justify-between">
                <span className="text-[#524C48]">Unrealized Portfolio Gains</span>
                <span className="font-mono-num font-semibold text-emerald-800">
                  +{formatINR(portfolioSummary.unrealizedGain)} ({formatPercent(portfolioSummary.returnPercent)})
                </span>
              </div>
              <div className="flex items-center justify-between">
                <span className="text-[#524C48]">Realized Gains (Booked)</span>
                <span className="font-mono-num font-semibold text-[#141316]">
                  +{formatINR(portfolioSummary.realizedGain)}
                </span>
              </div>
              <div className="flex items-center justify-between">
                <span className="text-[#524C48]">Total Insurance Protection</span>
                <span className="font-mono-num font-semibold text-[#141316]">
                  {formatINRCompact(insuranceSummary.totalCoverage)} ({state.insurance.length} policies)
                </span>
              </div>
              <div className="flex items-center justify-between">
                <span className="text-[#524C48]">
                  {taxComparison
                    ? taxComparison.netTaxPayableOrRefund >= 0
                      ? 'Est. Remaining Tax Payable'
                      : 'Est. Tax Refund'
                    : 'Remaining Tax / Refund'}
                </span>
                {taxComparison ? (
                  <span
                    className={`font-mono-num font-semibold ${
                      taxComparison.netTaxPayableOrRefund > 0 ? 'text-amber-800' : 'text-emerald-800'
                    }`}
                  >
                    {formatINR(Math.abs(taxComparison.netTaxPayableOrRefund))}
                  </span>
                ) : (
                  <span className="font-semibold text-amber-800">Unavailable</span>
                )}
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Quick Edit Salary Modal */}
      <Modal
        open={editSalaryOpen}
        onClose={() => !isSavingSalary && setEditSalaryOpen(false)}
        title="Update Monthly & Annual Salary"
        subtitle="Changes persist to PostgreSQL and recalculate Take-Home Salary, HRA exemption, and Old vs New Tax Regime."
      >
        <form onSubmit={handleSaveSalary} className="space-y-4">
          {salaryModalError && (
            <div
              role="alert"
              className="rounded-xl bg-rose-50 border border-rose-200 px-3.5 py-2.5 text-xs text-rose-900"
            >
              {salaryModalError}
            </div>
          )}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
            {[
              { key: 'basicMonthly', label: 'Basic Salary (Monthly ₹)' },
              { key: 'hraMonthly', label: 'HRA (Monthly ₹)' },
              { key: 'specialAllowanceMonthly', label: 'Special Allowance (Monthly ₹)' },
              { key: 'ltaMonthly', label: 'LTA (Monthly ₹)' },
              { key: 'annualBonus', label: 'Annual Bonus / Incentive (₹)' },
              { key: 'otherAnnualIncome', label: 'Other Annual Income (₹)' },
              { key: 'employeePfMonthly', label: 'Employee PF (Monthly ₹)' },
              { key: 'professionalTaxMonthly', label: 'Professional Tax (Monthly ₹)' },
              { key: 'monthlyTds', label: 'Monthly TDS Deducted (₹)' },
              { key: 'monthlyRentPaid', label: 'Monthly Rent Paid for HRA (₹)' },
            ].map((field) => (
              <div key={field.key}>
                <label className="block text-xs font-semibold text-[#3E3936] mb-1">
                  {field.label}
                </label>
                <input
                  type="number"
                  min={0}
                  step={100}
                  value={salaryForm[field.key as keyof typeof salaryForm]}
                  onChange={(e) =>
                    setSalaryForm((prev) => ({
                      ...prev,
                      [field.key]: Math.max(0, Number(e.target.value) || 0),
                    }))
                  }
                  className="w-full rounded-xl border border-black/15 bg-white px-3.5 py-2 text-sm font-mono-num text-[#141316] focus:outline-none focus:ring-2 focus:ring-black/20"
                />
              </div>
            ))}
          </div>

          <div className="pt-3 border-t border-black/10 flex items-center justify-end gap-2">
            <button
              type="button"
              disabled={isSavingSalary}
              onClick={() => setEditSalaryOpen(false)}
              className="rounded-full px-4 py-2 text-xs font-semibold text-[#524C48] hover:bg-black/5 cursor-pointer disabled:opacity-50"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={isSavingSalary}
              className="rounded-full glass-pill-active px-5 py-2 text-xs font-semibold text-white hover:opacity-95 cursor-pointer disabled:opacity-60 disabled:cursor-not-allowed"
            >
              {isSavingSalary ? 'Saving…' : 'Save Salary Structure'}
            </button>
          </div>
        </form>
      </Modal>
    </div>
  );
};
