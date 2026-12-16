import React, { createContext, useContext, useEffect, useMemo, useState } from 'react';
import {
  AccountPersona,
  AssetRecord,
  CorporateData,
  CorporateDepartmentPayroll,
  FinancialYear,
  Form16Upload,
  GigExpenseRecord,
  GigIncomeStream,
  GigProfileData,
  InsurancePolicy,
  InvestmentRecord,
  LiabilityRecord,
  NotificationItem,
  SalaryStructure,
  TaxDeductionsInput,
  TaxSphereState,
  TransactionRecord,
  UserProfile,
} from '../types/finance';
import { createInitialDemoState, DEMO_ACCOUNTS } from '../data/demoData';
import { storageApi, UserSession } from '../services/api';
import {
  calculateCorporateTaxSummary,
  calculateGigTaxSummary,
  calculateSalarySummary,
  calculateTaxComparison,
  CorporateTaxSummary,
  GigTaxSummary,
  TaxComparisonResult,
} from '../utils/indianTaxEngine';
import { daysUntil, formatDateIN, formatINR } from '../utils/formatters';

interface FinanceContextValue {
  state: TaxSphereState;
  session: UserSession;
  salarySummary: ReturnType<typeof calculateSalarySummary>;
  taxComparison: TaxComparisonResult;
  gigTaxSummary: GigTaxSummary;
  corporateTaxSummary: CorporateTaxSummary;
  portfolioSummary: {
    totalInvested: number;
    currentValue: number;
    unrealizedGain: number;
    realizedGain: number;
    totalGain: number;
    returnPercent: number;
    appreciationCount: number;
    depreciationCount: number;
    monthlySipTotal: number;
  };
  insuranceSummary: {
    totalCoverage: number;
    totalAnnualPremium: number;
    upcomingRenewals: InsurancePolicy[];
  };
  netWorthSummary: {
    physicalAndBankAssets: number;
    investmentAssets: number;
    totalAssets: number;
    totalLiabilities: number;
    netWorth: number;
    totalMonthlyEmi: number;
  };
  notifications: NotificationItem[];
  unreadNotificationCount: number;
  isAiDrawerOpen: boolean;
  aiInitialPrompt: string | null;
  openAiDrawer: (prompt?: string) => void;
  closeAiDrawer: () => void;
  setFinancialYear: (fy: FinancialYear) => void;
  updateProfile: (patch: Partial<UserProfile>) => void;
  updateSalary: (patch: Partial<SalaryStructure>) => void;
  updateGigProfile: (patch: Partial<GigProfileData>) => void;
  addGigStream: (stream: Omit<GigIncomeStream, 'id'>) => void;
  deleteGigStream: (id: string) => void;
  addGigExpense: (expense: Omit<GigExpenseRecord, 'id'>) => void;
  deleteGigExpense: (id: string) => void;
  updateCorporateData: (patch: Partial<CorporateData>) => void;
  addCorporateDepartment: (dept: Omit<CorporateDepartmentPayroll, 'id'>) => void;
  deleteCorporateDepartment: (id: string) => void;
  updateTaxDeductions: (patch: Partial<TaxDeductionsInput>) => void;
  addInvestment: (record: Omit<InvestmentRecord, 'id'>) => void;
  updateInvestment: (id: string, patch: Partial<InvestmentRecord>) => void;
  deleteInvestment: (id: string) => void;
  addInsurance: (policy: Omit<InsurancePolicy, 'id'>) => void;
  updateInsurance: (id: string, patch: Partial<InsurancePolicy>) => void;
  deleteInsurance: (id: string) => void;
  addAsset: (asset: Omit<AssetRecord, 'id'>) => void;
  updateAsset: (id: string, patch: Partial<AssetRecord>) => void;
  deleteAsset: (id: string) => void;
  addLiability: (liability: Omit<LiabilityRecord, 'id'>) => void;
  updateLiability: (id: string, patch: Partial<LiabilityRecord>) => void;
  deleteLiability: (id: string) => void;
  addTransaction: (txn: Omit<TransactionRecord, 'id'>) => void;
  updateTransaction: (id: string, patch: Partial<TransactionRecord>) => void;
  deleteTransaction: (id: string) => void;
  addForm16Upload: (upload: Form16Upload) => void;
  toggleChecklistItem: (id: string) => void;
  updateCurrentItrMeta: (
    status: TaxSphereState['currentItrStatus'],
    ackNumber: string
  ) => void;
  markNotificationRead: (id: string) => void;
  markAllNotificationsRead: () => void;
  resetDemoData: () => void;
  signOutToAuth: () => void;
  signInUser: (params: {
    persona: AccountPersona;
    fullName: string;
    email: string;
    isDemoAccount: boolean;
  }) => void;
  switchPersonaDemo: (persona: AccountPersona) => void;
  buildAiFinancialContext: () => Record<string, unknown>;
}

const FinanceContext = createContext<FinanceContextValue | null>(null);

function loadOrInitPersonaState(persona: AccountPersona): TaxSphereState {
  const saved = storageApi.loadState(persona);
  if (saved && saved.persona === persona && saved.gig && saved.corporate) {
    return saved;
  }
  return createInitialDemoState(persona);
}

export const FinanceProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [session, setSession] = useState<UserSession>(() => {
    const saved = storageApi.loadSession();
    if (saved) return saved;
    // Always greet first-time visitors on the Spatial Glass Login Portal
    return {
      signedIn: false,
      persona: 'individual',
      email: DEMO_ACCOUNTS[0].email,
      fullName: DEMO_ACCOUNTS[0].userName,
      isDemoAccount: true,
    };
  });

  const [state, setState] = useState<TaxSphereState>(() =>
    loadOrInitPersonaState(session.persona)
  );

  const [isAiDrawerOpen, setIsAiDrawerOpen] = useState(false);
  const [aiInitialPrompt, setAiInitialPrompt] = useState<string | null>(null);

  useEffect(() => {
    storageApi.saveState(state.persona, state);
  }, [state]);

  useEffect(() => {
    storageApi.saveSession(session);
  }, [session]);

  const salarySummary = useMemo(() => calculateSalarySummary(state.salary), [state.salary]);

  const taxComparison = useMemo(
    () =>
      calculateTaxComparison(
        state.selectedFY,
        state.salary,
        state.taxDeductions,
        state.profile.isMetroCity,
        state.profile.preferredRegime
      ),
    [
      state.selectedFY,
      state.salary,
      state.taxDeductions,
      state.profile.isMetroCity,
      state.profile.preferredRegime,
    ]
  );

  const gigTaxSummary = useMemo(
    () =>
      calculateGigTaxSummary(
        state.selectedFY,
        state.gig,
        state.taxDeductions,
        state.profile.preferredRegime
      ),
    [state.selectedFY, state.gig, state.taxDeductions, state.profile.preferredRegime]
  );

  const corporateTaxSummary = useMemo(
    () => calculateCorporateTaxSummary(state.corporate),
    [state.corporate]
  );

  const portfolioSummary = useMemo(() => {
    let totalInvested = 0;
    let currentValue = 0;
    let realizedGain = 0;
    let appreciationCount = 0;
    let depreciationCount = 0;
    let monthlySipTotal = 0;

    for (const inv of state.investments) {
      totalInvested += inv.investedAmount;
      currentValue += inv.currentValue;
      realizedGain += inv.realizedGain;
      if (inv.currentValue >= inv.investedAmount) appreciationCount += 1;
      else depreciationCount += 1;
      monthlySipTotal += inv.monthlySip ?? 0;
    }

    const unrealizedGain = currentValue - totalInvested;
    const totalGain = unrealizedGain + realizedGain;
    const returnPercent = totalInvested > 0 ? (unrealizedGain / totalInvested) * 100 : 0;

    return {
      totalInvested,
      currentValue,
      unrealizedGain,
      realizedGain,
      totalGain,
      returnPercent,
      appreciationCount,
      depreciationCount,
      monthlySipTotal,
    };
  }, [state.investments]);

  const insuranceSummary = useMemo(() => {
    let totalCoverage = 0;
    let totalAnnualPremium = 0;
    const upcomingRenewals: InsurancePolicy[] = [];

    for (const pol of state.insurance) {
      totalCoverage += pol.coverageAmount;
      totalAnnualPremium += pol.annualPremium;
      const days = daysUntil(pol.renewalDate);
      if (days >= -7 && days <= 90) {
        upcomingRenewals.push(pol);
      }
    }

    upcomingRenewals.sort(
      (a, b) => new Date(a.renewalDate).getTime() - new Date(b.renewalDate).getTime()
    );

    return { totalCoverage, totalAnnualPremium, upcomingRenewals };
  }, [state.insurance]);

  const netWorthSummary = useMemo(() => {
    const physicalAndBankAssets = state.assets.reduce((acc, a) => acc + a.currentValue, 0);
    const investmentAssets = portfolioSummary.currentValue;
    const totalAssets = physicalAndBankAssets + investmentAssets;
    const totalLiabilities = state.liabilities.reduce((acc, l) => acc + l.outstandingBalance, 0);
    const totalMonthlyEmi = state.liabilities.reduce((acc, l) => acc + l.monthlyEmi, 0);
    const netWorth = totalAssets - totalLiabilities;

    return {
      physicalAndBankAssets,
      investmentAssets,
      totalAssets,
      totalLiabilities,
      netWorth,
      totalMonthlyEmi,
    };
  }, [state.assets, state.liabilities, portfolioSummary.currentValue]);

  const notifications = useMemo<NotificationItem[]>(() => {
    const items: NotificationItem[] = [];

    for (const pol of insuranceSummary.upcomingRenewals.slice(0, 2)) {
      const d = daysUntil(pol.renewalDate);
      items.push({
        id: `notif-ins-${pol.id}`,
        title: `${pol.category} Renewal`,
        message: `${pol.provider} (${pol.policyName}) renewal of ${formatINR(pol.annualPremium)} is ${
          d <= 0 ? 'due now' : `due in ${d} days (${formatDateIN(pol.renewalDate)})`
        }.`,
        date: pol.renewalDate,
        category: 'Insurance',
        priority: d <= 20 ? 'high' : 'medium',
        read: state.readNotificationIds.includes(`notif-ins-${pol.id}`),
        targetRoute: '/insurance',
      });
    }

    if (state.persona === 'gig') {
      items.push({
        id: 'notif-gig-44ada',
        title: 'Section 44ADA Advance Tax Deadline',
        message: `Presumptive single advance tax installment due by 15 Mar. Net payable balance: ${formatINR(
          Math.max(0, gigTaxSummary.netPayableOrRefund)
        )}.`,
        date: '2027-03-15',
        category: 'Tax',
        priority: 'high',
        read: state.readNotificationIds.includes('notif-gig-44ada'),
        targetRoute: '/tax',
      });
      items.push({
        id: 'notif-gig-gst',
        title: 'GST ₹20L Turnover Watch',
        message: `Projected annual receipts are at ${gigTaxSummary.gstUtilizationPct.toFixed(
          0
        )}% of the ₹20L mandatory GST registration threshold.`,
        date: '2026-11-21',
        category: 'Reminder',
        priority: gigTaxSummary.gstThresholdCrossed ? 'high' : 'medium',
        read: state.readNotificationIds.includes('notif-gig-gst'),
        targetRoute: '/salary',
      });
    } else if (state.persona === 'corporate') {
      items.push({
        id: 'notif-corp-tds',
        title: 'Monthly Payroll TDS u/s 192 Deposit',
        message: `Challan 281 deposit of ${formatINR(
          corporateTaxSummary.monthlyTds192
        )} due on the 7th of next month for ${corporateTaxSummary.totalHeadcount} employees.`,
        date: '2026-12-07',
        category: 'Tax',
        priority: 'high',
        read: state.readNotificationIds.includes('notif-corp-tds'),
        targetRoute: '/tax',
      });
      items.push({
        id: 'notif-corp-gst',
        title: 'GSTR-3B & ITC Reconciliation',
        message: `Net GST liability tracked at ${formatINR(
          corporateTaxSummary.gstSummary.netGstPayable
        )} after ${formatINR(corporateTaxSummary.gstSummary.totalInputCredit)} ITC offset.`,
        date: '2026-12-20',
        category: 'Reminder',
        priority: 'medium',
        read: state.readNotificationIds.includes('notif-corp-gst'),
        targetRoute: '/tax',
      });
    } else {
      if (taxComparison.netTaxPayableOrRefund > 0) {
        items.push({
          id: 'notif-tax-advance',
          title: 'Advance Tax Q3 Installment Reminder',
          message: `Estimated remaining tax payable for ${state.selectedFY} is ${formatINR(
            taxComparison.netTaxPayableOrRefund
          )}. Q3 Advance Tax due 15 Dec.`,
          date: '2026-12-15',
          category: 'Tax',
          priority: 'high',
          read: state.readNotificationIds.includes('notif-tax-advance'),
          targetRoute: '/tax',
        });
      }
      items.push({
        id: 'notif-salary-credit',
        title: 'Monthly Salary Credited',
        message: `Net take-home salary of ${formatINR(
          salarySummary.monthlyTakeHome
        )} recorded from ${state.profile.employerName}.`,
        date: '2026-10-31',
        category: 'Salary',
        priority: 'low',
        read: state.readNotificationIds.includes('notif-salary-credit'),
        targetRoute: '/salary',
      });
    }

    return items;
  }, [
    insuranceSummary.upcomingRenewals,
    state.persona,
    state.readNotificationIds,
    state.selectedFY,
    state.profile.employerName,
    gigTaxSummary.netPayableOrRefund,
    gigTaxSummary.gstUtilizationPct,
    gigTaxSummary.gstThresholdCrossed,
    corporateTaxSummary.monthlyTds192,
    corporateTaxSummary.totalHeadcount,
    corporateTaxSummary.gstSummary.netGstPayable,
    corporateTaxSummary.gstSummary.totalInputCredit,
    taxComparison.netTaxPayableOrRefund,
    salarySummary.monthlyTakeHome,
  ]);

  const unreadNotificationCount = useMemo(
    () => notifications.filter((n) => !n.read).length,
    [notifications]
  );

  const openAiDrawer = (prompt?: string) => {
    setAiInitialPrompt(prompt ?? null);
    setIsAiDrawerOpen(true);
  };

  const closeAiDrawer = () => {
    setIsAiDrawerOpen(false);
    setAiInitialPrompt(null);
  };

  const setFinancialYear = (fy: FinancialYear) =>
    setState((prev) => ({ ...prev, selectedFY: fy }));

  const updateProfile = (patch: Partial<UserProfile>) =>
    setState((prev) => ({ ...prev, profile: { ...prev.profile, ...patch } }));

  const updateSalary = (patch: Partial<SalaryStructure>) =>
    setState((prev) => ({ ...prev, salary: { ...prev.salary, ...patch } }));

  const updateGigProfile = (patch: Partial<GigProfileData>) =>
    setState((prev) => ({ ...prev, gig: { ...prev.gig, ...patch } }));

  const addGigStream = (stream: Omit<GigIncomeStream, 'id'>) =>
    setState((prev) => ({
      ...prev,
      gig: {
        ...prev.gig,
        streams: [{ ...stream, id: `gig-${Date.now()}` }, ...prev.gig.streams],
      },
    }));

  const deleteGigStream = (id: string) =>
    setState((prev) => ({
      ...prev,
      gig: {
        ...prev.gig,
        streams: prev.gig.streams.filter((s) => s.id !== id),
      },
    }));

  const addGigExpense = (expense: Omit<GigExpenseRecord, 'id'>) =>
    setState((prev) => ({
      ...prev,
      gig: {
        ...prev.gig,
        expenses: [{ ...expense, id: `exp-${Date.now()}` }, ...prev.gig.expenses],
      },
    }));

  const deleteGigExpense = (id: string) =>
    setState((prev) => ({
      ...prev,
      gig: {
        ...prev.gig,
        expenses: prev.gig.expenses.filter((e) => e.id !== id),
      },
    }));

  const updateCorporateData = (patch: Partial<CorporateData>) =>
    setState((prev) => ({ ...prev, corporate: { ...prev.corporate, ...patch } }));

  const addCorporateDepartment = (dept: Omit<CorporateDepartmentPayroll, 'id'>) =>
    setState((prev) => ({
      ...prev,
      corporate: {
        ...prev.corporate,
        departments: [{ ...dept, id: `dept-${Date.now()}` }, ...prev.corporate.departments],
      },
    }));

  const deleteCorporateDepartment = (id: string) =>
    setState((prev) => ({
      ...prev,
      corporate: {
        ...prev.corporate,
        departments: prev.corporate.departments.filter((d) => d.id !== id),
      },
    }));

  const updateTaxDeductions = (patch: Partial<TaxDeductionsInput>) =>
    setState((prev) => ({ ...prev, taxDeductions: { ...prev.taxDeductions, ...patch } }));

  const addInvestment = (record: Omit<InvestmentRecord, 'id'>) =>
    setState((prev) => ({
      ...prev,
      investments: [{ ...record, id: `inv-${Date.now()}` }, ...prev.investments],
    }));

  const updateInvestment = (id: string, patch: Partial<InvestmentRecord>) =>
    setState((prev) => ({
      ...prev,
      investments: prev.investments.map((i) => (i.id === id ? { ...i, ...patch } : i)),
    }));

  const deleteInvestment = (id: string) =>
    setState((prev) => ({
      ...prev,
      investments: prev.investments.filter((i) => i.id !== id),
    }));

  const addInsurance = (policy: Omit<InsurancePolicy, 'id'>) =>
    setState((prev) => ({
      ...prev,
      insurance: [{ ...policy, id: `ins-${Date.now()}` }, ...prev.insurance],
    }));

  const updateInsurance = (id: string, patch: Partial<InsurancePolicy>) =>
    setState((prev) => ({
      ...prev,
      insurance: prev.insurance.map((p) => (p.id === id ? { ...p, ...patch } : p)),
    }));

  const deleteInsurance = (id: string) =>
    setState((prev) => ({
      ...prev,
      insurance: prev.insurance.filter((p) => p.id !== id),
    }));

  const addAsset = (asset: Omit<AssetRecord, 'id'>) =>
    setState((prev) => ({
      ...prev,
      assets: [{ ...asset, id: `ast-${Date.now()}` }, ...prev.assets],
    }));

  const updateAsset = (id: string, patch: Partial<AssetRecord>) =>
    setState((prev) => ({
      ...prev,
      assets: prev.assets.map((a) => (a.id === id ? { ...a, ...patch } : a)),
    }));

  const deleteAsset = (id: string) =>
    setState((prev) => ({
      ...prev,
      assets: prev.assets.filter((a) => a.id !== id),
    }));

  const addLiability = (liability: Omit<LiabilityRecord, 'id'>) =>
    setState((prev) => ({
      ...prev,
      liabilities: [{ ...liability, id: `lia-${Date.now()}` }, ...prev.liabilities],
    }));

  const updateLiability = (id: string, patch: Partial<LiabilityRecord>) =>
    setState((prev) => ({
      ...prev,
      liabilities: prev.liabilities.map((l) => (l.id === id ? { ...l, ...patch } : l)),
    }));

  const deleteLiability = (id: string) =>
    setState((prev) => ({
      ...prev,
      liabilities: prev.liabilities.filter((l) => l.id !== id),
    }));

  const addTransaction = (txn: Omit<TransactionRecord, 'id'>) =>
    setState((prev) => ({
      ...prev,
      transactions: [{ ...txn, id: `txn-${Date.now()}` }, ...prev.transactions],
    }));

  const updateTransaction = (id: string, patch: Partial<TransactionRecord>) =>
    setState((prev) => ({
      ...prev,
      transactions: prev.transactions.map((t) => (t.id === id ? { ...t, ...patch } : t)),
    }));

  const deleteTransaction = (id: string) =>
    setState((prev) => ({
      ...prev,
      transactions: prev.transactions.filter((t) => t.id !== id),
    }));

  const addForm16Upload = (upload: Form16Upload) =>
    setState((prev) => ({ ...prev, form16Uploads: [upload, ...prev.form16Uploads] }));

  const toggleChecklistItem = (id: string) =>
    setState((prev) => ({
      ...prev,
      itrChecklist: prev.itrChecklist.map((item) =>
        item.id === id ? { ...item, completed: !item.completed } : item
      ),
    }));

  const updateCurrentItrMeta = (
    status: TaxSphereState['currentItrStatus'],
    ackNumber: string
  ) =>
    setState((prev) => ({
      ...prev,
      currentItrStatus: status,
      currentItrAckNumber: ackNumber,
    }));

  const markNotificationRead = (id: string) =>
    setState((prev) => ({
      ...prev,
      readNotificationIds: prev.readNotificationIds.includes(id)
        ? prev.readNotificationIds
        : [...prev.readNotificationIds, id],
    }));

  const markAllNotificationsRead = () =>
    setState((prev) => ({
      ...prev,
      readNotificationIds: notifications.map((n) => n.id),
    }));

  const resetDemoData = () => {
    const fresh = createInitialDemoState(state.persona);
    storageApi.clearState(state.persona);
    setState(fresh);
  };

  const signOutToAuth = () => {
    setSession((prev) => ({ ...prev, signedIn: false }));
  };

  const signInUser = ({
    persona,
    fullName,
    email,
    isDemoAccount,
  }: {
    persona: AccountPersona;
    fullName: string;
    email: string;
    isDemoAccount: boolean;
  }) => {
    const loaded = loadOrInitPersonaState(persona);
    const updatedState: TaxSphereState = isDemoAccount
      ? loaded
      : {
          ...loaded,
          profile: {
            ...loaded.profile,
            fullName: fullName.trim() || loaded.profile.fullName,
            email: email.trim() || loaded.profile.email,
          },
        };
    setState(updatedState);
    setSession({
      signedIn: true,
      persona,
      email: updatedState.profile.email,
      fullName: updatedState.profile.fullName,
      isDemoAccount,
    });
  };

  const switchPersonaDemo = (persona: AccountPersona) => {
    const demoMeta = DEMO_ACCOUNTS.find((a) => a.persona === persona) ?? DEMO_ACCOUNTS[0];
    signInUser({
      persona,
      fullName: demoMeta.userName,
      email: demoMeta.email,
      isDemoAccount: true,
    });
  };

  const buildAiFinancialContext = () => {
    const base = {
      activePersona: state.persona,
      isDemoDataset: state.isDemoData,
      financialYear: state.selectedFY,
      assessmentYear: taxComparison.assessmentYear,
      user: {
        name: state.profile.fullName,
        city: state.profile.city,
        entity: state.profile.employerName,
      },
      portfolio: {
        currentValue: portfolioSummary.currentValue,
        totalInvested: portfolioSummary.totalInvested,
        unrealizedGain: portfolioSummary.unrealizedGain,
        realizedGain: portfolioSummary.realizedGain,
      },
      netWorth: {
        totalAssets: netWorthSummary.totalAssets,
        totalLiabilities: netWorthSummary.totalLiabilities,
        netWorth: netWorthSummary.netWorth,
      },
    };

    if (state.persona === 'gig') {
      return {
        ...base,
        gigTaxation: {
          scheme: state.gig.presumptiveScheme,
          annualGrossReceipts: gigTaxSummary.annualGrossReceipts,
          totalDeductibleExpenses: gigTaxSummary.totalDeductibleExpenses,
          activeTaxableProfit: gigTaxSummary.activeTaxableProfit,
          newRegimeTax: gigTaxSummary.newRegimeTax,
          oldRegimeTax: gigTaxSummary.oldRegimeTax,
          recommendedRegime: gigTaxSummary.recommendedRegime,
          tds194Credit: gigTaxSummary.tds194Credit,
          advanceTaxPaid: gigTaxSummary.advanceTaxPaidTotal,
          netPayableOrRefund: gigTaxSummary.netPayableOrRefund,
          gstThresholdUtilizationPct: Number(gigTaxSummary.gstUtilizationPct.toFixed(1)),
        },
      };
    }

    if (state.persona === 'corporate') {
      return {
        ...base,
        corporateFinance: {
          companyName: state.corporate.companyName,
          cin: state.corporate.cin,
          gstin: state.corporate.gstin,
          taxSection: state.corporate.taxSection,
          annualRevenue: corporateTaxSummary.annualRevenue,
          ebitda: corporateTaxSummary.ebitda,
          taxableProfit: corporateTaxSummary.taxableCorporateProfit,
          sec115BAATax: corporateTaxSummary.sec115BAA.totalTax,
          standardRegimeTax: corporateTaxSummary.standardRegime.totalTax,
          recommendedSection: corporateTaxSummary.recommendedSection,
          monthlyPayroll: corporateTaxSummary.monthlyTotalPayroll,
          monthlyTds192: corporateTaxSummary.monthlyTds192,
          gstNetPayable: corporateTaxSummary.gstSummary.netGstPayable,
          gstInputCredit: corporateTaxSummary.gstSummary.totalInputCredit,
        },
      };
    }

    return {
      ...base,
      salary: {
        grossMonthlySalary: salarySummary.grossMonthlySalary,
        monthlyTakeHome: salarySummary.monthlyTakeHome,
        annualCtc: salarySummary.annualCtc,
        grossAnnualIncome: salarySummary.grossAnnualIncome,
      },
      taxComputation: {
        recommendedRegime: taxComparison.recommendedRegime,
        savingsByChoosingRecommended: taxComparison.savingsAmount,
        hraExemption: taxComparison.hraExemption,
        oldRegimeTaxableIncome: taxComparison.oldRegime.taxableIncome,
        oldRegimeTotalTax: taxComparison.oldRegime.totalTaxLiability,
        newRegimeTaxableIncome: taxComparison.newRegime.taxableIncome,
        newRegimeTotalTax: taxComparison.newRegime.totalTaxLiability,
        tdsDeductedAnnual: taxComparison.tdsDeductedAnnual,
        netTaxPayableOrRefund: taxComparison.netTaxPayableOrRefund,
      },
    };
  };

  return (
    <FinanceContext.Provider
      value={{
        state,
        session,
        salarySummary,
        taxComparison,
        gigTaxSummary,
        corporateTaxSummary,
        portfolioSummary,
        insuranceSummary,
        netWorthSummary,
        notifications,
        unreadNotificationCount,
        isAiDrawerOpen,
        aiInitialPrompt,
        openAiDrawer,
        closeAiDrawer,
        setFinancialYear,
        updateProfile,
        updateSalary,
        updateGigProfile,
        addGigStream,
        deleteGigStream,
        addGigExpense,
        deleteGigExpense,
        updateCorporateData,
        addCorporateDepartment,
        deleteCorporateDepartment,
        updateTaxDeductions,
        addInvestment,
        updateInvestment,
        deleteInvestment,
        addInsurance,
        updateInsurance,
        deleteInsurance,
        addAsset,
        updateAsset,
        deleteAsset,
        addLiability,
        updateLiability,
        deleteLiability,
        addTransaction,
        updateTransaction,
        deleteTransaction,
        addForm16Upload,
        toggleChecklistItem,
        updateCurrentItrMeta,
        markNotificationRead,
        markAllNotificationsRead,
        resetDemoData,
        signOutToAuth,
        signInUser,
        switchPersonaDemo,
        buildAiFinancialContext,
      }}
    >
      {children}
    </FinanceContext.Provider>
  );
};

export function useFinance(): FinanceContextValue {
  const ctx = useContext(FinanceContext);
  if (!ctx) {
    throw new Error('useFinance must be used within a FinanceProvider');
  }
  return ctx;
}
