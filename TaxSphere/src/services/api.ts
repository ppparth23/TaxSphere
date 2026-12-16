import type {
  AccountPersona,
  AssetCategory,
  AssetRecord,
  CorporateData,
  CorporateDepartmentPayroll,
  CorporateGstQuarter,
  FinancialYear,
  Form16Upload,
  GigExpenseRecord,
  GigIncomeStream,
  GigProfileData,
  InsuranceCategory,
  InsurancePolicy,
  InvestmentCategory,
  InvestmentRecord,
  LiabilityCategory,
  LiabilityRecord,
  PaymentMethod,
  PremiumFrequency,
  SalaryStructure,
  TaxDeductionsInput,
  TaxSphereState,
  TransactionCategory,
  TransactionRecord,
  TransactionStatus,
  UserProfile,
  ValuationMethod,
} from '../types/finance.ts';
import type {
  CorporateTaxSummary,
  GigTaxSummary,
  TaxComparisonResult,
} from '../utils/indianTaxEngine.ts';

const LEGACY_STATE_KEY_PREFIX = 'taxsphere_financial_state_v2_';
const DEMO_STATE_KEY_PREFIX = 'taxsphere_demo_state_v3_';
const USER_STATE_KEY_PREFIX = 'taxsphere_user_state_v3_';
const AUTH_SESSION_KEY = 'taxsphere_session_v3';
const AUTH_TOKEN_KEY = 'taxsphere_auth_token_v1';

export interface UserSession {
  signedIn: boolean;
  userId?: string;
  persona: AccountPersona;
  email: string;
  fullName: string;
  isDemoAccount: boolean;
  expiresAt?: string;
}

function readSessionStorage(key: string): string | null {
  try {
    if (typeof sessionStorage === 'undefined') return null;
    return sessionStorage.getItem(key);
  } catch {
    return null;
  }
}

function writeSessionStorage(key: string, value: string): void {
  try {
    if (typeof sessionStorage === 'undefined') return;
    sessionStorage.setItem(key, value);
  } catch {
    // ignore storage quota errors gracefully
  }
}

function removeSessionStorage(key: string): void {
  try {
    if (typeof sessionStorage === 'undefined') return;
    sessionStorage.removeItem(key);
  } catch {
    // ignore
  }
}

function normalizeUserStorageSuffix(email: string): string {
  const cleaned = email.trim().toLowerCase().replace(/[^a-z0-9._@-]/g, '_');
  return cleaned.length > 0 ? cleaned : 'local_user';
}

function parseState(raw: string | null): TaxSphereState | null {
  if (!raw) return null;
  try {
    return JSON.parse(raw) as TaxSphereState;
  } catch {
    return null;
  }
}

export const storageApi = {
  loadDemoState(persona: AccountPersona): TaxSphereState | null {
    try {
      const parsed = parseState(localStorage.getItem(`${DEMO_STATE_KEY_PREFIX}${persona}`));
      if (parsed && parsed.persona === persona && parsed.isDemoData === true) {
        return parsed;
      }
      return null;
    } catch {
      return null;
    }
  },

  saveDemoState(persona: AccountPersona, state: TaxSphereState): void {
    if (!state.isDemoData) return;
    try {
      localStorage.setItem(`${DEMO_STATE_KEY_PREFIX}${persona}`, JSON.stringify(state));
    } catch {
      // ignore storage quota errors gracefully
    }
  },

  clearDemoState(persona: AccountPersona): void {
    try {
      localStorage.removeItem(`${DEMO_STATE_KEY_PREFIX}${persona}`);
    } catch {
      // ignore
    }
  },

  loadUserState(persona: AccountPersona, email: string): TaxSphereState | null {
    try {
      const normalizedEmail = email.trim().toLowerCase();
      if (!normalizedEmail) {
        return null;
      }
      const suffix = normalizeUserStorageSuffix(normalizedEmail);
      const userParsed = parseState(
        localStorage.getItem(`${USER_STATE_KEY_PREFIX}${persona}_${suffix}`)
      );
      if (userParsed && userParsed.persona === persona && userParsed.isDemoData === false) {
        return userParsed;
      }
      // Do NOT auto-assign legacy v2 data (shared by persona without verified ownership);
      // legacy key remains preserved untouched for manual inspection/export.
      return null;
    } catch {
      return null;
    }
  },

  loadLegacyState(persona: AccountPersona): TaxSphereState | null {
    try {
      return parseState(localStorage.getItem(`${LEGACY_STATE_KEY_PREFIX}${persona}`));
    } catch {
      return null;
    }
  },

  saveUserState(persona: AccountPersona, email: string, state: TaxSphereState): void {
    if (state.isDemoData) return;
    try {
      const suffix = normalizeUserStorageSuffix(email);
      localStorage.setItem(`${USER_STATE_KEY_PREFIX}${persona}_${suffix}`, JSON.stringify(state));
    } catch {
      // ignore storage quota errors gracefully
    }
  },

  loadState(persona: AccountPersona): TaxSphereState | null {
    return this.loadDemoState(persona);
  },

  saveState(persona: AccountPersona, state: TaxSphereState): void {
    if (state.isDemoData) {
      this.saveDemoState(persona, state);
    } else {
      this.saveUserState(persona, state.profile.email, state);
    }
  },

  clearState(persona: AccountPersona): void {
    this.clearDemoState(persona);
  },

  loadSession(): UserSession | null {
    const raw = readSessionStorage(AUTH_SESSION_KEY);
    if (!raw) return null;
    try {
      return JSON.parse(raw) as UserSession;
    } catch {
      return null;
    }
  },

  saveSession(session: UserSession): void {
    writeSessionStorage(AUTH_SESSION_KEY, JSON.stringify(session));
  },

  clearSession(): void {
    removeSessionStorage(AUTH_SESSION_KEY);
  },

  loadAuthToken(): string | null {
    return readSessionStorage(AUTH_TOKEN_KEY);
  },

  saveAuthToken(token: string): void {
    writeSessionStorage(AUTH_TOKEN_KEY, token);
  },

  clearAuthToken(): void {
    removeSessionStorage(AUTH_TOKEN_KEY);
  },
};

export interface AuthUserResponse {
  id: string;
  email: string;
  displayName: string;
  status: string;
  createdAt: string;
}

export interface AuthLoginResponse {
  accessToken: string;
  tokenType: string;
  expiresInSeconds: number;
  expiresAt: string;
  user: AuthUserResponse;
}

export interface ApiFieldError {
  field: string;
  message: string;
}

export interface BackendApiErrorPayload {
  timestamp?: string;
  status?: number;
  error?: string;
  message?: string;
  path?: string;
  details?: ApiFieldError[];
}

export class BackendApiError extends Error {
  readonly status: number;
  readonly code: string;
  readonly details: ApiFieldError[];

  constructor(status: number, code: string, message: string, details: ApiFieldError[] = []) {
    super(message);
    this.name = 'BackendApiError';
    this.status = status;
    this.code = code;
    this.details = details;
  }

  get isAuthFailure(): boolean {
    return (
      this.status === 401 ||
      this.code === 'TOKEN_EXPIRED' ||
      this.code === 'INVALID_TOKEN' ||
      this.code === 'UNAUTHORIZED'
    );
  }

  get isBackendUnavailable(): boolean {
    return this.status === 502 || this.status === 503 || this.code === 'BACKEND_UNAVAILABLE';
  }

  get isNotFound(): boolean {
    return this.status === 404 || this.code === 'NOT_FOUND';
  }

  get isConsentRequired(): boolean {
    return this.status === 412 || this.code === 'CONSENT_REQUIRED';
  }

  get isUnsupportedTaxYear(): boolean {
    return this.status === 400 && this.code === 'UNSUPPORTED_TAX_YEAR';
  }

  get isForbidden(): boolean {
    return this.status === 403 || this.code === 'FORBIDDEN';
  }
}

async function requestBackendJson<T>(
  path: string,
  options: { method?: string; body?: unknown; token?: string | null } = {}
): Promise<T> {
  const headers: Record<string, string> = { Accept: 'application/json' };
  if (options.body !== undefined) {
    headers['Content-Type'] = 'application/json';
  }
  if (options.token) {
    headers['Authorization'] = `Bearer ${options.token}`;
  }

  let res: Response;
  try {
    res = await fetch(path, {
      method: options.method || 'GET',
      headers,
      body: options.body !== undefined ? JSON.stringify(options.body) : undefined,
    });
  } catch {
    throw new BackendApiError(
      503,
      'BACKEND_UNAVAILABLE',
      'Unable to reach the TaxSphere backend server. Ensure Express (localhost:3000) and Spring Boot (localhost:8080) are running.'
    );
  }

  const text = await res.text();
  let parsed: BackendApiErrorPayload & T = {} as BackendApiErrorPayload & T;
  if (text) {
    try {
      parsed = JSON.parse(text) as BackendApiErrorPayload & T;
    } catch {
      // keep empty object if non-JSON body
    }
  }

  if (!res.ok) {
    const code = parsed.error || (res.status === 503 ? 'BACKEND_UNAVAILABLE' : 'REQUEST_FAILED');
    const details = Array.isArray(parsed.details) ? parsed.details : [];
    const detailSummary =
      details.length > 0 ? ` (${details.map((d) => `${d.field}: ${d.message}`).join('; ')})` : '';
    const message =
      (parsed.message || `Request failed with status ${res.status}.`) + detailSummary;
    throw new BackendApiError(res.status, code, message, details);
  }

  return parsed as T;
}

export const backendAuthApi = {
  health(): Promise<{ status: string; database?: string }> {
    return requestBackendJson('/api/v1/health');
  },

  register(params: {
    email: string;
    password: string;
    displayName: string;
  }): Promise<AuthUserResponse> {
    return requestBackendJson('/api/v1/auth/register', {
      method: 'POST',
      body: params,
    });
  },

  login(params: { email: string; password: string }): Promise<AuthLoginResponse> {
    return requestBackendJson('/api/v1/auth/login', {
      method: 'POST',
      body: params,
    });
  },

  me(token: string): Promise<AuthUserResponse> {
    return requestBackendJson('/api/v1/auth/me', {
      method: 'GET',
      token,
    });
  },
};

export interface PagedResponse<T> {
  items: T[];
  page: number;
  size: number;
  totalElements: number;
  totalPages: number;
  hasNext: boolean;
}

function normalizeOptionalString(raw?: string | null): string | null {
  if (typeof raw !== 'string') return null;
  const trimmed = raw.trim();
  return trimmed.length > 0 ? trimmed : null;
}

function createEnumMapper<BackendCode extends string, FrontendLabel extends string>(
  pairs: readonly (readonly [BackendCode, FrontendLabel])[],
  fallbackLabel: FrontendLabel,
  fallbackCode: BackendCode
) {
  const codeToLabel = new Map<string, FrontendLabel>();
  const labelToCode = new Map<string, BackendCode>();

  for (const [code, label] of pairs) {
    codeToLabel.set(code.toUpperCase(), label);
    codeToLabel.set(label.toUpperCase(), label);
    labelToCode.set(label.toUpperCase(), code);
    labelToCode.set(code.toUpperCase(), code);
  }

  return {
    toFrontend(raw?: string | null): FrontendLabel {
      if (!raw) return fallbackLabel;
      return codeToLabel.get(raw.trim().toUpperCase()) ?? fallbackLabel;
    },
    toBackend(raw?: string | null): BackendCode {
      if (!raw) return fallbackCode;
      return labelToCode.get(raw.trim().toUpperCase()) ?? fallbackCode;
    },
  };
}

export const residencyMapper = createEnumMapper(
  [
    ['RESIDENT', 'Resident'],
    ['RNOR', 'RNOR'],
    ['NRI', 'NRI'],
  ] as const,
  'Resident',
  'RESIDENT'
);

export const taxRegimeMapper = createEnumMapper(
  [
    ['NEW', 'new'],
    ['OLD', 'old'],
  ] as const,
  'new',
  'NEW'
);

export const investmentCategoryMapper = createEnumMapper<string, InvestmentCategory>(
  [
    ['MUTUAL_FUNDS', 'Mutual Funds'],
    ['SIPS', 'SIPs'],
    ['STOCKS', 'Stocks'],
    ['FIXED_DEPOSITS', 'Fixed Deposits'],
    ['PPF', 'PPF'],
    ['EPF', 'EPF'],
    ['NPS', 'NPS'],
    ['BONDS', 'Bonds'],
    ['GOLD', 'Gold'],
    ['OTHER_INVESTMENTS', 'Other Investments'],
  ] as const,
  'Other Investments',
  'OTHER_INVESTMENTS'
);

export const investmentTaxSectionMapper = createEnumMapper<
  string,
  NonNullable<InvestmentRecord['taxSection']>
>(
  [
    ['SECTION_80C', '80C'],
    ['SECTION_80CCD_1B', '80CCD(1B)'],
    ['NONE', 'None'],
  ] as const,
  'None',
  'NONE'
);

export const insuranceCategoryMapper = createEnumMapper<string, InsuranceCategory>(
  [
    ['HEALTH_INSURANCE', 'Health Insurance'],
    ['LIFE_INSURANCE', 'Life Insurance'],
    ['TERM_INSURANCE', 'Term Insurance'],
    ['VEHICLE_INSURANCE', 'Vehicle Insurance'],
    ['HOME_INSURANCE', 'Home Insurance'],
    ['OTHER_INSURANCE', 'Other Insurance'],
  ] as const,
  'Other Insurance',
  'OTHER_INSURANCE'
);

export const premiumFrequencyMapper = createEnumMapper<string, PremiumFrequency>(
  [
    ['ANNUAL', 'Annual'],
    ['SEMI_ANNUAL', 'Semi-Annual'],
    ['QUARTERLY', 'Quarterly'],
    ['MONTHLY', 'Monthly'],
  ] as const,
  'Annual',
  'ANNUAL'
);

export const insuranceTaxSectionMapper = createEnumMapper<
  string,
  NonNullable<InsurancePolicy['taxSection']>
>(
  [
    ['SECTION_80D_SELF', '80D (Self)'],
    ['SECTION_80D_PARENTS', '80D (Parents)'],
    ['SECTION_80C', '80C'],
    ['NONE', 'None'],
  ] as const,
  'None',
  'NONE'
);

export const assetCategoryMapper = createEnumMapper<string, AssetCategory>(
  [
    ['RESIDENTIAL_PROPERTY', 'Residential Property'],
    ['LAND', 'Land'],
    ['VEHICLES', 'Vehicles'],
    ['GOLD', 'Gold'],
    ['BANK_DEPOSITS', 'Bank Deposits'],
    ['INVESTMENTS', 'Investments'],
    ['OTHER_VALUABLES', 'Other Valuables'],
  ] as const,
  'Other Valuables',
  'OTHER_VALUABLES'
);

export const valuationMethodMapper = createEnumMapper<string, ValuationMethod>(
  [
    ['MARKET_VALUE_APPRECIATION', 'Market Value Appreciation'],
    ['MARKET_RESALE_VALUATION', 'Market Resale Valuation'],
    ['FIXED_DEPOSIT_PRINCIPAL', 'Fixed Deposit / Principal'],
  ] as const,
  'Market Value Appreciation',
  'MARKET_VALUE_APPRECIATION'
);

export const liabilityCategoryMapper = createEnumMapper<string, LiabilityCategory>(
  [
    ['HOME_LOANS', 'Home Loans'],
    ['CAR_LOANS', 'Car Loans'],
    ['PERSONAL_LOANS', 'Personal Loans'],
    ['EDUCATION_LOANS', 'Education Loans'],
    ['CREDIT_CARD_DUES', 'Credit Card Dues'],
  ] as const,
  'Home Loans',
  'HOME_LOANS'
);

export const transactionCategoryMapper = createEnumMapper<string, TransactionCategory>(
  [
    ['SALARY_CREDIT', 'Salary Credit'],
    ['BONUS_AND_INCENTIVE', 'Bonus & Incentive'],
    ['OTHER_INCOME', 'Other Income'],
    ['HOUSEHOLD_EXPENSES', 'Household Expenses'],
    ['INVESTMENTS', 'Investments'],
    ['INSURANCE', 'Insurance'],
    ['TAX_PAYMENTS', 'Tax Payments'],
    ['LOAN_REPAYMENTS', 'Loan Repayments'],
    ['SAVINGS_TRANSFER', 'Savings Transfer'],
  ] as const,
  'Household Expenses',
  'HOUSEHOLD_EXPENSES'
);

export const transactionTypeMapper = createEnumMapper<string, 'Credit' | 'Debit'>(
  [
    ['CREDIT', 'Credit'],
    ['DEBIT', 'Debit'],
  ] as const,
  'Debit',
  'DEBIT'
);

export const paymentMethodMapper = createEnumMapper<string, PaymentMethod>(
  [
    ['BANK_TRANSFER_NEFT', 'Bank Transfer (NEFT)'],
    ['UPI', 'UPI'],
    ['AUTO_DEBIT_ECS', 'Auto-Debit (ECS)'],
    ['CREDIT_CARD', 'Credit Card'],
    ['NET_BANKING', 'NetBanking'],
    ['DIRECT_PAYROLL', 'Direct Payroll'],
  ] as const,
  'UPI',
  'UPI'
);

export const transactionStatusMapper = createEnumMapper<string, TransactionStatus>(
  [
    ['COMPLETED', 'Completed'],
    ['PENDING', 'Pending'],
    ['SCHEDULED', 'Scheduled'],
  ] as const,
  'Completed',
  'COMPLETED'
);

function buildQueryString(params: Record<string, string | number | undefined>): string {
  const search = new URLSearchParams();
  for (const [k, v] of Object.entries(params)) {
    if (v !== undefined && String(v).trim() !== '') {
      search.set(k, String(v));
    }
  }
  const qs = search.toString();
  return qs ? `?${qs}` : '';
}

export async function fetchAllPages<T>(
  fetchPage: (page: number, size: number) => Promise<PagedResponse<T>>,
  pageSize = 100,
  maxPages = 50
): Promise<{ items: T[]; totalElements: number }> {
  const collected: T[] = [];
  let page = 0;
  let totalElements = 0;

  while (page < maxPages) {
    const res = await fetchPage(page, pageSize);
    if (Array.isArray(res.items)) {
      collected.push(...res.items);
    }
    totalElements = res.totalElements ?? collected.length;
    if (!res.hasNext || (res.items?.length ?? 0) === 0) {
      break;
    }
    page += 1;
  }

  return { items: collected, totalElements };
}

export interface BackendProfileDto {
  userId: string;
  email: string;
  fullName: string;
  phone: string | null;
  pan: string | null;
  dateOfBirth: string | null;
  city: string | null;
  isMetroCity: boolean;
  residencyStatus: string;
  preferredRegime: string;
  employerName: string | null;
  designation: string | null;
  employeeId: string | null;
  uan: string | null;
  employerTan: string | null;
  joiningDate: string | null;
  profileInitialized: boolean;
  updatedAt: string;
}

export function mapBackendProfile(dto: BackendProfileDto, avatarUrl = ''): UserProfile {
  return {
    fullName: dto.fullName || '',
    email: dto.email || '',
    phone: dto.phone ?? '',
    pan: dto.pan ?? '',
    dateOfBirth: dto.dateOfBirth ?? '',
    city: dto.city ?? '',
    isMetroCity: Boolean(dto.isMetroCity),
    residencyStatus: residencyMapper.toFrontend(dto.residencyStatus),
    employerName: dto.employerName ?? '',
    designation: dto.designation ?? '',
    employeeId: dto.employeeId ?? '',
    uan: dto.uan ?? '',
    employerTan: dto.employerTan ?? '',
    joiningDate: dto.joiningDate ?? '',
    avatarUrl,
    preferredRegime: taxRegimeMapper.toFrontend(dto.preferredRegime),
  };
}

export function toBackendProfileRequest(profile: UserProfile): Record<string, unknown> {
  const pan = normalizeOptionalString(profile.pan);
  const employerTan = normalizeOptionalString(profile.employerTan);
  return {
    fullName: profile.fullName.trim(),
    phone: normalizeOptionalString(profile.phone),
    pan: pan ? pan.toUpperCase() : null,
    dateOfBirth: normalizeOptionalString(profile.dateOfBirth),
    city: normalizeOptionalString(profile.city),
    isMetroCity: Boolean(profile.isMetroCity),
    residencyStatus: residencyMapper.toBackend(profile.residencyStatus),
    preferredRegime: taxRegimeMapper.toBackend(profile.preferredRegime),
    employerName: normalizeOptionalString(profile.employerName),
    designation: normalizeOptionalString(profile.designation),
    employeeId: normalizeOptionalString(profile.employeeId),
    uan: normalizeOptionalString(profile.uan),
    employerTan: employerTan ? employerTan.toUpperCase() : null,
    joiningDate: normalizeOptionalString(profile.joiningDate),
  };
}

export interface BackendInvestmentDto {
  id: string;
  name: string;
  category: string;
  investedAmount: number;
  currentValue: number;
  realizedGain: number;
  investmentDate: string;
  maturityDate: string | null;
  monthlySip: number | null;
  taxSection: string;
  notes: string | null;
}

export function mapBackendInvestment(dto: BackendInvestmentDto): InvestmentRecord {
  return {
    id: dto.id,
    name: dto.name,
    category: investmentCategoryMapper.toFrontend(dto.category),
    investedAmount: Number(dto.investedAmount ?? 0),
    currentValue: Number(dto.currentValue ?? 0),
    realizedGain: Number(dto.realizedGain ?? 0),
    investmentDate: dto.investmentDate,
    maturityDate: dto.maturityDate ?? undefined,
    monthlySip: dto.monthlySip !== null && dto.monthlySip !== undefined ? Number(dto.monthlySip) : undefined,
    taxSection: investmentTaxSectionMapper.toFrontend(dto.taxSection),
    notes: dto.notes ?? undefined,
  };
}

export function toBackendInvestmentRequest(input: Omit<InvestmentRecord, 'id'>): Record<string, unknown> {
  return {
    name: input.name.trim(),
    category: investmentCategoryMapper.toBackend(input.category),
    investedAmount: Number(input.investedAmount ?? 0),
    currentValue: Number(input.currentValue ?? 0),
    realizedGain: Number(input.realizedGain ?? 0),
    investmentDate: input.investmentDate,
    maturityDate: normalizeOptionalString(input.maturityDate),
    monthlySip:
      input.monthlySip !== undefined && input.monthlySip !== null
        ? Number(input.monthlySip)
        : null,
    taxSection: investmentTaxSectionMapper.toBackend(input.taxSection ?? 'None'),
    notes: normalizeOptionalString(input.notes),
  };
}

export interface BackendInsuranceDto {
  id: string;
  provider: string;
  policyName: string;
  policyNumber: string;
  category: string;
  coverageAmount: number;
  annualPremium: number;
  paymentFrequency: string;
  startDate: string;
  renewalDate: string;
  expiryDate: string;
  nomineeName: string;
  nomineeRelation: string;
  taxSection: string;
}

export function mapBackendInsurance(dto: BackendInsuranceDto): InsurancePolicy {
  return {
    id: dto.id,
    provider: dto.provider,
    policyName: dto.policyName,
    policyNumber: dto.policyNumber,
    category: insuranceCategoryMapper.toFrontend(dto.category),
    coverageAmount: Number(dto.coverageAmount ?? 0),
    annualPremium: Number(dto.annualPremium ?? 0),
    paymentFrequency: premiumFrequencyMapper.toFrontend(dto.paymentFrequency),
    startDate: dto.startDate,
    renewalDate: dto.renewalDate,
    expiryDate: dto.expiryDate,
    nomineeName: dto.nomineeName,
    nomineeRelation: dto.nomineeRelation,
    taxSection: insuranceTaxSectionMapper.toFrontend(dto.taxSection),
  };
}

export function toBackendInsuranceRequest(input: Omit<InsurancePolicy, 'id'>): Record<string, unknown> {
  return {
    provider: input.provider.trim(),
    policyName: input.policyName.trim(),
    policyNumber: input.policyNumber.trim(),
    category: insuranceCategoryMapper.toBackend(input.category),
    coverageAmount: Number(input.coverageAmount ?? 0),
    annualPremium: Number(input.annualPremium ?? 0),
    paymentFrequency: premiumFrequencyMapper.toBackend(input.paymentFrequency),
    startDate: input.startDate,
    renewalDate: input.renewalDate,
    expiryDate: input.expiryDate,
    nomineeName: input.nomineeName.trim(),
    nomineeRelation: (input.nomineeRelation || 'Spouse').trim(),
    taxSection: insuranceTaxSectionMapper.toBackend(input.taxSection ?? 'None'),
  };
}

export interface BackendTransactionDto {
  id: string;
  date: string;
  description: string;
  category: string;
  type: string;
  amount: number;
  paymentMethod: string;
  status: string;
  financialYear: string;
}

export function mapBackendTransaction(dto: BackendTransactionDto): TransactionRecord {
  return {
    id: dto.id,
    date: dto.date,
    description: dto.description,
    category: transactionCategoryMapper.toFrontend(dto.category),
    type: transactionTypeMapper.toFrontend(dto.type),
    amount: Number(dto.amount ?? 0),
    paymentMethod: paymentMethodMapper.toFrontend(dto.paymentMethod),
    status: transactionStatusMapper.toFrontend(dto.status),
    financialYear: (dto.financialYear as FinancialYear) || 'FY 2025-26',
  };
}

export function toBackendTransactionRequest(input: Omit<TransactionRecord, 'id'>): Record<string, unknown> {
  return {
    date: input.date,
    description: input.description.trim(),
    category: transactionCategoryMapper.toBackend(input.category),
    type: transactionTypeMapper.toBackend(input.type),
    amount: Number(input.amount ?? 0),
    paymentMethod: paymentMethodMapper.toBackend(input.paymentMethod),
    status: transactionStatusMapper.toBackend(input.status),
    financialYear: input.financialYear,
  };
}

export interface BackendAssetDto {
  id: string;
  name: string;
  category: string;
  purchaseValue: number;
  currentValue: number;
  purchaseDate: string;
  valuationMethod: string;
  locationOrInstitution: string | null;
}

export function mapBackendAsset(dto: BackendAssetDto): AssetRecord {
  return {
    id: dto.id,
    name: dto.name,
    category: assetCategoryMapper.toFrontend(dto.category),
    purchaseValue: Number(dto.purchaseValue ?? 0),
    currentValue: Number(dto.currentValue ?? 0),
    purchaseDate: dto.purchaseDate,
    valuationMethod: valuationMethodMapper.toFrontend(dto.valuationMethod),
    locationOrInstitution: dto.locationOrInstitution ?? undefined,
  };
}

export function toBackendAssetRequest(input: Omit<AssetRecord, 'id'>): Record<string, unknown> {
  return {
    name: input.name.trim(),
    category: assetCategoryMapper.toBackend(input.category),
    purchaseValue: Number(input.purchaseValue ?? 0),
    currentValue: Number(input.currentValue ?? 0),
    purchaseDate: input.purchaseDate,
    valuationMethod: valuationMethodMapper.toBackend(input.valuationMethod),
    locationOrInstitution: normalizeOptionalString(input.locationOrInstitution),
  };
}

export interface BackendLiabilityDto {
  id: string;
  name: string;
  lender: string;
  category: string;
  outstandingBalance: number;
  originalPrincipal: number;
  monthlyEmi: number;
  interestRate: number;
  remainingTenureMonths: number;
  annualInterestPaid: number | null;
}

export function mapBackendLiability(dto: BackendLiabilityDto): LiabilityRecord {
  return {
    id: dto.id,
    name: dto.name,
    lender: dto.lender,
    category: liabilityCategoryMapper.toFrontend(dto.category),
    outstandingBalance: Number(dto.outstandingBalance ?? 0),
    originalPrincipal: Number(dto.originalPrincipal ?? 0),
    monthlyEmi: Number(dto.monthlyEmi ?? 0),
    interestRate: Number(dto.interestRate ?? 0),
    remainingTenureMonths: Number(dto.remainingTenureMonths ?? 0),
    annualInterestPaid:
      dto.annualInterestPaid !== null && dto.annualInterestPaid !== undefined
        ? Number(dto.annualInterestPaid)
        : undefined,
  };
}

export function toBackendLiabilityRequest(input: Omit<LiabilityRecord, 'id'>): Record<string, unknown> {
  return {
    name: input.name.trim(),
    lender: input.lender.trim(),
    category: liabilityCategoryMapper.toBackend(input.category),
    outstandingBalance: Number(input.outstandingBalance ?? 0),
    originalPrincipal: Number(input.originalPrincipal ?? 0),
    monthlyEmi: Number(input.monthlyEmi ?? 0),
    interestRate: Number(input.interestRate ?? 0),
    remainingTenureMonths: Math.max(0, Math.round(Number(input.remainingTenureMonths ?? 0))),
    annualInterestPaid:
      input.annualInterestPaid !== undefined && input.annualInterestPaid !== null
        ? Number(input.annualInterestPaid)
        : null,
  };
}

export const backendProfileApi = {
  async get(
    token: string,
    avatarUrl = ''
  ): Promise<{ profile: UserProfile; profileInitialized: boolean; updatedAt?: string }> {
    const dto = await requestBackendJson<BackendProfileDto>('/api/v1/profile', {
      method: 'GET',
      token,
    });
    return {
      profile: mapBackendProfile(dto, avatarUrl),
      profileInitialized: Boolean(dto.profileInitialized),
      updatedAt: dto.updatedAt,
    };
  },

  async update(
    token: string,
    profile: UserProfile,
    avatarUrl = ''
  ): Promise<{ profile: UserProfile; profileInitialized: boolean; updatedAt?: string }> {
    const dto = await requestBackendJson<BackendProfileDto>('/api/v1/profile', {
      method: 'PUT',
      token,
      body: toBackendProfileRequest(profile),
    });
    return {
      profile: mapBackendProfile(dto, avatarUrl),
      profileInitialized: Boolean(dto.profileInitialized),
      updatedAt: dto.updatedAt,
    };
  },
};

function mapPaged<Dto, Domain>(
  raw: PagedResponse<Dto>,
  mapper: (dto: Dto) => Domain
): PagedResponse<Domain> {
  return {
    items: Array.isArray(raw.items) ? raw.items.map(mapper) : [],
    page: raw.page ?? 0,
    size: raw.size ?? 20,
    totalElements: raw.totalElements ?? 0,
    totalPages: raw.totalPages ?? 0,
    hasNext: Boolean(raw.hasNext),
  };
}

export const backendInvestmentsApi = {
  async listPage(
    token: string,
    params: { category?: string; page?: number; size?: number } = {}
  ): Promise<PagedResponse<InvestmentRecord>> {
    const qs = buildQueryString({
      category:
        params.category && params.category !== 'All'
          ? investmentCategoryMapper.toBackend(params.category)
          : undefined,
      page: params.page ?? 0,
      size: params.size ?? 20,
    });
    const raw = await requestBackendJson<PagedResponse<BackendInvestmentDto>>(
      `/api/v1/investments${qs}`,
      { token }
    );
    return mapPaged(raw, mapBackendInvestment);
  },

  listAll(token: string) {
    return fetchAllPages((page, size) => this.listPage(token, { page, size }));
  },

  async create(token: string, input: Omit<InvestmentRecord, 'id'>): Promise<InvestmentRecord> {
    const raw = await requestBackendJson<BackendInvestmentDto>('/api/v1/investments', {
      method: 'POST',
      token,
      body: toBackendInvestmentRequest(input),
    });
    return mapBackendInvestment(raw);
  },

  async update(
    token: string,
    id: string,
    input: Omit<InvestmentRecord, 'id'>
  ): Promise<InvestmentRecord> {
    const raw = await requestBackendJson<BackendInvestmentDto>(`/api/v1/investments/${id}`, {
      method: 'PUT',
      token,
      body: toBackendInvestmentRequest(input),
    });
    return mapBackendInvestment(raw);
  },

  async delete(token: string, id: string): Promise<void> {
    await requestBackendJson<void>(`/api/v1/investments/${id}`, {
      method: 'DELETE',
      token,
    });
  },
};

export const backendInsuranceApi = {
  async listPage(
    token: string,
    params: { category?: string; page?: number; size?: number } = {}
  ): Promise<PagedResponse<InsurancePolicy>> {
    const qs = buildQueryString({
      category:
        params.category && params.category !== 'All'
          ? insuranceCategoryMapper.toBackend(params.category)
          : undefined,
      page: params.page ?? 0,
      size: params.size ?? 20,
    });
    const raw = await requestBackendJson<PagedResponse<BackendInsuranceDto>>(
      `/api/v1/insurance${qs}`,
      { token }
    );
    return mapPaged(raw, mapBackendInsurance);
  },

  listAll(token: string) {
    return fetchAllPages((page, size) => this.listPage(token, { page, size }));
  },

  async create(token: string, input: Omit<InsurancePolicy, 'id'>): Promise<InsurancePolicy> {
    const raw = await requestBackendJson<BackendInsuranceDto>('/api/v1/insurance', {
      method: 'POST',
      token,
      body: toBackendInsuranceRequest(input),
    });
    return mapBackendInsurance(raw);
  },

  async update(
    token: string,
    id: string,
    input: Omit<InsurancePolicy, 'id'>
  ): Promise<InsurancePolicy> {
    const raw = await requestBackendJson<BackendInsuranceDto>(`/api/v1/insurance/${id}`, {
      method: 'PUT',
      token,
      body: toBackendInsuranceRequest(input),
    });
    return mapBackendInsurance(raw);
  },

  async delete(token: string, id: string): Promise<void> {
    await requestBackendJson<void>(`/api/v1/insurance/${id}`, {
      method: 'DELETE',
      token,
    });
  },
};

export const backendTransactionsApi = {
  async listPage(
    token: string,
    params: {
      category?: string;
      type?: string;
      financialYear?: string;
      query?: string;
      sortBy?: 'date' | 'amount';
      sortDir?: 'asc' | 'desc';
      page?: number;
      size?: number;
    } = {}
  ): Promise<PagedResponse<TransactionRecord>> {
    const qs = buildQueryString({
      category:
        params.category && params.category !== 'All'
          ? transactionCategoryMapper.toBackend(params.category)
          : undefined,
      type:
        params.type && params.type !== 'All'
          ? transactionTypeMapper.toBackend(params.type)
          : undefined,
      financialYear: params.financialYear,
      query: params.query?.trim() || undefined,
      sortBy: params.sortBy ?? 'date',
      sortDir: params.sortDir ?? 'desc',
      page: params.page ?? 0,
      size: params.size ?? 20,
    });
    const raw = await requestBackendJson<PagedResponse<BackendTransactionDto>>(
      `/api/v1/transactions${qs}`,
      { token }
    );
    return mapPaged(raw, mapBackendTransaction);
  },

  listAll(token: string, params: { financialYear?: string } = {}) {
    return fetchAllPages((page, size) =>
      this.listPage(token, { ...params, page, size, sortBy: 'date', sortDir: 'desc' })
    );
  },

  async create(token: string, input: Omit<TransactionRecord, 'id'>): Promise<TransactionRecord> {
    const raw = await requestBackendJson<BackendTransactionDto>('/api/v1/transactions', {
      method: 'POST',
      token,
      body: toBackendTransactionRequest(input),
    });
    return mapBackendTransaction(raw);
  },

  async update(
    token: string,
    id: string,
    input: Omit<TransactionRecord, 'id'>
  ): Promise<TransactionRecord> {
    const raw = await requestBackendJson<BackendTransactionDto>(`/api/v1/transactions/${id}`, {
      method: 'PUT',
      token,
      body: toBackendTransactionRequest(input),
    });
    return mapBackendTransaction(raw);
  },

  async delete(token: string, id: string): Promise<void> {
    await requestBackendJson<void>(`/api/v1/transactions/${id}`, {
      method: 'DELETE',
      token,
    });
  },
};

export const backendAssetsApi = {
  async listPage(
    token: string,
    params: { page?: number; size?: number } = {}
  ): Promise<PagedResponse<AssetRecord>> {
    const qs = buildQueryString({
      page: params.page ?? 0,
      size: params.size ?? 20,
    });
    const raw = await requestBackendJson<PagedResponse<BackendAssetDto>>(`/api/v1/assets${qs}`, {
      token,
    });
    return mapPaged(raw, mapBackendAsset);
  },

  listAll(token: string) {
    return fetchAllPages((page, size) => this.listPage(token, { page, size }));
  },

  async create(token: string, input: Omit<AssetRecord, 'id'>): Promise<AssetRecord> {
    const raw = await requestBackendJson<BackendAssetDto>('/api/v1/assets', {
      method: 'POST',
      token,
      body: toBackendAssetRequest(input),
    });
    return mapBackendAsset(raw);
  },

  async update(token: string, id: string, input: Omit<AssetRecord, 'id'>): Promise<AssetRecord> {
    const raw = await requestBackendJson<BackendAssetDto>(`/api/v1/assets/${id}`, {
      method: 'PUT',
      token,
      body: toBackendAssetRequest(input),
    });
    return mapBackendAsset(raw);
  },

  async delete(token: string, id: string): Promise<void> {
    await requestBackendJson<void>(`/api/v1/assets/${id}`, {
      method: 'DELETE',
      token,
    });
  },
};

export const backendLiabilitiesApi = {
  async listPage(
    token: string,
    params: { page?: number; size?: number } = {}
  ): Promise<PagedResponse<LiabilityRecord>> {
    const qs = buildQueryString({
      page: params.page ?? 0,
      size: params.size ?? 20,
    });
    const raw = await requestBackendJson<PagedResponse<BackendLiabilityDto>>(
      `/api/v1/liabilities${qs}`,
      { token }
    );
    return mapPaged(raw, mapBackendLiability);
  },

  listAll(token: string) {
    return fetchAllPages((page, size) => this.listPage(token, { page, size }));
  },

  async create(token: string, input: Omit<LiabilityRecord, 'id'>): Promise<LiabilityRecord> {
    const raw = await requestBackendJson<BackendLiabilityDto>('/api/v1/liabilities', {
      method: 'POST',
      token,
      body: toBackendLiabilityRequest(input),
    });
    return mapBackendLiability(raw);
  },

  async update(
    token: string,
    id: string,
    input: Omit<LiabilityRecord, 'id'>
  ): Promise<LiabilityRecord> {
    const raw = await requestBackendJson<BackendLiabilityDto>(`/api/v1/liabilities/${id}`, {
      method: 'PUT',
      token,
      body: toBackendLiabilityRequest(input),
    });
    return mapBackendLiability(raw);
  },

  async delete(token: string, id: string): Promise<void> {
    await requestBackendJson<void>(`/api/v1/liabilities/${id}`, {
      method: 'DELETE',
      token,
    });
  },
};

// ===========================================================================
// ORGANIZATIONS, CONSENTS & TAX INPUTS (INDIVIDUAL / GIG / CORPORATE)
// ===========================================================================

export type ConsentPurposeCode =
  | 'CORPORATE_RECONCILIATION'
  | 'PERSONAL_TAX_ADVISORY'
  | 'GIG_TAX_PROCESSING'
  | 'AI_FINANCIAL_CONTEXT';

export type OrganizationRoleCode = 'OWNER' | 'ADMIN' | 'MEMBER';

export interface OrganizationDto {
  id: string;
  name: string;
  gstin: string | null;
  pan: string | null;
  tan: string | null;
  status: string;
  myRole: OrganizationRoleCode;
  createdAt: string;
}

export interface ConsentDto {
  id: string;
  scope: 'USER' | 'ORGANIZATION';
  subjectUserId: string | null;
  subjectOrganizationId: string | null;
  purpose: ConsentPurposeCode;
  status: 'GRANTED' | 'REVOKED';
  policyVersion: string;
  grantedBy: string | null;
  grantedAt: string | null;
  revokedBy: string | null;
  revokedAt: string | null;
  createdAt: string;
  updatedAt: string;
}

export const backendOrganizationsApi = {
  listMine(token: string): Promise<OrganizationDto[]> {
    return requestBackendJson('/api/v1/organizations', { token });
  },

  create(
    token: string,
    params: { name: string; gstin?: string | null; pan?: string | null; tan?: string | null }
  ): Promise<OrganizationDto> {
    const gstin = normalizeOptionalString(params.gstin);
    const pan = normalizeOptionalString(params.pan);
    const tan = normalizeOptionalString(params.tan);
    return requestBackendJson('/api/v1/organizations', {
      method: 'POST',
      token,
      body: {
        name: params.name.trim(),
        gstin: gstin ? gstin.toUpperCase() : null,
        pan: pan ? pan.toUpperCase() : null,
        tan: tan ? tan.toUpperCase() : null,
      },
    });
  },
};

export const backendConsentsApi = {
  listMyConsents(token: string): Promise<ConsentDto[]> {
    return requestBackendJson('/api/v1/consents/me', { token });
  },

  grantMyConsent(
    token: string,
    purpose: ConsentPurposeCode,
    note?: string
  ): Promise<ConsentDto> {
    return requestBackendJson('/api/v1/consents/me', {
      method: 'POST',
      token,
      body: {
        purpose,
        policyVersion: 'v1',
        note: normalizeOptionalString(note),
      },
    });
  },

  revokeMyConsent(
    token: string,
    purpose: ConsentPurposeCode,
    reason?: string
  ): Promise<ConsentDto> {
    return requestBackendJson('/api/v1/consents/me/revoke', {
      method: 'POST',
      token,
      body: {
        purpose,
        reason: normalizeOptionalString(reason),
      },
    });
  },

  listOrganizationConsents(token: string, organizationId: string): Promise<ConsentDto[]> {
    return requestBackendJson(`/api/v1/organizations/${organizationId}/consents`, { token });
  },

  grantOrganizationConsent(
    token: string,
    organizationId: string,
    purpose: ConsentPurposeCode,
    note?: string
  ): Promise<ConsentDto> {
    return requestBackendJson(`/api/v1/organizations/${organizationId}/consents`, {
      method: 'POST',
      token,
      body: {
        purpose,
        policyVersion: 'v1',
        note: normalizeOptionalString(note),
      },
    });
  },

  revokeOrganizationConsent(
    token: string,
    organizationId: string,
    purpose: ConsentPurposeCode,
    reason?: string
  ): Promise<ConsentDto> {
    return requestBackendJson(`/api/v1/organizations/${organizationId}/consents/revoke`, {
      method: 'POST',
      token,
      body: {
        purpose,
        reason: normalizeOptionalString(reason),
      },
    });
  },
};

export const presumptiveSchemeMapper = createEnumMapper<string, GigProfileData['presumptiveScheme']>(
  [
    ['SEC_44ADA', '44ADA'],
    ['SEC_44AD', '44AD'],
    ['REGULAR', 'regular'],
  ] as const,
  '44ADA',
  'SEC_44ADA'
);

export const gigStreamTypeMapper = createEnumMapper<string, GigIncomeStream['streamType']>(
  [
    ['FREELANCE_RETAINER', 'Freelance Retainer'],
    ['GIG_PLATFORM', 'Gig Platform'],
    ['CONSULTING_PROJECT', 'Consulting Project'],
    ['CREATOR_ROYALTY', 'Creator / Royalty'],
  ] as const,
  'Freelance Retainer',
  'FREELANCE_RETAINER'
);

export const gigTdsSectionMapper = createEnumMapper<string, GigIncomeStream['tdsSection']>(
  [
    ['SEC_194J', '194J'],
    ['SEC_194C', '194C'],
    ['SEC_194O', '194O'],
    ['NONE_OR_EXPORT', 'None / Export'],
  ] as const,
  '194J',
  'SEC_194J'
);

export const corporateTaxSectionMapper = createEnumMapper<string, CorporateData['taxSection']>(
  [
    ['SEC_115BAA', '115BAA'],
    ['STANDARD_25', 'standard25'],
    ['STANDARD_30', 'standard30'],
  ] as const,
  '115BAA',
  'SEC_115BAA'
);

export const gstFiledStatusMapper = createEnumMapper<string, CorporateGstQuarter['filedStatus']>(
  [
    ['FILED_GSTR_3B', 'Filed (GSTR-3B)'],
    ['DUE_NEXT_MONTH', 'Due Next Month'],
    ['RECONCILING', 'Reconciling'],
  ] as const,
  'Reconciling',
  'RECONCILING'
);

export const gstQuarterCodeMapper = createEnumMapper<
  'Q1' | 'Q2' | 'Q3' | 'Q4',
  string
>(
  [
    ['Q1', 'Q1 (Apr–Jun)'],
    ['Q2', 'Q2 (Jul–Sep)'],
    ['Q3', 'Q3 (Oct–Dec)'],
    ['Q4', 'Q4 (Jan–Mar Est.)'],
  ] as const,
  'Q1 (Apr–Jun)',
  'Q1'
);

export function normalizeQuarterCodeForBackend(raw: string): 'Q1' | 'Q2' | 'Q3' | 'Q4' {
  const upper = raw.trim().toUpperCase();
  if (upper.startsWith('Q2')) return 'Q2';
  if (upper.startsWith('Q3')) return 'Q3';
  if (upper.startsWith('Q4')) return 'Q4';
  return 'Q1';
}

export interface BackendSalaryStructureDto {
  id: string;
  financialYear: string;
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

export function mapBackendSalaryStructure(dto: BackendSalaryStructureDto): SalaryStructure {
  return {
    basicMonthly: Number(dto.basicMonthly ?? 0),
    hraMonthly: Number(dto.hraMonthly ?? 0),
    specialAllowanceMonthly: Number(dto.specialAllowanceMonthly ?? 0),
    ltaMonthly: Number(dto.ltaMonthly ?? 0),
    annualBonus: Number(dto.annualBonus ?? 0),
    otherAnnualIncome: Number(dto.otherAnnualIncome ?? 0),
    employeePfMonthly: Number(dto.employeePfMonthly ?? 0),
    employerPfMonthly: Number(dto.employerPfMonthly ?? 0),
    professionalTaxMonthly: Number(dto.professionalTaxMonthly ?? 0),
    monthlyTds: Number(dto.monthlyTds ?? 0),
    monthlyRentPaid: Number(dto.monthlyRentPaid ?? 0),
    ltaClaimedAnnual: Number(dto.ltaClaimedAnnual ?? 0),
    previousYearCtc: Number(dto.previousYearCtc ?? 0),
    previousMonthNetSalary: Number(dto.previousMonthNetSalary ?? 0),
  };
}

export function toBackendSalaryStructureRequest(
  financialYear: string,
  input: SalaryStructure
): Record<string, unknown> {
  return {
    financialYear,
    basicMonthly: Number(input.basicMonthly ?? 0),
    hraMonthly: Number(input.hraMonthly ?? 0),
    specialAllowanceMonthly: Number(input.specialAllowanceMonthly ?? 0),
    ltaMonthly: Number(input.ltaMonthly ?? 0),
    annualBonus: Number(input.annualBonus ?? 0),
    otherAnnualIncome: Number(input.otherAnnualIncome ?? 0),
    employeePfMonthly: Number(input.employeePfMonthly ?? 0),
    employerPfMonthly: Number(input.employerPfMonthly ?? 0),
    professionalTaxMonthly: Number(input.professionalTaxMonthly ?? 0),
    monthlyTds: Number(input.monthlyTds ?? 0),
    monthlyRentPaid: Number(input.monthlyRentPaid ?? 0),
    ltaClaimedAnnual: Number(input.ltaClaimedAnnual ?? 0),
    previousYearCtc: Number(input.previousYearCtc ?? 0),
    previousMonthNetSalary: Number(input.previousMonthNetSalary ?? 0),
  };
}

export interface BackendTaxDeductionsDto {
  id: string;
  financialYear: string;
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

export function mapBackendTaxDeductions(dto: BackendTaxDeductionsDto): TaxDeductionsInput {
  return {
    section80C: Number(dto.section80C ?? 0),
    section80DSelf: Number(dto.section80DSelf ?? 0),
    section80DParents: Number(dto.section80DParents ?? 0),
    parentsAreSeniorCitizens: Boolean(dto.parentsAreSeniorCitizens),
    section80CCD1B: Number(dto.section80CCD1B ?? 0),
    homeLoanInterest24b: Number(dto.homeLoanInterest24b ?? 0),
    otherDeductions80TTA_80G: Number(dto.otherDeductions80TTA_80G ?? 0),
    advanceTaxPaid: Number(dto.advanceTaxPaid ?? 0),
    selfAssessmentTaxPaid: Number(dto.selfAssessmentTaxPaid ?? 0),
  };
}

export function toBackendTaxDeductionsRequest(
  financialYear: string,
  input: TaxDeductionsInput
): Record<string, unknown> {
  return {
    financialYear,
    section80C: Number(input.section80C ?? 0),
    section80DSelf: Number(input.section80DSelf ?? 0),
    section80DParents: Number(input.section80DParents ?? 0),
    parentsAreSeniorCitizens: Boolean(input.parentsAreSeniorCitizens),
    section80CCD1B: Number(input.section80CCD1B ?? 0),
    homeLoanInterest24b: Number(input.homeLoanInterest24b ?? 0),
    otherDeductions80TTA_80G: Number(input.otherDeductions80TTA_80G ?? 0),
    advanceTaxPaid: Number(input.advanceTaxPaid ?? 0),
    selfAssessmentTaxPaid: Number(input.selfAssessmentTaxPaid ?? 0),
  };
}

export const backendIndividualTaxInputsApi = {
  async getSalary(token: string, financialYear: string): Promise<SalaryStructure> {
    const qs = buildQueryString({ financialYear });
    const dto = await requestBackendJson<BackendSalaryStructureDto>(
      `/api/v1/tax-inputs/individual/salary${qs}`,
      { token }
    );
    return mapBackendSalaryStructure(dto);
  },

  async upsertSalary(
    token: string,
    financialYear: string,
    input: SalaryStructure
  ): Promise<SalaryStructure> {
    const dto = await requestBackendJson<BackendSalaryStructureDto>(
      '/api/v1/tax-inputs/individual/salary',
      {
        method: 'PUT',
        token,
        body: toBackendSalaryStructureRequest(financialYear, input),
      }
    );
    return mapBackendSalaryStructure(dto);
  },

  async getDeductions(token: string, financialYear: string): Promise<TaxDeductionsInput> {
    const qs = buildQueryString({ financialYear });
    const dto = await requestBackendJson<BackendTaxDeductionsDto>(
      `/api/v1/tax-inputs/individual/deductions${qs}`,
      { token }
    );
    return mapBackendTaxDeductions(dto);
  },

  async upsertDeductions(
    token: string,
    financialYear: string,
    input: TaxDeductionsInput
  ): Promise<TaxDeductionsInput> {
    const dto = await requestBackendJson<BackendTaxDeductionsDto>(
      '/api/v1/tax-inputs/individual/deductions',
      {
        method: 'PUT',
        token,
        body: toBackendTaxDeductionsRequest(financialYear, input),
      }
    );
    return mapBackendTaxDeductions(dto);
  },
};

export interface BackendGigProfileDto {
  id: string;
  financialYear: string;
  professionTitle: string;
  presumptiveScheme: string;
  gstRegistered: boolean;
  gstThreshold: number;
  quarterlyAdvancePaid: {
    q1Jun: number;
    q2Sep: number;
    q3Dec: number;
    q4Mar: number;
  };
}

export type GigProfileCore = Omit<GigProfileData, 'streams' | 'expenses'>;

export function mapBackendGigProfile(dto: BackendGigProfileDto): GigProfileCore {
  return {
    professionTitle: dto.professionTitle || '',
    presumptiveScheme: presumptiveSchemeMapper.toFrontend(dto.presumptiveScheme),
    gstRegistered: Boolean(dto.gstRegistered),
    gstThreshold: Number(dto.gstThreshold ?? 20_00_000),
    quarterlyAdvancePaid: {
      q1Jun: Number(dto.quarterlyAdvancePaid?.q1Jun ?? 0),
      q2Sep: Number(dto.quarterlyAdvancePaid?.q2Sep ?? 0),
      q3Dec: Number(dto.quarterlyAdvancePaid?.q3Dec ?? 0),
      q4Mar: Number(dto.quarterlyAdvancePaid?.q4Mar ?? 0),
    },
  };
}

export function toBackendGigProfileRequest(
  financialYear: string,
  input: GigProfileCore
): Record<string, unknown> {
  return {
    financialYear,
    professionTitle: input.professionTitle.trim(),
    presumptiveScheme: presumptiveSchemeMapper.toBackend(input.presumptiveScheme),
    gstRegistered: Boolean(input.gstRegistered),
    gstThreshold: Number(input.gstThreshold ?? 20_00_000),
    quarterlyAdvancePaid: {
      q1Jun: Number(input.quarterlyAdvancePaid?.q1Jun ?? 0),
      q2Sep: Number(input.quarterlyAdvancePaid?.q2Sep ?? 0),
      q3Dec: Number(input.quarterlyAdvancePaid?.q3Dec ?? 0),
      q4Mar: Number(input.quarterlyAdvancePaid?.q4Mar ?? 0),
    },
  };
}

export interface BackendGigStreamDto {
  id: string;
  financialYear: string;
  clientOrPlatform: string;
  streamType: string;
  monthlyAvgPayout: number;
  ytdReceived: number;
  tdsDeductedRate: number;
  tdsSection: string;
  gstApplicable: boolean;
}

export function mapBackendGigStream(dto: BackendGigStreamDto): GigIncomeStream {
  return {
    id: dto.id,
    clientOrPlatform: dto.clientOrPlatform,
    streamType: gigStreamTypeMapper.toFrontend(dto.streamType),
    monthlyAvgPayout: Number(dto.monthlyAvgPayout ?? 0),
    ytdReceived: Number(dto.ytdReceived ?? 0),
    tdsDeductedRate: Number(dto.tdsDeductedRate ?? 0),
    tdsSection: gigTdsSectionMapper.toFrontend(dto.tdsSection),
    gstApplicable: Boolean(dto.gstApplicable),
  };
}

export function toBackendGigStreamRequest(
  financialYear: string,
  input: Omit<GigIncomeStream, 'id'>
): Record<string, unknown> {
  return {
    financialYear,
    clientOrPlatform: input.clientOrPlatform.trim(),
    streamType: gigStreamTypeMapper.toBackend(input.streamType),
    monthlyAvgPayout: Number(input.monthlyAvgPayout ?? 0),
    ytdReceived: Number(input.ytdReceived ?? 0),
    tdsDeductedRate: Number(input.tdsDeductedRate ?? 0),
    tdsSection: gigTdsSectionMapper.toBackend(input.tdsSection),
    gstApplicable: Boolean(input.gstApplicable),
  };
}

export interface BackendGigExpenseDto {
  id: string;
  financialYear: string;
  category: string;
  description: string;
  annualAmount: number;
  deductiblePercent: number;
}

export function mapBackendGigExpense(dto: BackendGigExpenseDto): GigExpenseRecord {
  return {
    id: dto.id,
    category: dto.category,
    description: dto.description,
    annualAmount: Number(dto.annualAmount ?? 0),
    deductiblePercent: Number(dto.deductiblePercent ?? 0),
  };
}

export function toBackendGigExpenseRequest(
  financialYear: string,
  input: Omit<GigExpenseRecord, 'id'>
): Record<string, unknown> {
  return {
    financialYear,
    category: input.category.trim(),
    description: input.description.trim(),
    annualAmount: Number(input.annualAmount ?? 0),
    deductiblePercent: Number(input.deductiblePercent ?? 0),
  };
}

export const backendGigTaxInputsApi = {
  async getProfile(token: string, financialYear: string): Promise<GigProfileCore> {
    const qs = buildQueryString({ financialYear });
    const dto = await requestBackendJson<BackendGigProfileDto>(
      `/api/v1/tax-inputs/gig/profile${qs}`,
      { token }
    );
    return mapBackendGigProfile(dto);
  },

  async upsertProfile(
    token: string,
    financialYear: string,
    input: GigProfileCore
  ): Promise<GigProfileCore> {
    const dto = await requestBackendJson<BackendGigProfileDto>('/api/v1/tax-inputs/gig/profile', {
      method: 'PUT',
      token,
      body: toBackendGigProfileRequest(financialYear, input),
    });
    return mapBackendGigProfile(dto);
  },

  async listStreamsPage(
    token: string,
    params: { financialYear: string; page?: number; size?: number }
  ): Promise<PagedResponse<GigIncomeStream>> {
    const qs = buildQueryString({
      financialYear: params.financialYear,
      page: params.page ?? 0,
      size: params.size ?? 20,
    });
    const raw = await requestBackendJson<PagedResponse<BackendGigStreamDto>>(
      `/api/v1/tax-inputs/gig/streams${qs}`,
      { token }
    );
    return mapPaged(raw, mapBackendGigStream);
  },

  listAllStreams(token: string, financialYear: string) {
    return fetchAllPages((page, size) => this.listStreamsPage(token, { financialYear, page, size }));
  },

  async createStream(
    token: string,
    financialYear: string,
    input: Omit<GigIncomeStream, 'id'>
  ): Promise<GigIncomeStream> {
    const dto = await requestBackendJson<BackendGigStreamDto>('/api/v1/tax-inputs/gig/streams', {
      method: 'POST',
      token,
      body: toBackendGigStreamRequest(financialYear, input),
    });
    return mapBackendGigStream(dto);
  },

  async updateStream(
    token: string,
    id: string,
    financialYear: string,
    input: Omit<GigIncomeStream, 'id'>
  ): Promise<GigIncomeStream> {
    const dto = await requestBackendJson<BackendGigStreamDto>(
      `/api/v1/tax-inputs/gig/streams/${id}`,
      {
        method: 'PUT',
        token,
        body: toBackendGigStreamRequest(financialYear, input),
      }
    );
    return mapBackendGigStream(dto);
  },

  async deleteStream(token: string, id: string): Promise<void> {
    await requestBackendJson<void>(`/api/v1/tax-inputs/gig/streams/${id}`, {
      method: 'DELETE',
      token,
    });
  },

  async listExpensesPage(
    token: string,
    params: { financialYear: string; page?: number; size?: number }
  ): Promise<PagedResponse<GigExpenseRecord>> {
    const qs = buildQueryString({
      financialYear: params.financialYear,
      page: params.page ?? 0,
      size: params.size ?? 20,
    });
    const raw = await requestBackendJson<PagedResponse<BackendGigExpenseDto>>(
      `/api/v1/tax-inputs/gig/expenses${qs}`,
      { token }
    );
    return mapPaged(raw, mapBackendGigExpense);
  },

  listAllExpenses(token: string, financialYear: string) {
    return fetchAllPages((page, size) =>
      this.listExpensesPage(token, { financialYear, page, size })
    );
  },

  async createExpense(
    token: string,
    financialYear: string,
    input: Omit<GigExpenseRecord, 'id'>
  ): Promise<GigExpenseRecord> {
    const dto = await requestBackendJson<BackendGigExpenseDto>('/api/v1/tax-inputs/gig/expenses', {
      method: 'POST',
      token,
      body: toBackendGigExpenseRequest(financialYear, input),
    });
    return mapBackendGigExpense(dto);
  },

  async updateExpense(
    token: string,
    id: string,
    financialYear: string,
    input: Omit<GigExpenseRecord, 'id'>
  ): Promise<GigExpenseRecord> {
    const dto = await requestBackendJson<BackendGigExpenseDto>(
      `/api/v1/tax-inputs/gig/expenses/${id}`,
      {
        method: 'PUT',
        token,
        body: toBackendGigExpenseRequest(financialYear, input),
      }
    );
    return mapBackendGigExpense(dto);
  },

  async deleteExpense(token: string, id: string): Promise<void> {
    await requestBackendJson<void>(`/api/v1/tax-inputs/gig/expenses/${id}`, {
      method: 'DELETE',
      token,
    });
  },
};

export interface BackendCorporateSummaryDto {
  id: string;
  organizationId: string;
  financialYear: string;
  companyName: string;
  cin: string | null;
  gstin: string | null;
  tan: string | null;
  incorporationDate: string | null;
  taxSection: string;
  annualGrossRevenue: number;
  annualOperatingExpenses: number;
  annualDepreciationITAct: number;
  annualInterestExpense: number;
  previousYearRevenue: number;
  advanceTaxPaidCorporate: number;
  tdsReceivable26AS: number;
}

export type CorporateSummaryCore = Omit<CorporateData, 'departments' | 'gstQuarters'>;

export function mapBackendCorporateSummary(dto: BackendCorporateSummaryDto): CorporateSummaryCore {
  return {
    companyName: dto.companyName || '',
    cin: dto.cin ?? '',
    gstin: dto.gstin ?? '',
    tan: dto.tan ?? '',
    incorporationDate: dto.incorporationDate ?? '',
    taxSection: corporateTaxSectionMapper.toFrontend(dto.taxSection),
    annualGrossRevenue: Number(dto.annualGrossRevenue ?? 0),
    annualOperatingExpenses: Number(dto.annualOperatingExpenses ?? 0),
    annualDepreciationITAct: Number(dto.annualDepreciationITAct ?? 0),
    annualInterestExpense: Number(dto.annualInterestExpense ?? 0),
    previousYearRevenue: Number(dto.previousYearRevenue ?? 0),
    advanceTaxPaidCorporate: Number(dto.advanceTaxPaidCorporate ?? 0),
    tdsReceivable26AS: Number(dto.tdsReceivable26AS ?? 0),
  };
}

export function toBackendCorporateSummaryRequest(
  financialYear: string,
  input: CorporateSummaryCore
): Record<string, unknown> {
  const cin = normalizeOptionalString(input.cin);
  const gstin = normalizeOptionalString(input.gstin);
  const tan = normalizeOptionalString(input.tan);
  return {
    financialYear,
    companyName: input.companyName.trim(),
    cin: cin ? cin.toUpperCase() : null,
    gstin: gstin ? gstin.toUpperCase() : null,
    tan: tan ? tan.toUpperCase() : null,
    incorporationDate: normalizeOptionalString(input.incorporationDate),
    taxSection: corporateTaxSectionMapper.toBackend(input.taxSection),
    annualGrossRevenue: Number(input.annualGrossRevenue ?? 0),
    annualOperatingExpenses: Number(input.annualOperatingExpenses ?? 0),
    annualDepreciationITAct: Number(input.annualDepreciationITAct ?? 0),
    annualInterestExpense: Number(input.annualInterestExpense ?? 0),
    previousYearRevenue: Number(input.previousYearRevenue ?? 0),
    advanceTaxPaidCorporate: Number(input.advanceTaxPaidCorporate ?? 0),
    tdsReceivable26AS: Number(input.tdsReceivable26AS ?? 0),
  };
}

export interface BackendCorporateDepartmentDto {
  id: string;
  organizationId: string;
  financialYear: string;
  department: string;
  headcount: number;
  monthlyGrossPayroll: number;
  monthlyTds192: number;
  monthlyEmployerPf: number;
}

export function mapBackendCorporateDepartment(
  dto: BackendCorporateDepartmentDto
): CorporateDepartmentPayroll {
  return {
    id: dto.id,
    department: dto.department,
    headcount: Number(dto.headcount ?? 0),
    monthlyGrossPayroll: Number(dto.monthlyGrossPayroll ?? 0),
    monthlyTds192: Number(dto.monthlyTds192 ?? 0),
    monthlyEmployerPf: Number(dto.monthlyEmployerPf ?? 0),
  };
}

export function toBackendCorporateDepartmentRequest(
  financialYear: string,
  input: Omit<CorporateDepartmentPayroll, 'id'>
): Record<string, unknown> {
  return {
    financialYear,
    department: input.department.trim(),
    headcount: Math.max(0, Math.round(Number(input.headcount ?? 0))),
    monthlyGrossPayroll: Number(input.monthlyGrossPayroll ?? 0),
    monthlyTds192: Number(input.monthlyTds192 ?? 0),
    monthlyEmployerPf: Number(input.monthlyEmployerPf ?? 0),
  };
}

export interface BackendCorporateGstQuarterDto {
  id: string;
  organizationId: string;
  financialYear: string;
  quarter: 'Q1' | 'Q2' | 'Q3' | 'Q4';
  quarterLabel?: string;
  outputGst: number;
  inputTaxCredit: number;
  filedStatus: string;
}

export function mapBackendCorporateGstQuarter(
  dto: BackendCorporateGstQuarterDto
): CorporateGstQuarter {
  return {
    quarter: dto.quarterLabel || gstQuarterCodeMapper.toFrontend(dto.quarter),
    outputGst: Number(dto.outputGst ?? 0),
    inputTaxCredit: Number(dto.inputTaxCredit ?? 0),
    filedStatus: gstFiledStatusMapper.toFrontend(dto.filedStatus),
  };
}

export function toBackendCorporateGstQuarterRequest(
  financialYear: string,
  input: CorporateGstQuarter
): Record<string, unknown> {
  return {
    financialYear,
    quarter: normalizeQuarterCodeForBackend(input.quarter),
    outputGst: Number(input.outputGst ?? 0),
    inputTaxCredit: Number(input.inputTaxCredit ?? 0),
    filedStatus: gstFiledStatusMapper.toBackend(input.filedStatus),
  };
}

export const backendCorporateTaxInputsApi = {
  async getSummary(
    token: string,
    organizationId: string,
    financialYear: string
  ): Promise<CorporateSummaryCore> {
    const qs = buildQueryString({ financialYear });
    const dto = await requestBackendJson<BackendCorporateSummaryDto>(
      `/api/v1/organizations/${organizationId}/tax-inputs/summary${qs}`,
      { token }
    );
    return mapBackendCorporateSummary(dto);
  },

  async upsertSummary(
    token: string,
    organizationId: string,
    financialYear: string,
    input: CorporateSummaryCore
  ): Promise<CorporateSummaryCore> {
    const dto = await requestBackendJson<BackendCorporateSummaryDto>(
      `/api/v1/organizations/${organizationId}/tax-inputs/summary`,
      {
        method: 'PUT',
        token,
        body: toBackendCorporateSummaryRequest(financialYear, input),
      }
    );
    return mapBackendCorporateSummary(dto);
  },

  async listDepartmentsPage(
    token: string,
    organizationId: string,
    params: { financialYear: string; page?: number; size?: number }
  ): Promise<PagedResponse<CorporateDepartmentPayroll>> {
    const qs = buildQueryString({
      financialYear: params.financialYear,
      page: params.page ?? 0,
      size: params.size ?? 20,
    });
    const raw = await requestBackendJson<PagedResponse<BackendCorporateDepartmentDto>>(
      `/api/v1/organizations/${organizationId}/tax-inputs/departments${qs}`,
      { token }
    );
    return mapPaged(raw, mapBackendCorporateDepartment);
  },

  listAllDepartments(token: string, organizationId: string, financialYear: string) {
    return fetchAllPages((page, size) =>
      this.listDepartmentsPage(token, organizationId, { financialYear, page, size })
    );
  },

  async createDepartment(
    token: string,
    organizationId: string,
    financialYear: string,
    input: Omit<CorporateDepartmentPayroll, 'id'>
  ): Promise<CorporateDepartmentPayroll> {
    const dto = await requestBackendJson<BackendCorporateDepartmentDto>(
      `/api/v1/organizations/${organizationId}/tax-inputs/departments`,
      {
        method: 'POST',
        token,
        body: toBackendCorporateDepartmentRequest(financialYear, input),
      }
    );
    return mapBackendCorporateDepartment(dto);
  },

  async updateDepartment(
    token: string,
    organizationId: string,
    departmentId: string,
    financialYear: string,
    input: Omit<CorporateDepartmentPayroll, 'id'>
  ): Promise<CorporateDepartmentPayroll> {
    const dto = await requestBackendJson<BackendCorporateDepartmentDto>(
      `/api/v1/organizations/${organizationId}/tax-inputs/departments/${departmentId}`,
      {
        method: 'PUT',
        token,
        body: toBackendCorporateDepartmentRequest(financialYear, input),
      }
    );
    return mapBackendCorporateDepartment(dto);
  },

  async deleteDepartment(
    token: string,
    organizationId: string,
    departmentId: string
  ): Promise<void> {
    await requestBackendJson<void>(
      `/api/v1/organizations/${organizationId}/tax-inputs/departments/${departmentId}`,
      {
        method: 'DELETE',
        token,
      }
    );
  },

  async listGstQuarters(
    token: string,
    organizationId: string,
    financialYear: string
  ): Promise<CorporateGstQuarter[]> {
    const qs = buildQueryString({ financialYear });
    const list = await requestBackendJson<BackendCorporateGstQuarterDto[]>(
      `/api/v1/organizations/${organizationId}/tax-inputs/gst-quarters${qs}`,
      { token }
    );
    return Array.isArray(list) ? list.map(mapBackendCorporateGstQuarter) : [];
  },

  async upsertGstQuarter(
    token: string,
    organizationId: string,
    financialYear: string,
    input: CorporateGstQuarter
  ): Promise<CorporateGstQuarter> {
    const dto = await requestBackendJson<BackendCorporateGstQuarterDto>(
      `/api/v1/organizations/${organizationId}/tax-inputs/gst-quarters`,
      {
        method: 'PUT',
        token,
        body: toBackendCorporateGstQuarterRequest(financialYear, input),
      }
    );
    return mapBackendCorporateGstQuarter(dto);
  },
};

export interface RuleMetadataDto {
  engine: string;
  ruleVersion: string;
  financialYear: string;
  assessmentYear: string;
  engineSource: string;
  advisoryDisclaimer: string;
}

export interface CalculationEnvelopeDto<T> {
  metadata: RuleMetadataDto;
  calculation: T;
}

export interface SalarySummaryDto {
  grossMonthlySalary: number;
  annualFixedSalary: number;
  annualEmployerPf: number;
  annualCtc: number;
  grossAnnualIncome: number;
  monthlyDeductions: number;
  monthlyTakeHome: number;
}

export interface IndividualCalculationOutputDto {
  salarySummary: SalarySummaryDto;
  comparison: TaxComparisonResult;
}

export interface AiStatusDto {
  enabled: boolean;
  mode: 'LIVE_OLLAMA' | 'FALLBACK_ONLY' | string;
  provider: string;
  baseUrl: string;
  model: string;
  reachable: boolean;
  modelInstalled: boolean;
  installedModels: string[];
  statusNote: string | null;
}

export interface AiExplanationRequestDto {
  financialYear?: string | null;
  question: string;
  includeFinancialContext: boolean;
}

export interface AiExplanationDto<T = unknown> {
  workflow: 'INDIVIDUAL' | 'GIG' | 'CORPORATE' | string;
  engine: 'LOCAL_OLLAMA' | 'DETERMINISTIC_FALLBACK' | string;
  model: string;
  fallbackUsed: boolean;
  fallbackReason: string | null;
  financialContextIncluded: boolean;
  explanation: string;
  advisoryDisclaimer: string;
  deterministicResult: CalculationEnvelopeDto<T> | null;
}

function coerceNum(value: unknown): number {
  const n = typeof value === 'number' ? value : Number(value);
  return Number.isFinite(n) ? n : 0;
}

function normalizeRegimeCalculation(
  raw: TaxComparisonResult['oldRegime']
): TaxComparisonResult['oldRegime'] {
  return {
    regime: raw.regime === 'old' ? 'old' : 'new',
    label: raw.label,
    grossAnnualIncome: coerceNum(raw.grossAnnualIncome),
    standardDeduction: coerceNum(raw.standardDeduction),
    exemptionsTotal: coerceNum(raw.exemptionsTotal),
    chapterVIADeductions: coerceNum(raw.chapterVIADeductions),
    taxableIncome: coerceNum(raw.taxableIncome),
    slabBreakdown: Array.isArray(raw.slabBreakdown)
      ? raw.slabBreakdown.map((s) => ({
          rangeLabel: s.rangeLabel,
          ratePercent: coerceNum(s.ratePercent),
          taxableAmount: coerceNum(s.taxableAmount),
          taxAmount: coerceNum(s.taxAmount),
        }))
      : [],
    baseTaxBeforeRebate: coerceNum(raw.baseTaxBeforeRebate),
    rebate87A: coerceNum(raw.rebate87A),
    marginalRelief: coerceNum(raw.marginalRelief),
    taxAfterRebate: coerceNum(raw.taxAfterRebate),
    surcharge: coerceNum(raw.surcharge),
    healthEducationCess: coerceNum(raw.healthEducationCess),
    totalTaxLiability: coerceNum(raw.totalTaxLiability),
    effectiveTaxRate: coerceNum(raw.effectiveTaxRate),
    marginalSlabRate: coerceNum(raw.marginalSlabRate),
  };
}

export function normalizeIndividualCalculationEnvelope(
  raw: CalculationEnvelopeDto<IndividualCalculationOutputDto>
): CalculationEnvelopeDto<IndividualCalculationOutputDto> {
  const sal = raw.calculation.salarySummary;
  const cmp = raw.calculation.comparison;
  return {
    metadata: { ...raw.metadata },
    calculation: {
      salarySummary: {
        grossMonthlySalary: coerceNum(sal.grossMonthlySalary),
        annualFixedSalary: coerceNum(sal.annualFixedSalary),
        annualEmployerPf: coerceNum(sal.annualEmployerPf),
        annualCtc: coerceNum(sal.annualCtc),
        grossAnnualIncome: coerceNum(sal.grossAnnualIncome),
        monthlyDeductions: coerceNum(sal.monthlyDeductions),
        monthlyTakeHome: coerceNum(sal.monthlyTakeHome),
      },
      comparison: {
        financialYear: cmp.financialYear,
        assessmentYear: cmp.assessmentYear,
        hraExemption: coerceNum(cmp.hraExemption),
        ltaExemption: coerceNum(cmp.ltaExemption),
        professionalTaxDeduction: coerceNum(cmp.professionalTaxDeduction),
        oldRegime: normalizeRegimeCalculation(cmp.oldRegime),
        newRegime: normalizeRegimeCalculation(cmp.newRegime),
        recommendedRegime: cmp.recommendedRegime === 'old' ? 'old' : 'new',
        savingsAmount: coerceNum(cmp.savingsAmount),
        tdsDeductedAnnual: coerceNum(cmp.tdsDeductedAnnual),
        advanceAndSelfTaxPaid: coerceNum(cmp.advanceAndSelfTaxPaid),
        totalTaxPaidSoFar: coerceNum(cmp.totalTaxPaidSoFar),
        activeRegimeLiability: coerceNum(cmp.activeRegimeLiability),
        netTaxPayableOrRefund: coerceNum(cmp.netTaxPayableOrRefund),
      },
    },
  };
}

export function normalizeGigCalculationEnvelope(
  raw: CalculationEnvelopeDto<GigTaxSummary>
): CalculationEnvelopeDto<GigTaxSummary> {
  const g = raw.calculation;
  return {
    metadata: { ...raw.metadata },
    calculation: {
      annualGrossReceipts: coerceNum(g.annualGrossReceipts),
      monthlyAvgReceipts: coerceNum(g.monthlyAvgReceipts),
      totalDeductibleExpenses: coerceNum(g.totalDeductibleExpenses),
      netActualProfit: coerceNum(g.netActualProfit),
      presumptive44ADATaxable: coerceNum(g.presumptive44ADATaxable),
      presumptive44ADTaxable: coerceNum(g.presumptive44ADTaxable),
      activeTaxableProfit: coerceNum(g.activeTaxableProfit),
      tds194Credit: coerceNum(g.tds194Credit),
      advanceTaxPaidTotal: coerceNum(g.advanceTaxPaidTotal),
      gstUtilizationPct: coerceNum(g.gstUtilizationPct),
      gstThresholdCrossed: Boolean(g.gstThresholdCrossed),
      newRegimeTax: coerceNum(g.newRegimeTax),
      oldRegimeTax: coerceNum(g.oldRegimeTax),
      recommendedRegime: g.recommendedRegime === 'old' ? 'old' : 'new',
      savingsAmount: coerceNum(g.savingsAmount),
      activeTaxLiability: coerceNum(g.activeTaxLiability),
      netPayableOrRefund: coerceNum(g.netPayableOrRefund),
      advanceSchedule: Array.isArray(g.advanceSchedule)
        ? g.advanceSchedule.map((row) => ({
            quarter: row.quarter,
            dueDate: row.dueDate,
            cumulativePct: coerceNum(row.cumulativePct),
            cumulativeTarget: coerceNum(row.cumulativeTarget),
            paidSoFar: coerceNum(row.paidSoFar),
          }))
        : [],
    },
  };
}

export function normalizeCorporateCalculationEnvelope(
  raw: CalculationEnvelopeDto<CorporateTaxSummary>
): CalculationEnvelopeDto<CorporateTaxSummary> {
  const c = raw.calculation;
  return {
    metadata: { ...raw.metadata },
    calculation: {
      annualRevenue: coerceNum(c.annualRevenue),
      monthlyAvgRevenue: coerceNum(c.monthlyAvgRevenue),
      totalOperatingExpenses: coerceNum(c.totalOperatingExpenses),
      totalAnnualPayroll: coerceNum(c.totalAnnualPayroll),
      monthlyTotalPayroll: coerceNum(c.monthlyTotalPayroll),
      monthlyTds192: coerceNum(c.monthlyTds192),
      totalHeadcount: coerceNum(c.totalHeadcount),
      ebitda: coerceNum(c.ebitda),
      ebitdaMarginPct: coerceNum(c.ebitdaMarginPct),
      taxableCorporateProfit: coerceNum(c.taxableCorporateProfit),
      sec115BAA: {
        baseTax: coerceNum(c.sec115BAA.baseTax),
        surcharge: coerceNum(c.sec115BAA.surcharge),
        cess: coerceNum(c.sec115BAA.cess),
        totalTax: coerceNum(c.sec115BAA.totalTax),
        effectiveRate: coerceNum(c.sec115BAA.effectiveRate),
      },
      standardRegime: {
        label: c.standardRegime.label,
        baseRate: coerceNum(c.standardRegime.baseRate),
        baseTax: coerceNum(c.standardRegime.baseTax),
        surcharge: coerceNum(c.standardRegime.surcharge),
        cess: coerceNum(c.standardRegime.cess),
        totalTax: coerceNum(c.standardRegime.totalTax),
        effectiveRate: coerceNum(c.standardRegime.effectiveRate),
      },
      activeCorporateTax: coerceNum(c.activeCorporateTax),
      recommendedSection:
        c.recommendedSection === '115BAA' ? '115BAA' : 'standard',
      regimeSavings: coerceNum(c.regimeSavings),
      totalCreditsAndAdvance: coerceNum(c.totalCreditsAndAdvance),
      netCorporateTaxPayable: coerceNum(c.netCorporateTaxPayable),
      gstSummary: {
        totalOutputGst: coerceNum(c.gstSummary.totalOutputGst),
        totalInputCredit: coerceNum(c.gstSummary.totalInputCredit),
        netGstPayable: coerceNum(c.gstSummary.netGstPayable),
      },
    },
  };
}

export const backendCalculationsApi = {
  async calculateIndividual(
    token: string,
    financialYear: string
  ): Promise<CalculationEnvelopeDto<IndividualCalculationOutputDto>> {
    const raw = await requestBackendJson<
      CalculationEnvelopeDto<IndividualCalculationOutputDto>
    >('/api/v1/calculations/individual', {
      method: 'POST',
      token,
      body: { financialYear: financialYear.trim() },
    });
    return normalizeIndividualCalculationEnvelope(raw);
  },

  async calculateGig(
    token: string,
    financialYear: string
  ): Promise<CalculationEnvelopeDto<GigTaxSummary>> {
    const raw = await requestBackendJson<CalculationEnvelopeDto<GigTaxSummary>>(
      '/api/v1/calculations/gig',
      {
        method: 'POST',
        token,
        body: { financialYear: financialYear.trim() },
      }
    );
    return normalizeGigCalculationEnvelope(raw);
  },

  async calculateCorporate(
    token: string,
    organizationId: string,
    financialYear: string
  ): Promise<CalculationEnvelopeDto<CorporateTaxSummary>> {
    const raw = await requestBackendJson<CalculationEnvelopeDto<CorporateTaxSummary>>(
      `/api/v1/organizations/${organizationId}/calculations/corporate`,
      {
        method: 'POST',
        token,
        body: { financialYear: financialYear.trim() },
      }
    );
    return normalizeCorporateCalculationEnvelope(raw);
  },
};

export const backendAiApi = {
  getStatus(token: string): Promise<AiStatusDto> {
    return requestBackendJson<AiStatusDto>('/api/v1/ai/status', {
      method: 'GET',
      token,
    });
  },

  async explainIndividual(
    token: string,
    request: AiExplanationRequestDto
  ): Promise<AiExplanationDto<IndividualCalculationOutputDto>> {
    const raw = await requestBackendJson<
      AiExplanationDto<IndividualCalculationOutputDto>
    >('/api/v1/ai/explanations/individual', {
      method: 'POST',
      token,
      body: {
        financialYear: request.financialYear?.trim() || null,
        question: request.question.trim(),
        includeFinancialContext: request.includeFinancialContext,
      },
    });
    return {
      ...raw,
      deterministicResult: raw.deterministicResult
        ? normalizeIndividualCalculationEnvelope(raw.deterministicResult)
        : null,
    };
  },

  async explainGig(
    token: string,
    request: AiExplanationRequestDto
  ): Promise<AiExplanationDto<GigTaxSummary>> {
    const raw = await requestBackendJson<AiExplanationDto<GigTaxSummary>>(
      '/api/v1/ai/explanations/gig',
      {
        method: 'POST',
        token,
        body: {
          financialYear: request.financialYear?.trim() || null,
          question: request.question.trim(),
          includeFinancialContext: request.includeFinancialContext,
        },
      }
    );
    return {
      ...raw,
      deterministicResult: raw.deterministicResult
        ? normalizeGigCalculationEnvelope(raw.deterministicResult)
        : null,
    };
  },

  async explainCorporate(
    token: string,
    organizationId: string,
    request: AiExplanationRequestDto
  ): Promise<AiExplanationDto<CorporateTaxSummary>> {
    const raw = await requestBackendJson<AiExplanationDto<CorporateTaxSummary>>(
      `/api/v1/organizations/${organizationId}/ai/explanations/corporate`,
      {
        method: 'POST',
        token,
        body: {
          financialYear: request.financialYear?.trim() || null,
          question: request.question.trim(),
          includeFinancialContext: request.includeFinancialContext,
        },
      }
    );
    return {
      ...raw,
      deterministicResult: raw.deterministicResult
        ? normalizeCorporateCalculationEnvelope(raw.deterministicResult)
        : null,
    };
  },
};

export const backendApi = {
  async validateForm16Upload(params: {
    fileName: string;
    fileSize: number;
    mimeType: string;
    financialYear: FinancialYear;
  }): Promise<Form16Upload> {
    const res = await fetch('/api/documents/form16-validate', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(params),
    });

    const data = (await res.json().catch(() => ({}))) as Partial<Form16Upload> & {
      error?: string;
    };

    if (!res.ok) {
      throw new Error(data.error || 'Could not validate uploaded document.');
    }

    return data as Form16Upload;
  },
};
