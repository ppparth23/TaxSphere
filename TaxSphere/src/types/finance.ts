export type FinancialYear = 'FY 2025-26' | 'FY 2024-25' | 'FY 2023-24';

export type AccountPersona = 'individual' | 'gig' | 'corporate';

export type DataTag = 'Demo' | 'Actual' | 'Estimated';

export interface DemoAccountCredential {
  persona: AccountPersona;
  track: 'personal' | 'corporate';
  indexCode: string;
  label: string;
  shortLabel: string;
  tagline: string;
  email: string;
  userName: string;
  entityLine: string;
  orbImage: string;
  highlights: string[];
}

export interface UserProfile {
  fullName: string;
  email: string;
  phone: string;
  pan: string;
  dateOfBirth: string;
  city: string;
  isMetroCity: boolean;
  residencyStatus: 'Resident' | 'RNOR' | 'NRI';
  employerName: string;
  designation: string;
  employeeId: string;
  uan: string;
  employerTan: string;
  joiningDate: string;
  avatarUrl: string;
  preferredRegime: 'new' | 'old';
  gstin?: string;
  cin?: string;
}

export interface SalaryStructure {
  basicMonthly: number;
  hraMonthly: number;
  specialAllowanceMonthly: number;
  ltaMonthly: number;
  annualBonus: number;
  otherAnnualIncome: number;
  employeePfMonthly: number;
  employerPfMonthly: number;
  professionalTaxMonthly: number;
  monthlyTds: number;
  monthlyRentPaid: number;
  ltaClaimedAnnual: number;
  previousYearCtc: number;
  previousMonthNetSalary: number;
}

export interface GigIncomeStream {
  id: string;
  clientOrPlatform: string;
  streamType: 'Freelance Retainer' | 'Gig Platform' | 'Consulting Project' | 'Creator / Royalty';
  monthlyAvgPayout: number;
  ytdReceived: number;
  tdsDeductedRate: number; // e.g., 10 for 194J, 1/2 for 194C, 0 for export/platform
  tdsSection: '194J' | '194C' | '194O' | 'None / Export';
  gstApplicable: boolean;
}

export interface GigExpenseRecord {
  id: string;
  category: string;
  description: string;
  annualAmount: number;
  deductiblePercent: number;
}

export interface GigProfileData {
  professionTitle: string;
  presumptiveScheme: '44ADA' | '44AD' | 'regular';
  gstRegistered: boolean;
  gstThreshold: number;
  quarterlyAdvancePaid: {
    q1Jun: number;
    q2Sep: number;
    q3Dec: number;
    q4Mar: number;
  };
  streams: GigIncomeStream[];
  expenses: GigExpenseRecord[];
}

export interface CorporateDepartmentPayroll {
  id: string;
  department: string;
  headcount: number;
  monthlyGrossPayroll: number;
  monthlyTds192: number;
  monthlyEmployerPf: number;
}

export interface CorporateGstQuarter {
  quarter: string;
  outputGst: number;
  inputTaxCredit: number;
  filedStatus: 'Filed (GSTR-3B)' | 'Due Next Month' | 'Reconciling';
}

export interface CorporateData {
  companyName: string;
  cin: string;
  gstin: string;
  tan: string;
  incorporationDate: string;
  taxSection: '115BAA' | 'standard25' | 'standard30';
  annualGrossRevenue: number;
  annualOperatingExpenses: number;
  annualDepreciationITAct: number;
  annualInterestExpense: number;
  previousYearRevenue: number;
  advanceTaxPaidCorporate: number;
  tdsReceivable26AS: number;
  departments: CorporateDepartmentPayroll[];
  gstQuarters: CorporateGstQuarter[];
}

export type InvestmentCategory =
  | 'Mutual Funds'
  | 'SIPs'
  | 'Stocks'
  | 'Fixed Deposits'
  | 'PPF'
  | 'EPF'
  | 'NPS'
  | 'Bonds'
  | 'Gold'
  | 'Other Investments';

export interface InvestmentRecord {
  id: string;
  name: string;
  category: InvestmentCategory;
  investedAmount: number;
  currentValue: number;
  realizedGain: number;
  investmentDate: string;
  maturityDate?: string;
  monthlySip?: number;
  taxSection?: '80C' | '80CCD(1B)' | 'None';
  notes?: string;
}

export type InsuranceCategory =
  | 'Health Insurance'
  | 'Life Insurance'
  | 'Term Insurance'
  | 'Vehicle Insurance'
  | 'Home Insurance'
  | 'Other Insurance';

export type PremiumFrequency = 'Annual' | 'Semi-Annual' | 'Quarterly' | 'Monthly';

export interface InsurancePolicy {
  id: string;
  provider: string;
  policyName: string;
  policyNumber: string;
  category: InsuranceCategory;
  coverageAmount: number;
  annualPremium: number;
  paymentFrequency: PremiumFrequency;
  startDate: string;
  renewalDate: string;
  expiryDate: string;
  nomineeName: string;
  nomineeRelation: string;
  taxSection?: '80D (Self)' | '80D (Parents)' | '80C' | 'None';
}

export type AssetCategory =
  | 'Residential Property'
  | 'Land'
  | 'Vehicles'
  | 'Gold'
  | 'Bank Deposits'
  | 'Investments'
  | 'Other Valuables';

export type ValuationMethod =
  | 'Market Value Appreciation'
  | 'Market Resale Valuation'
  | 'Fixed Deposit / Principal';

export interface AssetRecord {
  id: string;
  name: string;
  category: AssetCategory;
  purchaseValue: number;
  currentValue: number;
  purchaseDate: string;
  valuationMethod: ValuationMethod;
  locationOrInstitution?: string;
}

export type LiabilityCategory =
  | 'Home Loans'
  | 'Car Loans'
  | 'Personal Loans'
  | 'Education Loans'
  | 'Credit Card Dues';

export interface LiabilityRecord {
  id: string;
  name: string;
  lender: string;
  category: LiabilityCategory;
  outstandingBalance: number;
  originalPrincipal: number;
  monthlyEmi: number;
  interestRate: number;
  remainingTenureMonths: number;
  annualInterestPaid?: number;
}

export type TransactionCategory =
  | 'Salary Credit'
  | 'Bonus & Incentive'
  | 'Other Income'
  | 'Household Expenses'
  | 'Investments'
  | 'Insurance'
  | 'Tax Payments'
  | 'Loan Repayments'
  | 'Savings Transfer';

export type PaymentMethod =
  | 'Bank Transfer (NEFT)'
  | 'UPI'
  | 'Auto-Debit (ECS)'
  | 'Credit Card'
  | 'NetBanking'
  | 'Direct Payroll';

export type TransactionStatus = 'Completed' | 'Pending' | 'Scheduled';

export interface TransactionRecord {
  id: string;
  date: string;
  description: string;
  category: TransactionCategory;
  type: 'Credit' | 'Debit';
  amount: number;
  paymentMethod: PaymentMethod;
  status: TransactionStatus;
  financialYear: FinancialYear;
}

export interface TaxDeductionsInput {
  section80C: number;
  section80DSelf: number;
  section80DParents: number;
  parentsAreSeniorCitizens: boolean;
  section80CCD1B: number;
  homeLoanInterest24b: number;
  otherDeductions80TTA_80G: number;
  advanceTaxPaid: number;
  selfAssessmentTaxPaid: number;
}

export interface Form16Upload {
  id: string;
  fileName: string;
  fileSize: number;
  financialYear: FinancialYear;
  uploadedAt: string;
  partADetected: boolean;
  partBDetected: boolean;
  status: string;
}

export interface ItrChecklistItem {
  id: string;
  label: string;
  description: string;
  completed: boolean;
}

export interface ItrHistoryRecord {
  financialYear: FinancialYear | 'FY 2022-23';
  assessmentYear: string;
  itrForm: 'ITR-1 (Sahaj)' | 'ITR-2' | 'ITR-4 (Sugam)' | 'ITR-6 (Corporate)';
  regimeUsed: 'New Regime' | 'Old Regime' | 'Sec 44ADA + New' | 'Sec 115BAA (22%)';
  grossIncome: number;
  taxPaid: number;
  status: 'Verified & Processed' | 'In Preparation' | 'Filed — Pending e-Verify';
  acknowledgementNumber: string;
  filedDate: string;
}

export interface NotificationItem {
  id: string;
  title: string;
  message: string;
  date: string;
  category: 'Salary' | 'Investment' | 'Insurance' | 'Tax' | 'Reminder';
  priority: 'high' | 'medium' | 'low';
  read: boolean;
  targetRoute: string;
}

export interface TaxSphereState {
  persona: AccountPersona;
  isDemoData: boolean;
  demoSeed?: number;
  selectedFY: FinancialYear;
  profile: UserProfile;
  salary: SalaryStructure;
  gig: GigProfileData;
  corporate: CorporateData;
  investments: InvestmentRecord[];
  insurance: InsurancePolicy[];
  assets: AssetRecord[];
  liabilities: LiabilityRecord[];
  transactions: TransactionRecord[];
  taxDeductions: TaxDeductionsInput;
  form16Uploads: Form16Upload[];
  itrChecklist: ItrChecklistItem[];
  itrHistory: ItrHistoryRecord[];
  readNotificationIds: string[];
  currentItrAckNumber: string;
  currentItrStatus: 'Not Started' | 'In Preparation' | 'Ready to File on Portal';
}
