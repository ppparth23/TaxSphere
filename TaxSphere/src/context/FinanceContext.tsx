import React, { createContext, useContext, useEffect, useMemo, useRef, useState } from 'react';
import {
  AccountPersona,
  AssetRecord,
  CorporateData,
  CorporateDepartmentPayroll,
  CorporateGstQuarter,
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
import {
  createEmptyUserState,
  createInitialDemoState,
  DEFAULT_DEMO_SEED,
  resolveDemoPersonaByEmail,
  VISUAL_ASSETS,
} from '../data/demoData';
import {
  AiStatusDto,
  AiExplanationDto,
  backendAiApi,
  backendAssetsApi,
  BackendApiError,
  backendAuthApi,
  backendConsentsApi,
  backendCorporateTaxInputsApi,
  backendGigTaxInputsApi,
  backendIndividualTaxInputsApi,
  backendInsuranceApi,
  backendInvestmentsApi,
  backendLiabilitiesApi,
  backendOrganizationsApi,
  backendProfileApi,
  backendTransactionsApi,
  ConsentDto,
  ConsentPurposeCode,
  CorporateSummaryCore,
  GigProfileCore,
  normalizeQuarterCodeForBackend,
  OrganizationDto,
  PagedResponse,
  RuleMetadataDto,
  SalarySummaryDto,
  storageApi,
  UserSession,
} from '../services/api';
import type {
  CorporateTaxSummary,
  GigTaxSummary,
  TaxComparisonResult,
} from '../utils/indianTaxEngine';
import {
  type AuthoritativeCalculationSnapshot,
  type CalculationStatus,
  emptyCalculationSnapshot,
  getRequiredCalculationConsentPurpose,
  requestAiTaxExplanation,
  resolveAuthoritativeCalculation,
} from '../services/taxCalculationCoordinator';
import {
  describeUnsupportedFinancialYear,
  getAssessmentYearForFy,
  isSupportedFinancialYear,
  isValidFinancialYearFormat,
} from '../utils/taxYear';
import { daysUntil, formatDateIN, formatINR } from '../utils/formatters';

export interface AuthNotice {
  type: 'error' | 'expired' | 'unavailable';
  message: string;
}

export type BackendHealthStatus = 'checking' | 'online' | 'degraded' | 'offline';

export interface FinanceContextValue {
  state: TaxSphereState;
  session: UserSession;
  isVerifyingSession: boolean;
  isLoadingPersonalFinance: boolean;
  personalFinanceError: string | null;
  profileInitialized: boolean;
  reloadPersonalFinance: () => Promise<void>;
  selectedTaxYear: string;
  isSupportedTaxYear: boolean;
  selectedAssessmentYear: string | null;
  unsupportedTaxYearMessage: string | null;
  isLoadingTaxInputs: boolean;
  taxInputsError: string | null;
  salaryInitialized: boolean;
  deductionsInitialized: boolean;
  gigProfileInitialized: boolean;
  corporateSummaryInitialized: boolean;
  reloadTaxInputs: () => Promise<void>;
  userConsents: ConsentDto[];
  hasPersonalAdvisoryConsent: boolean;
  hasGigProcessingConsent: boolean;
  hasAiFinancialContextConsent: boolean;
  organizations: OrganizationDto[];
  selectedOrganization: OrganizationDto | null;
  selectedOrganizationId: string | null;
  selectOrganization: (orgId: string) => void;
  orgConsents: ConsentDto[];
  hasCorporateConsent: boolean;
  canEditCorporateTaxInputs: boolean;
  grantUserConsent: (purpose: ConsentPurposeCode, note?: string) => Promise<void>;
  revokeUserConsent: (purpose: ConsentPurposeCode, reason?: string) => Promise<void>;
  createOrganization: (params: {
    name: string;
    gstin?: string;
    pan?: string;
    tan?: string;
  }) => Promise<OrganizationDto>;
  grantOrganizationConsent: (
    organizationId: string,
    purpose: ConsentPurposeCode,
    note?: string
  ) => Promise<void>;
  revokeOrganizationConsent: (
    organizationId: string,
    purpose: ConsentPurposeCode,
    reason?: string
  ) => Promise<void>;
  authNotice: AuthNotice | null;
  backendHealth: BackendHealthStatus;
  refreshBackendHealth: () => Promise<void>;
  clearAuthNotice: () => void;
  calculationStatus: CalculationStatus;
  calculationError: string | null;
  calculationMetadata: RuleMetadataDto | null;
  calculationIsStale: boolean;
  refreshCalculations: () => Promise<void>;
  salarySummary: SalarySummaryDto | null;
  taxComparison: TaxComparisonResult | null;
  gigTaxSummary: GigTaxSummary | null;
  corporateTaxSummary: CorporateTaxSummary | null;
  aiStatus: AiStatusDto | null;
  isLoadingAiStatus: boolean;
  aiStatusError: string | null;
  refreshAiStatus: () => Promise<AiStatusDto | null>;
  askTaxAi: (params: {
    question: string;
    includeFinancialContext: boolean;
  }) => Promise<AiExplanationDto<unknown>>;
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
  setFinancialYear: (fy: string) => void;
  updateProfile: (patch: Partial<UserProfile>) => Promise<void>;
  saveProfile: (nextProfile: UserProfile) => Promise<UserProfile>;
  updateSalary: (patch: Partial<SalaryStructure>) => Promise<SalaryStructure>;
  updateGigProfile: (patch: Partial<GigProfileCore>) => Promise<GigProfileCore>;
  addGigStream: (stream: Omit<GigIncomeStream, 'id'>) => Promise<GigIncomeStream>;
  updateGigStream: (id: string, patch: Partial<GigIncomeStream>) => Promise<GigIncomeStream>;
  deleteGigStream: (id: string) => Promise<void>;
  addGigExpense: (expense: Omit<GigExpenseRecord, 'id'>) => Promise<GigExpenseRecord>;
  updateGigExpense: (id: string, patch: Partial<GigExpenseRecord>) => Promise<GigExpenseRecord>;
  deleteGigExpense: (id: string) => Promise<void>;
  updateCorporateData: (patch: Partial<CorporateSummaryCore>) => Promise<CorporateSummaryCore>;
  addCorporateDepartment: (
    dept: Omit<CorporateDepartmentPayroll, 'id'>
  ) => Promise<CorporateDepartmentPayroll>;
  updateCorporateDepartment: (
    id: string,
    patch: Partial<CorporateDepartmentPayroll>
  ) => Promise<CorporateDepartmentPayroll>;
  deleteCorporateDepartment: (id: string) => Promise<void>;
  upsertCorporateGstQuarter: (quarter: CorporateGstQuarter) => Promise<CorporateGstQuarter>;
  updateTaxDeductions: (patch: Partial<TaxDeductionsInput>) => Promise<TaxDeductionsInput>;
  addInvestment: (record: Omit<InvestmentRecord, 'id'>) => Promise<InvestmentRecord>;
  updateInvestment: (id: string, patch: Partial<InvestmentRecord>) => Promise<InvestmentRecord>;
  deleteInvestment: (id: string) => Promise<void>;
  addInsurance: (policy: Omit<InsurancePolicy, 'id'>) => Promise<InsurancePolicy>;
  updateInsurance: (id: string, patch: Partial<InsurancePolicy>) => Promise<InsurancePolicy>;
  deleteInsurance: (id: string) => Promise<void>;
  addAsset: (asset: Omit<AssetRecord, 'id'>) => Promise<AssetRecord>;
  updateAsset: (id: string, patch: Partial<AssetRecord>) => Promise<AssetRecord>;
  deleteAsset: (id: string) => Promise<void>;
  addLiability: (liability: Omit<LiabilityRecord, 'id'>) => Promise<LiabilityRecord>;
  updateLiability: (id: string, patch: Partial<LiabilityRecord>) => Promise<LiabilityRecord>;
  deleteLiability: (id: string) => Promise<void>;
  addTransaction: (txn: Omit<TransactionRecord, 'id'>) => Promise<TransactionRecord>;
  updateTransaction: (id: string, patch: Partial<TransactionRecord>) => Promise<TransactionRecord>;
  deleteTransaction: (id: string) => Promise<void>;
  loadTransactionsPage: (params?: {
    category?: string;
    type?: string;
    financialYear?: string;
    query?: string;
    sortBy?: 'date' | 'amount';
    sortDir?: 'asc' | 'desc';
    page?: number;
    size?: number;
  }) => Promise<PagedResponse<TransactionRecord>>;
  addForm16Upload: (upload: Form16Upload) => void;
  toggleChecklistItem: (id: string) => void;
  updateCurrentItrMeta: (
    status: TaxSphereState['currentItrStatus'],
    ackNumber: string
  ) => void;
  markNotificationRead: (id: string) => void;
  markAllNotificationsRead: () => void;
  resetDemoData: (seed?: number | string) => void;
  regenerateDemoData: () => void;
  signOutToAuth: () => void;
  loginWithBackend: (params: {
    email: string;
    password: string;
    persona: AccountPersona;
  }) => Promise<void>;
  registerWithBackend: (params: {
    email: string;
    password: string;
    displayName: string;
    persona: AccountPersona;
  }) => Promise<void>;
  verifySession: () => Promise<boolean>;
  buildAiFinancialContext: () => Record<string, unknown>;
}

export const FinanceContext = createContext<FinanceContextValue | null>(null);

function buildBaseWorkspaceState(session: UserSession): TaxSphereState {
  const avatarUrl = session.isDemoAccount ? VISUAL_ASSETS.avatarPlaceholder : '';
  const emptyBase = createEmptyUserState(session.persona, {
    fullName: session.fullName,
    email: session.email,
  });

  if (session.isDemoAccount) {
    const savedDemo = storageApi.loadDemoState(session.persona);
    const demoChecklistSource =
      savedDemo && savedDemo.persona === session.persona
        ? savedDemo
        : createInitialDemoState(session.persona, DEFAULT_DEMO_SEED);
    // Only keep client-side ITR checklist/history preview state for demo mode;
    // PostgreSQL is authoritative for profile, personal finance, and all tax inputs.
    return {
      ...emptyBase,
      isDemoData: true,
      demoSeed: demoChecklistSource.demoSeed,
      selectedFY: demoChecklistSource.selectedFY,
      profile: {
        ...emptyBase.profile,
        avatarUrl,
      },
      itrChecklist: demoChecklistSource.itrChecklist,
      itrHistory: demoChecklistSource.itrHistory,
      readNotificationIds: demoChecklistSource.readNotificationIds,
      currentItrAckNumber: demoChecklistSource.currentItrAckNumber,
      currentItrStatus: demoChecklistSource.currentItrStatus,
    };
  }

  const savedUser = storageApi.loadUserState(session.persona, session.email);
  if (savedUser && savedUser.persona === session.persona) {
    return {
      ...emptyBase,
      isDemoData: false,
      selectedFY: savedUser.selectedFY || emptyBase.selectedFY,
      profile: {
        ...emptyBase.profile,
        avatarUrl,
      },
      form16Uploads: savedUser.form16Uploads || [],
      itrChecklist: savedUser.itrChecklist || emptyBase.itrChecklist,
      itrHistory: savedUser.itrHistory || [],
      readNotificationIds: savedUser.readNotificationIds || [],
      currentItrAckNumber: savedUser.currentItrAckNumber || '',
      currentItrStatus: savedUser.currentItrStatus || 'Not Started',
    };
  }
  return emptyBase;
}

function stripPersonalFinanceForDeferredCache(state: TaxSphereState): TaxSphereState {
  // Never persist backend-authoritative profile, personal finance, or tax-input
  // records in localStorage as a source of truth; preserve client-side ITR metadata only.
  const emptySlices = createEmptyUserState(state.persona, {
    fullName: state.profile.fullName,
    email: state.profile.email,
  });
  return {
    ...state,
    profile: {
      ...emptySlices.profile,
      isMetroCity: state.profile.isMetroCity,
      avatarUrl: state.profile.avatarUrl,
      preferredRegime: state.profile.preferredRegime,
    },
    salary: emptySlices.salary,
    gig: emptySlices.gig,
    corporate: emptySlices.corporate,
    taxDeductions: emptySlices.taxDeductions,
    investments: [],
    insurance: [],
    assets: [],
    liabilities: [],
    transactions: [],
  };
}

function defaultSignedOutSession(): UserSession {
  return {
    signedIn: false,
    persona: 'individual',
    email: '',
    fullName: '',
    isDemoAccount: false,
  };
}

export const FinanceProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [session, setSession] = useState<UserSession>(() => {
    const saved = storageApi.loadSession();
    const token = storageApi.loadAuthToken();
    if (saved && token) {
      return { ...saved, signedIn: false };
    }
    return defaultSignedOutSession();
  });

  const [isVerifyingSession, setIsVerifyingSession] = useState<boolean>(() =>
    Boolean(storageApi.loadAuthToken())
  );
  const [isLoadingPersonalFinance, setIsLoadingPersonalFinance] = useState<boolean>(false);
  const [personalFinanceError, setPersonalFinanceError] = useState<string | null>(null);
  const [profileInitialized, setProfileInitialized] = useState<boolean>(false);

  const [selectedTaxYear, setSelectedTaxYear] = useState<string>('FY 2025-26');
  const [isLoadingTaxInputs, setIsLoadingTaxInputs] = useState<boolean>(false);
  const [taxInputsError, setTaxInputsError] = useState<string | null>(null);
  const [salaryInitialized, setSalaryInitialized] = useState<boolean>(false);
  const [deductionsInitialized, setDeductionsInitialized] = useState<boolean>(false);
  const [gigProfileInitialized, setGigProfileInitialized] = useState<boolean>(false);
  const [corporateSummaryInitialized, setCorporateSummaryInitialized] = useState<boolean>(false);

  const [userConsents, setUserConsents] = useState<ConsentDto[]>([]);
  const [organizations, setOrganizations] = useState<OrganizationDto[]>([]);
  const [selectedOrganizationId, setSelectedOrganizationId] = useState<string | null>(null);
  const [orgConsents, setOrgConsents] = useState<ConsentDto[]>([]);

  const [authNotice, setAuthNotice] = useState<AuthNotice | null>(null);
  const [backendHealth, setBackendHealth] = useState<BackendHealthStatus>('checking');

  const [calculationSnapshot, setCalculationSnapshot] = useState<AuthoritativeCalculationSnapshot>(
    () => emptyCalculationSnapshot('idle')
  );
  const [calculationIsStale, setCalculationIsStale] = useState<boolean>(false);
  const calcRequestSeqRef = useRef<number>(0);

  const [aiStatus, setAiStatus] = useState<AiStatusDto | null>(null);
  const [isLoadingAiStatus, setIsLoadingAiStatus] = useState<boolean>(false);
  const [aiStatusError, setAiStatusError] = useState<string | null>(null);

  const [state, setState] = useState<TaxSphereState>(() =>
    createEmptyUserState('individual', { fullName: 'TaxSphere User', email: '' })
  );
  const stateRef = useRef(state);
  stateRef.current = state;
  const selectedTaxYearRef = useRef(selectedTaxYear);
  selectedTaxYearRef.current = selectedTaxYear;
  const selectedOrgIdRef = useRef(selectedOrganizationId);
  selectedOrgIdRef.current = selectedOrganizationId;

  const isSupportedTaxYear = isSupportedFinancialYear(selectedTaxYear);
  const selectedAssessmentYear = getAssessmentYearForFy(selectedTaxYear);
  const unsupportedTaxYearMessage = isSupportedTaxYear
    ? null
    : describeUnsupportedFinancialYear(selectedTaxYear);

  const hasPersonalAdvisoryConsent = useMemo(
    () =>
      userConsents.some(
        (c) => c.purpose === 'PERSONAL_TAX_ADVISORY' && c.status === 'GRANTED'
      ),
    [userConsents]
  );
  const hasGigProcessingConsent = useMemo(
    () =>
      userConsents.some(
        (c) => c.purpose === 'GIG_TAX_PROCESSING' && c.status === 'GRANTED'
      ),
    [userConsents]
  );
  const selectedOrganization = useMemo(
    () => organizations.find((o) => o.id === selectedOrganizationId) ?? null,
    [organizations, selectedOrganizationId]
  );
  const hasCorporateConsent = useMemo(
    () =>
      orgConsents.some(
        (c) => c.purpose === 'CORPORATE_RECONCILIATION' && c.status === 'GRANTED'
      ),
    [orgConsents]
  );
  const hasAiFinancialContextConsent = useMemo(
    () =>
      state.persona === 'corporate'
        ? orgConsents.some(
            (c) => c.purpose === 'AI_FINANCIAL_CONTEXT' && c.status === 'GRANTED'
          )
        : userConsents.some(
            (c) => c.purpose === 'AI_FINANCIAL_CONTEXT' && c.status === 'GRANTED'
          ),
    [state.persona, userConsents, orgConsents]
  );
  const hasPersonalAdvisoryConsentRef = useRef(hasPersonalAdvisoryConsent);
  hasPersonalAdvisoryConsentRef.current = hasPersonalAdvisoryConsent;
  const hasGigProcessingConsentRef = useRef(hasGigProcessingConsent);
  hasGigProcessingConsentRef.current = hasGigProcessingConsent;
  const hasCorporateConsentRef = useRef(hasCorporateConsent);
  hasCorporateConsentRef.current = hasCorporateConsent;
  const hasAiContextConsentRef = useRef(hasAiFinancialContextConsent);
  hasAiContextConsentRef.current = hasAiFinancialContextConsent;
  const canEditCorporateTaxInputs =
    selectedOrganization !== null &&
    (selectedOrganization.myRole === 'OWNER' || selectedOrganization.myRole === 'ADMIN');

  const [isAiDrawerOpen, setIsAiDrawerOpen] = useState(false);
  const [aiInitialPrompt, setAiInitialPrompt] = useState<string | null>(null);

  const refreshBackendHealth = async () => {
    try {
      const h = await backendAuthApi.health();
      setBackendHealth(h.status === 'UP' && h.database !== 'DOWN' ? 'online' : 'degraded');
    } catch {
      setBackendHealth('offline');
    }
  };

  const clearAuthNotice = () => setAuthNotice(null);

  const handleBackendFailure = (err: unknown): boolean => {
    if (err instanceof BackendApiError && err.isAuthFailure) {
      storageApi.clearAuthToken();
      storageApi.clearSession();
      setSession(defaultSignedOutSession());
      setAuthNotice({
        type: 'expired',
        message: 'Your session expired or was invalid. Please sign in again.',
      });
      return true;
    }
    if (err instanceof BackendApiError && err.isBackendUnavailable) {
      setBackendHealth('offline');
    }
    return false;
  };

  const requireAuthToken = (): string => {
    const token = storageApi.loadAuthToken();
    if (!token) {
      storageApi.clearSession();
      setSession(defaultSignedOutSession());
      setAuthNotice({
        type: 'expired',
        message: 'Your session expired or is missing. Please sign in again.',
      });
      throw new BackendApiError(401, 'UNAUTHORIZED', 'Authentication token is missing.');
    }
    return token;
  };

  const loadPersonalFinanceFromBackend = async (
    token: string,
    targetSession: UserSession
  ): Promise<boolean> => {
    const avatarUrl = targetSession.isDemoAccount ? VISUAL_ASSETS.avatarPlaceholder : '';
    setIsLoadingPersonalFinance(true);
    setPersonalFinanceError(null);
    try {
      const [profileRes, investmentsRes, insuranceRes, assetsRes, liabilitiesRes, transactionsRes] =
        await Promise.all([
          backendProfileApi.get(token, avatarUrl),
          backendInvestmentsApi.listAll(token),
          backendInsuranceApi.listAll(token),
          backendAssetsApi.listAll(token),
          backendLiabilitiesApi.listAll(token),
          backendTransactionsApi.listAll(token),
        ]);

      setBackendHealth('online');
      setProfileInitialized(profileRes.profileInitialized);
      setState((prev) => ({
        ...prev,
        profile: {
          ...profileRes.profile,
          gstin: prev.profile.gstin,
          cin: prev.profile.cin,
        },
        investments: investmentsRes.items,
        insurance: insuranceRes.items,
        assets: assetsRes.items,
        liabilities: liabilitiesRes.items,
        transactions: transactionsRes.items,
      }));
      return true;
    } catch (err) {
      if (handleBackendFailure(err)) {
        return false;
      }
      setPersonalFinanceError(
        err instanceof Error
          ? err.message
          : 'Failed to load profile and personal finance records from the backend.'
      );
      return false;
    } finally {
      setIsLoadingPersonalFinance(false);
    }
  };

  const reloadPersonalFinance = async (): Promise<void> => {
    const token = storageApi.loadAuthToken();
    if (!token || !session.signedIn) return;
    await loadPersonalFinanceFromBackend(token, session);
  };

  const resetTaxInputSlicesToEmpty = (
    persona: AccountPersona,
    orgPrefill?: OrganizationDto | null
  ) => {
    const empty = createEmptyUserState(persona, {
      fullName: orgPrefill?.name || stateRef.current.profile.fullName,
      email: stateRef.current.profile.email,
    });
    setState((prev) => ({
      ...prev,
      salary: empty.salary,
      taxDeductions: empty.taxDeductions,
      gig: empty.gig,
      corporate: orgPrefill
        ? {
            ...empty.corporate,
            companyName: orgPrefill.name,
            gstin: orgPrefill.gstin ?? '',
            tan: orgPrefill.tan ?? '',
          }
        : empty.corporate,
    }));
  };

  const runBackendCalculation = async (params: {
    token: string;
    persona: AccountPersona;
    financialYear: string;
    organizationId: string | null;
    hasModuleConsent: boolean;
  }): Promise<AuthoritativeCalculationSnapshot | null> => {
    const seq = ++calcRequestSeqRef.current;
    setCalculationIsStale(true);
    setCalculationSnapshot(emptyCalculationSnapshot('loading'));
    try {
      const next = await resolveAuthoritativeCalculation(params);
      if (seq !== calcRequestSeqRef.current) {
        return null;
      }
      setBackendHealth('online');
      setCalculationSnapshot(next);
      setCalculationIsStale(false);
      return next;
    } catch (err) {
      if (seq !== calcRequestSeqRef.current) {
        return null;
      }
      setCalculationIsStale(false);
      if (handleBackendFailure(err)) {
        setCalculationSnapshot(emptyCalculationSnapshot('idle'));
        return null;
      }
      const message =
        err instanceof Error ? err.message : 'Backend tax calculation failed.';
      setCalculationSnapshot(emptyCalculationSnapshot('error', message));
      return null;
    }
  };

  const resolveActiveConsentFlag = (persona: AccountPersona): boolean => {
    if (persona === 'corporate') return hasCorporateConsentRef.current;
    if (persona === 'gig') return hasGigProcessingConsentRef.current;
    return hasPersonalAdvisoryConsentRef.current;
  };

  const triggerRecalculationFromState = async (
    token: string,
    personaOverride?: AccountPersona
  ): Promise<void> => {
    const persona = personaOverride ?? stateRef.current.persona;
    await runBackendCalculation({
      token,
      persona,
      financialYear: selectedTaxYearRef.current,
      organizationId: selectedOrgIdRef.current,
      hasModuleConsent: resolveActiveConsentFlag(persona),
    });
  };

  const refreshCalculations = async (): Promise<void> => {
    const token = storageApi.loadAuthToken();
    if (!token || !session.signedIn) return;
    await triggerRecalculationFromState(token, session.persona);
  };

  const loadTaxInputsFromBackend = async (
    token: string,
    targetSession: UserSession,
    fy: string,
    preferredOrgId?: string | null
  ): Promise<void> => {
    setIsLoadingTaxInputs(true);
    setTaxInputsError(null);
    setSalaryInitialized(false);
    setDeductionsInitialized(false);
    setGigProfileInitialized(false);
    setCorporateSummaryInitialized(false);
    resetTaxInputSlicesToEmpty(targetSession.persona);

    const calcSeq = ++calcRequestSeqRef.current;
    setCalculationIsStale(true);
    setCalculationSnapshot(emptyCalculationSnapshot('loading'));

    if (!isValidFinancialYearFormat(fy)) {
      const unsupportedMsg = describeUnsupportedFinancialYear(fy);
      setTaxInputsError(unsupportedMsg);
      setCalculationSnapshot(emptyCalculationSnapshot('unsupported_year', unsupportedMsg));
      setCalculationIsStale(false);
      setIsLoadingTaxInputs(false);
      return;
    }

    try {
      if (targetSession.persona === 'corporate') {
        const orgList = await backendOrganizationsApi.listMine(token);
        setOrganizations(orgList);
        const targetOrg =
          (preferredOrgId ? orgList.find((o) => o.id === preferredOrgId) : undefined) ??
          orgList[0] ??
          null;
        const resolvedOrgId = targetOrg?.id ?? null;
        if (resolvedOrgId !== selectedOrgIdRef.current) {
          setSelectedOrganizationId(resolvedOrgId);
        }
        if (!targetOrg) {
          setOrgConsents([]);
          setBackendHealth('online');
          if (calcSeq === calcRequestSeqRef.current) {
            setCalculationSnapshot(
              emptyCalculationSnapshot(
                'org_required',
                'Create or select an organization first to compute corporate taxes.'
              )
            );
            setCalculationIsStale(false);
          }
          return;
        }

        const orgConsentList = await backendConsentsApi.listOrganizationConsents(
          token,
          targetOrg.id
        );
        setOrgConsents(orgConsentList);
        const corpGranted = orgConsentList.some(
          (c) => c.purpose === 'CORPORATE_RECONCILIATION' && c.status === 'GRANTED'
        );
        if (!corpGranted) {
          resetTaxInputSlicesToEmpty('corporate', targetOrg);
          setBackendHealth('online');
          if (calcSeq === calcRequestSeqRef.current) {
            const purpose = getRequiredCalculationConsentPurpose('corporate');
            setCalculationSnapshot(
              emptyCalculationSnapshot(
                isSupportedFinancialYear(fy) ? 'consent_required' : 'unsupported_year',
                isSupportedFinancialYear(fy)
                  ? `Explicit consent (${purpose}) is required before corporate tax calculations can run.`
                  : describeUnsupportedFinancialYear(fy)
              )
            );
            setCalculationIsStale(false);
          }
          return;
        }

        const [summaryResult, deptsResult, gstQuarters] = await Promise.all([
          backendCorporateTaxInputsApi
            .getSummary(token, targetOrg.id, fy)
            .then((data) => ({ found: true as const, data }))
            .catch((err) => {
              if (err instanceof BackendApiError && err.isNotFound) {
                return { found: false as const };
              }
              throw err;
            }),
          backendCorporateTaxInputsApi.listAllDepartments(token, targetOrg.id, fy),
          backendCorporateTaxInputsApi.listGstQuarters(token, targetOrg.id, fy),
        ]);

        const emptyCorp = createEmptyUserState('corporate', { fullName: targetOrg.name }).corporate;
        setCorporateSummaryInitialized(summaryResult.found);
        setState((prev) => ({
          ...prev,
          corporate: {
            ...(summaryResult.found
              ? summaryResult.data
              : {
                  ...emptyCorp,
                  companyName: targetOrg.name,
                  gstin: targetOrg.gstin ?? '',
                  tan: targetOrg.tan ?? '',
                }),
            departments: deptsResult.items,
            gstQuarters,
          },
        }));
        setBackendHealth('online');
        await runBackendCalculation({
          token,
          persona: 'corporate',
          financialYear: fy,
          organizationId: targetOrg.id,
          hasModuleConsent: corpGranted,
        });
        return;
      }

      // Individual or Gig persona
      const consents = await backendConsentsApi.listMyConsents(token);
      setUserConsents(consents);

      const personalGranted = consents.some(
        (c) => c.purpose === 'PERSONAL_TAX_ADVISORY' && c.status === 'GRANTED'
      );
      const gigGranted = consents.some(
        (c) => c.purpose === 'GIG_TAX_PROCESSING' && c.status === 'GRANTED'
      );

      if (targetSession.persona === 'individual') {
        if (!personalGranted) {
          setBackendHealth('online');
          if (calcSeq === calcRequestSeqRef.current) {
            setCalculationSnapshot(
              emptyCalculationSnapshot(
                isSupportedFinancialYear(fy) ? 'consent_required' : 'unsupported_year',
                isSupportedFinancialYear(fy)
                  ? `Explicit consent (PERSONAL_TAX_ADVISORY) is required before individual tax calculations can run.`
                  : describeUnsupportedFinancialYear(fy)
              )
            );
            setCalculationIsStale(false);
          }
          return;
        }
        const [salaryRes, deductionsRes] = await Promise.all([
          backendIndividualTaxInputsApi
            .getSalary(token, fy)
            .then((data) => ({ found: true as const, data }))
            .catch((err) => {
              if (err instanceof BackendApiError && err.isNotFound) {
                return { found: false as const };
              }
              throw err;
            }),
          backendIndividualTaxInputsApi
            .getDeductions(token, fy)
            .then((data) => ({ found: true as const, data }))
            .catch((err) => {
              if (err instanceof BackendApiError && err.isNotFound) {
                return { found: false as const };
              }
              throw err;
            }),
        ]);
        const emptyUser = createEmptyUserState('individual');
        setSalaryInitialized(salaryRes.found);
        setDeductionsInitialized(deductionsRes.found);
        setState((prev) => ({
          ...prev,
          salary: salaryRes.found ? salaryRes.data : emptyUser.salary,
          taxDeductions: deductionsRes.found ? deductionsRes.data : emptyUser.taxDeductions,
        }));
        setBackendHealth('online');
        await runBackendCalculation({
          token,
          persona: 'individual',
          financialYear: fy,
          organizationId: null,
          hasModuleConsent: personalGranted,
        });
        return;
      }

      // Gig persona
      const [gigProfileRes, streamsRes, expensesRes, gigDedRes] = await Promise.all([
        gigGranted
          ? backendGigTaxInputsApi
              .getProfile(token, fy)
              .then((data) => ({ found: true as const, data }))
              .catch((err) => {
                if (err instanceof BackendApiError && err.isNotFound) {
                  return { found: false as const };
                }
                throw err;
              })
          : Promise.resolve({ found: false as const }),
        gigGranted
          ? backendGigTaxInputsApi.listAllStreams(token, fy)
          : Promise.resolve({ items: [] as GigIncomeStream[], totalElements: 0 }),
        gigGranted
          ? backendGigTaxInputsApi.listAllExpenses(token, fy)
          : Promise.resolve({ items: [] as GigExpenseRecord[], totalElements: 0 }),
        personalGranted
          ? backendIndividualTaxInputsApi
              .getDeductions(token, fy)
              .then((data) => ({ found: true as const, data }))
              .catch((err) => {
                if (err instanceof BackendApiError && err.isNotFound) {
                  return { found: false as const };
                }
                throw err;
              })
          : Promise.resolve({ found: false as const }),
      ]);

      const emptyGig = createEmptyUserState('gig');
      setGigProfileInitialized(gigProfileRes.found);
      setDeductionsInitialized(gigDedRes.found);
      setState((prev) => ({
        ...prev,
        gig: {
          ...(gigProfileRes.found ? gigProfileRes.data : emptyGig.gig),
          streams: streamsRes.items,
          expenses: expensesRes.items,
        },
        taxDeductions: gigDedRes.found ? gigDedRes.data : emptyGig.taxDeductions,
      }));
      setBackendHealth('online');
      await runBackendCalculation({
        token,
        persona: 'gig',
        financialYear: fy,
        organizationId: null,
        hasModuleConsent: gigGranted,
      });
    } catch (err) {
      if (handleBackendFailure(err)) {
        setCalculationSnapshot(emptyCalculationSnapshot('idle'));
        setCalculationIsStale(false);
        return;
      }
      const message =
        err instanceof Error
          ? err.message
          : 'Failed to load tax inputs for the selected financial year.';
      setTaxInputsError(message);
      if (calcSeq === calcRequestSeqRef.current) {
        setCalculationSnapshot(emptyCalculationSnapshot('error', message));
        setCalculationIsStale(false);
      }
    } finally {
      setIsLoadingTaxInputs(false);
    }
  };

  const reloadTaxInputs = async (): Promise<void> => {
    const token = storageApi.loadAuthToken();
    if (!token || !session.signedIn) return;
    await loadTaxInputsFromBackend(token, session, selectedTaxYearRef.current, selectedOrgIdRef.current);
  };

  const verifySession = async (): Promise<boolean> => {
    const token = storageApi.loadAuthToken();
    if (!token) {
      setIsVerifyingSession(false);
      setSession((prev) => ({ ...prev, signedIn: false }));
      return false;
    }

    try {
      const me = await backendAuthApi.me(token);
      setBackendHealth('online');
      const saved = storageApi.loadSession();
      const matchedDemo = resolveDemoPersonaByEmail(me.email);
      const resolvedPersona: AccountPersona = matchedDemo ?? saved?.persona ?? 'individual';
      const isDemoAccount = Boolean(matchedDemo);

      const verifiedSession: UserSession = {
        signedIn: true,
        userId: me.id,
        persona: resolvedPersona,
        email: me.email,
        fullName: me.displayName,
        isDemoAccount,
        expiresAt: saved?.expiresAt,
      };
      setSession(verifiedSession);
      storageApi.saveSession(verifiedSession);
      const base = buildBaseWorkspaceState(verifiedSession);
      setState(base);
      setSelectedTaxYear(base.selectedFY);
      setAuthNotice(null);
      await Promise.all([
        loadPersonalFinanceFromBackend(token, verifiedSession),
        loadTaxInputsFromBackend(token, verifiedSession, base.selectedFY, selectedOrgIdRef.current),
      ]);
      return true;
    } catch (err) {
      if (err instanceof BackendApiError && err.isAuthFailure) {
        storageApi.clearAuthToken();
        storageApi.clearSession();
        setSession(defaultSignedOutSession());
        setAuthNotice({
          type: 'expired',
          message: 'Your session expired or was invalid. Please sign in again.',
        });
        return false;
      }
      setBackendHealth('offline');
      setSession((prev) => ({ ...prev, signedIn: false }));
      setAuthNotice({
        type: 'unavailable',
        message:
          err instanceof Error
            ? err.message
            : 'TaxSphere backend is unavailable on localhost:8080.',
      });
      return false;
    } finally {
      setIsVerifyingSession(false);
    }
  };

  useEffect(() => {
    void refreshBackendHealth();
    void verifySession();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Re-verify session automatically right after the short-lived JWT expiry timestamp
  useEffect(() => {
    if (!session.signedIn || !session.expiresAt) return;
    const expiryMs = Date.parse(session.expiresAt);
    if (!Number.isFinite(expiryMs)) return;
    const delayMs = Math.max(1_000, expiryMs - Date.now() + 1_500);
    const timer = window.setTimeout(() => {
      void verifySession();
    }, delayMs);
    return () => window.clearTimeout(timer);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [session.signedIn, session.expiresAt]);

  useEffect(() => {
    if (!session.signedIn) return;
    const stripped = stripPersonalFinanceForDeferredCache(state);
    if (session.isDemoAccount && state.isDemoData) {
      storageApi.saveDemoState(state.persona, stripped);
    } else if (!session.isDemoAccount && !state.isDemoData) {
      storageApi.saveUserState(state.persona, session.email || state.profile.email, stripped);
    }
  }, [state, session.signedIn, session.isDemoAccount, session.email]);

  useEffect(() => {
    if (session.signedIn) {
      storageApi.saveSession(session);
    }
  }, [session]);

  const calculationStatus = calculationSnapshot.status;
  const calculationError = calculationSnapshot.error;
  const calculationMetadata = calculationSnapshot.metadata;
  const salarySummary = calculationSnapshot.salarySummary;
  const taxComparison = calculationSnapshot.taxComparison;
  const gigTaxSummary = calculationSnapshot.gigTaxSummary;
  const corporateTaxSummary = calculationSnapshot.corporateTaxSummary;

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
      if (gigTaxSummary && gigTaxSummary.annualGrossReceipts > 0) {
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
      }
    } else if (state.persona === 'corporate') {
      if (corporateTaxSummary && corporateTaxSummary.totalHeadcount > 0) {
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
      }
      if (corporateTaxSummary && corporateTaxSummary.gstSummary.totalOutputGst > 0) {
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
      }
    } else {
      if (taxComparison && taxComparison.netTaxPayableOrRefund > 0) {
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
      if (salarySummary && salarySummary.monthlyTakeHome > 0) {
        items.push({
          id: 'notif-salary-credit',
          title: 'Monthly Salary Summary',
          message: `Estimated monthly take-home salary of ${formatINR(
            salarySummary.monthlyTakeHome
          )}${state.profile.employerName ? ` from ${state.profile.employerName}` : ''}.`,
          date: '2026-03-31',
          category: 'Salary',
          priority: 'low',
          read: state.readNotificationIds.includes('notif-salary-credit'),
          targetRoute: '/salary',
        });
      }
    }

    return items;
  }, [
    insuranceSummary.upcomingRenewals,
    state.persona,
    state.readNotificationIds,
    state.selectedFY,
    state.profile.employerName,
    gigTaxSummary,
    corporateTaxSummary,
    taxComparison,
    salarySummary,
  ]);

  const unreadNotificationCount = useMemo(
    () => notifications.filter((n) => !n.read).length,
    [notifications]
  );

  const refreshAiStatus = async (): Promise<AiStatusDto | null> => {
    const token = storageApi.loadAuthToken();
    if (!token || !session.signedIn) return null;
    setIsLoadingAiStatus(true);
    setAiStatusError(null);
    try {
      const status = await backendAiApi.getStatus(token);
      setBackendHealth('online');
      setAiStatus(status);
      return status;
    } catch (err) {
      if (handleBackendFailure(err)) {
        return null;
      }
      setAiStatusError(
        err instanceof Error ? err.message : 'Unable to probe local Ollama AI status.'
      );
      return null;
    } finally {
      setIsLoadingAiStatus(false);
    }
  };

  const askTaxAi = async (params: {
    question: string;
    includeFinancialContext: boolean;
  }): Promise<AiExplanationDto<unknown>> => {
    const token = requireAuthToken();
    const persona = stateRef.current.persona;
    try {
      const response = await requestAiTaxExplanation({
        persona,
        financialYear: selectedTaxYearRef.current,
        organizationId: selectedOrgIdRef.current,
        question: params.question,
        includeFinancialContext: params.includeFinancialContext,
        hasAiContextConsent: hasAiContextConsentRef.current,
        hasModuleConsent: resolveActiveConsentFlag(persona),
        token,
      });
      setBackendHealth('online');
      return response;
    } catch (err) {
      handleBackendFailure(err);
      throw err;
    }
  };

  const openAiDrawer = (prompt?: string) => {
    setAiInitialPrompt(prompt ?? null);
    setIsAiDrawerOpen(true);
    void refreshAiStatus();
  };

  const closeAiDrawer = () => {
    setIsAiDrawerOpen(false);
    setAiInitialPrompt(null);
  };

  const setFinancialYear = (fy: string) => {
    setSelectedTaxYear(fy);
    if (isSupportedFinancialYear(fy)) {
      setState((prev) => ({ ...prev, selectedFY: fy }));
    }
    const token = storageApi.loadAuthToken();
    if (token && session.signedIn) {
      void loadTaxInputsFromBackend(token, session, fy, selectedOrgIdRef.current);
    }
  };

  const selectOrganization = (orgId: string) => {
    setSelectedOrganizationId(orgId);
    const token = storageApi.loadAuthToken();
    if (token && session.signedIn) {
      void loadTaxInputsFromBackend(token, session, selectedTaxYearRef.current, orgId);
    }
  };

  const grantUserConsent = async (purpose: ConsentPurposeCode, note?: string): Promise<void> => {
    const token = requireAuthToken();
    try {
      await backendConsentsApi.grantMyConsent(token, purpose, note);
      if (purpose === 'AI_FINANCIAL_CONTEXT') {
        const consents = await backendConsentsApi.listMyConsents(token);
        setUserConsents(consents);
        return;
      }
      await loadTaxInputsFromBackend(token, session, selectedTaxYearRef.current, selectedOrgIdRef.current);
    } catch (err) {
      handleBackendFailure(err);
      throw err;
    }
  };

  const revokeUserConsent = async (purpose: ConsentPurposeCode, reason?: string): Promise<void> => {
    const token = requireAuthToken();
    try {
      await backendConsentsApi.revokeMyConsent(token, purpose, reason);
      if (purpose === 'AI_FINANCIAL_CONTEXT') {
        const consents = await backendConsentsApi.listMyConsents(token);
        setUserConsents(consents);
        return;
      }
      await loadTaxInputsFromBackend(token, session, selectedTaxYearRef.current, selectedOrgIdRef.current);
    } catch (err) {
      handleBackendFailure(err);
      throw err;
    }
  };

  const createOrganization = async (params: {
    name: string;
    gstin?: string;
    pan?: string;
    tan?: string;
  }): Promise<OrganizationDto> => {
    const token = requireAuthToken();
    try {
      const created = await backendOrganizationsApi.create(token, params);
      setSelectedOrganizationId(created.id);
      await loadTaxInputsFromBackend(token, session, selectedTaxYearRef.current, created.id);
      return created;
    } catch (err) {
      handleBackendFailure(err);
      throw err;
    }
  };

  const grantOrganizationConsent = async (
    organizationId: string,
    purpose: ConsentPurposeCode,
    note?: string
  ): Promise<void> => {
    const token = requireAuthToken();
    try {
      await backendConsentsApi.grantOrganizationConsent(token, organizationId, purpose, note);
      if (purpose === 'AI_FINANCIAL_CONTEXT') {
        const orgConsentList = await backendConsentsApi.listOrganizationConsents(
          token,
          organizationId
        );
        setOrgConsents(orgConsentList);
        return;
      }
      await loadTaxInputsFromBackend(token, session, selectedTaxYearRef.current, organizationId);
    } catch (err) {
      handleBackendFailure(err);
      throw err;
    }
  };

  const revokeOrganizationConsent = async (
    organizationId: string,
    purpose: ConsentPurposeCode,
    reason?: string
  ): Promise<void> => {
    const token = requireAuthToken();
    try {
      await backendConsentsApi.revokeOrganizationConsent(token, organizationId, purpose, reason);
      if (purpose === 'AI_FINANCIAL_CONTEXT') {
        const orgConsentList = await backendConsentsApi.listOrganizationConsents(
          token,
          organizationId
        );
        setOrgConsents(orgConsentList);
        return;
      }
      await loadTaxInputsFromBackend(token, session, selectedTaxYearRef.current, organizationId);
    } catch (err) {
      handleBackendFailure(err);
      throw err;
    }
  };

  const saveProfile = async (nextProfile: UserProfile): Promise<UserProfile> => {
    const token = requireAuthToken();
    const prevProfile = stateRef.current.profile;
    try {
      const saved = await backendProfileApi.update(token, nextProfile, nextProfile.avatarUrl);
      setBackendHealth('online');
      setProfileInitialized(saved.profileInitialized);
      setPersonalFinanceError(null);
      setState((prev) => ({
        ...prev,
        profile: {
          ...saved.profile,
          gstin: nextProfile.gstin ?? prev.profile.gstin,
          cin: nextProfile.cin ?? prev.profile.cin,
        },
      }));
      if (
        prevProfile.preferredRegime !== saved.profile.preferredRegime ||
        prevProfile.isMetroCity !== saved.profile.isMetroCity
      ) {
        if (stateRef.current.persona !== 'corporate') {
          await triggerRecalculationFromState(token, stateRef.current.persona);
        }
      }
      return saved.profile;
    } catch (err) {
      handleBackendFailure(err);
      throw err;
    }
  };

  const updateProfile = async (patch: Partial<UserProfile>): Promise<void> => {
    const previous = stateRef.current.profile;
    const merged: UserProfile = { ...previous, ...patch };
    setState((prev) => ({ ...prev, profile: merged }));
    try {
      await saveProfile(merged);
    } catch (err) {
      setState((prev) => ({ ...prev, profile: previous }));
      if (!(err instanceof BackendApiError && err.isAuthFailure)) {
        setPersonalFinanceError(
          err instanceof Error ? err.message : 'Failed to save profile preference to PostgreSQL.'
        );
      }
    }
  };

  const updateSalary = async (patch: Partial<SalaryStructure>): Promise<SalaryStructure> => {
    const token = requireAuthToken();
    const merged: SalaryStructure = { ...stateRef.current.salary, ...patch };
    try {
      const saved = await backendIndividualTaxInputsApi.upsertSalary(
        token,
        selectedTaxYearRef.current,
        merged
      );
      setBackendHealth('online');
      setSalaryInitialized(true);
      setState((prev) => ({ ...prev, salary: saved }));
      await triggerRecalculationFromState(token, 'individual');
      return saved;
    } catch (err) {
      handleBackendFailure(err);
      throw err;
    }
  };

  const updateGigProfile = async (patch: Partial<GigProfileCore>): Promise<GigProfileCore> => {
    const token = requireAuthToken();
    const current = stateRef.current.gig;
    const merged: GigProfileCore = {
      professionTitle: current.professionTitle,
      presumptiveScheme: current.presumptiveScheme,
      gstRegistered: current.gstRegistered,
      gstThreshold: current.gstThreshold,
      quarterlyAdvancePaid: current.quarterlyAdvancePaid,
      ...patch,
    };
    try {
      const saved = await backendGigTaxInputsApi.upsertProfile(
        token,
        selectedTaxYearRef.current,
        merged
      );
      setBackendHealth('online');
      setGigProfileInitialized(true);
      setState((prev) => ({
        ...prev,
        gig: {
          ...prev.gig,
          ...saved,
        },
      }));
      await triggerRecalculationFromState(token, 'gig');
      return saved;
    } catch (err) {
      handleBackendFailure(err);
      throw err;
    }
  };

  const addGigStream = async (stream: Omit<GigIncomeStream, 'id'>): Promise<GigIncomeStream> => {
    const token = requireAuthToken();
    try {
      const created = await backendGigTaxInputsApi.createStream(
        token,
        selectedTaxYearRef.current,
        stream
      );
      setBackendHealth('online');
      setState((prev) => ({
        ...prev,
        gig: {
          ...prev.gig,
          streams: [created, ...prev.gig.streams],
        },
      }));
      await triggerRecalculationFromState(token, 'gig');
      return created;
    } catch (err) {
      handleBackendFailure(err);
      throw err;
    }
  };

  const updateGigStream = async (
    id: string,
    patch: Partial<GigIncomeStream>
  ): Promise<GigIncomeStream> => {
    const token = requireAuthToken();
    const existing = stateRef.current.gig.streams.find((s) => s.id === id);
    if (!existing) {
      throw new Error('Gig income stream not found.');
    }
    const merged: Omit<GigIncomeStream, 'id'> = { ...existing, ...patch };
    try {
      const updated = await backendGigTaxInputsApi.updateStream(
        token,
        id,
        selectedTaxYearRef.current,
        merged
      );
      setBackendHealth('online');
      setState((prev) => ({
        ...prev,
        gig: {
          ...prev.gig,
          streams: prev.gig.streams.map((s) => (s.id === id ? updated : s)),
        },
      }));
      await triggerRecalculationFromState(token, 'gig');
      return updated;
    } catch (err) {
      handleBackendFailure(err);
      throw err;
    }
  };

  const deleteGigStream = async (id: string): Promise<void> => {
    const token = requireAuthToken();
    try {
      await backendGigTaxInputsApi.deleteStream(token, id);
      setBackendHealth('online');
      setState((prev) => ({
        ...prev,
        gig: {
          ...prev.gig,
          streams: prev.gig.streams.filter((s) => s.id !== id),
        },
      }));
      await triggerRecalculationFromState(token, 'gig');
    } catch (err) {
      handleBackendFailure(err);
      throw err;
    }
  };

  const addGigExpense = async (expense: Omit<GigExpenseRecord, 'id'>): Promise<GigExpenseRecord> => {
    const token = requireAuthToken();
    try {
      const created = await backendGigTaxInputsApi.createExpense(
        token,
        selectedTaxYearRef.current,
        expense
      );
      setBackendHealth('online');
      setState((prev) => ({
        ...prev,
        gig: {
          ...prev.gig,
          expenses: [created, ...prev.gig.expenses],
        },
      }));
      await triggerRecalculationFromState(token, 'gig');
      return created;
    } catch (err) {
      handleBackendFailure(err);
      throw err;
    }
  };

  const updateGigExpense = async (
    id: string,
    patch: Partial<GigExpenseRecord>
  ): Promise<GigExpenseRecord> => {
    const token = requireAuthToken();
    const existing = stateRef.current.gig.expenses.find((e) => e.id === id);
    if (!existing) {
      throw new Error('Gig expense record not found.');
    }
    const merged: Omit<GigExpenseRecord, 'id'> = { ...existing, ...patch };
    try {
      const updated = await backendGigTaxInputsApi.updateExpense(
        token,
        id,
        selectedTaxYearRef.current,
        merged
      );
      setBackendHealth('online');
      setState((prev) => ({
        ...prev,
        gig: {
          ...prev.gig,
          expenses: prev.gig.expenses.map((e) => (e.id === id ? updated : e)),
        },
      }));
      await triggerRecalculationFromState(token, 'gig');
      return updated;
    } catch (err) {
      handleBackendFailure(err);
      throw err;
    }
  };

  const deleteGigExpense = async (id: string): Promise<void> => {
    const token = requireAuthToken();
    try {
      await backendGigTaxInputsApi.deleteExpense(token, id);
      setBackendHealth('online');
      setState((prev) => ({
        ...prev,
        gig: {
          ...prev.gig,
          expenses: prev.gig.expenses.filter((e) => e.id !== id),
        },
      }));
      await triggerRecalculationFromState(token, 'gig');
    } catch (err) {
      handleBackendFailure(err);
      throw err;
    }
  };

  const requireSelectedOrgId = (): string => {
    const orgId = selectedOrgIdRef.current;
    if (!orgId) {
      throw new Error('Create or select an organization before saving corporate tax inputs.');
    }
    return orgId;
  };

  const updateCorporateData = async (
    patch: Partial<CorporateSummaryCore>
  ): Promise<CorporateSummaryCore> => {
    const token = requireAuthToken();
    const orgId = requireSelectedOrgId();
    const cur = stateRef.current.corporate;
    const merged: CorporateSummaryCore = {
      companyName: cur.companyName,
      cin: cur.cin,
      gstin: cur.gstin,
      tan: cur.tan,
      incorporationDate: cur.incorporationDate,
      taxSection: cur.taxSection,
      annualGrossRevenue: cur.annualGrossRevenue,
      annualOperatingExpenses: cur.annualOperatingExpenses,
      annualDepreciationITAct: cur.annualDepreciationITAct,
      annualInterestExpense: cur.annualInterestExpense,
      previousYearRevenue: cur.previousYearRevenue,
      advanceTaxPaidCorporate: cur.advanceTaxPaidCorporate,
      tdsReceivable26AS: cur.tdsReceivable26AS,
      ...patch,
    };
    try {
      const saved = await backendCorporateTaxInputsApi.upsertSummary(
        token,
        orgId,
        selectedTaxYearRef.current,
        merged
      );
      setBackendHealth('online');
      setCorporateSummaryInitialized(true);
      setState((prev) => ({
        ...prev,
        corporate: {
          ...prev.corporate,
          ...saved,
        },
      }));
      await triggerRecalculationFromState(token, 'corporate');
      return saved;
    } catch (err) {
      handleBackendFailure(err);
      throw err;
    }
  };

  const addCorporateDepartment = async (
    dept: Omit<CorporateDepartmentPayroll, 'id'>
  ): Promise<CorporateDepartmentPayroll> => {
    const token = requireAuthToken();
    const orgId = requireSelectedOrgId();
    try {
      const created = await backendCorporateTaxInputsApi.createDepartment(
        token,
        orgId,
        selectedTaxYearRef.current,
        dept
      );
      setBackendHealth('online');
      setState((prev) => ({
        ...prev,
        corporate: {
          ...prev.corporate,
          departments: [created, ...prev.corporate.departments],
        },
      }));
      await triggerRecalculationFromState(token, 'corporate');
      return created;
    } catch (err) {
      handleBackendFailure(err);
      throw err;
    }
  };

  const updateCorporateDepartment = async (
    id: string,
    patch: Partial<CorporateDepartmentPayroll>
  ): Promise<CorporateDepartmentPayroll> => {
    const token = requireAuthToken();
    const orgId = requireSelectedOrgId();
    const existing = stateRef.current.corporate.departments.find((d) => d.id === id);
    if (!existing) {
      throw new Error('Corporate payroll department not found.');
    }
    const merged: Omit<CorporateDepartmentPayroll, 'id'> = { ...existing, ...patch };
    try {
      const updated = await backendCorporateTaxInputsApi.updateDepartment(
        token,
        orgId,
        id,
        selectedTaxYearRef.current,
        merged
      );
      setBackendHealth('online');
      setState((prev) => ({
        ...prev,
        corporate: {
          ...prev.corporate,
          departments: prev.corporate.departments.map((d) => (d.id === id ? updated : d)),
        },
      }));
      await triggerRecalculationFromState(token, 'corporate');
      return updated;
    } catch (err) {
      handleBackendFailure(err);
      throw err;
    }
  };

  const deleteCorporateDepartment = async (id: string): Promise<void> => {
    const token = requireAuthToken();
    const orgId = requireSelectedOrgId();
    try {
      await backendCorporateTaxInputsApi.deleteDepartment(token, orgId, id);
      setBackendHealth('online');
      setState((prev) => ({
        ...prev,
        corporate: {
          ...prev.corporate,
          departments: prev.corporate.departments.filter((d) => d.id !== id),
        },
      }));
      await triggerRecalculationFromState(token, 'corporate');
    } catch (err) {
      handleBackendFailure(err);
      throw err;
    }
  };

  const upsertCorporateGstQuarter = async (
    quarterInput: CorporateGstQuarter
  ): Promise<CorporateGstQuarter> => {
    const token = requireAuthToken();
    const orgId = requireSelectedOrgId();
    try {
      const saved = await backendCorporateTaxInputsApi.upsertGstQuarter(
        token,
        orgId,
        selectedTaxYearRef.current,
        quarterInput
      );
      const targetCode = normalizeQuarterCodeForBackend(saved.quarter);
      setBackendHealth('online');
      setState((prev) => {
        const filtered = prev.corporate.gstQuarters.filter(
          (q) => normalizeQuarterCodeForBackend(q.quarter) !== targetCode
        );
        const nextQuarters = [...filtered, saved].sort((a, b) =>
          normalizeQuarterCodeForBackend(a.quarter).localeCompare(
            normalizeQuarterCodeForBackend(b.quarter)
          )
        );
        return {
          ...prev,
          corporate: {
            ...prev.corporate,
            gstQuarters: nextQuarters,
          },
        };
      });
      await triggerRecalculationFromState(token, 'corporate');
      return saved;
    } catch (err) {
      handleBackendFailure(err);
      throw err;
    }
  };

  const updateTaxDeductions = async (
    patch: Partial<TaxDeductionsInput>
  ): Promise<TaxDeductionsInput> => {
    const token = requireAuthToken();
    const merged: TaxDeductionsInput = { ...stateRef.current.taxDeductions, ...patch };
    try {
      const saved = await backendIndividualTaxInputsApi.upsertDeductions(
        token,
        selectedTaxYearRef.current,
        merged
      );
      setBackendHealth('online');
      setDeductionsInitialized(true);
      setState((prev) => ({ ...prev, taxDeductions: saved }));
      await triggerRecalculationFromState(token, stateRef.current.persona);
      return saved;
    } catch (err) {
      handleBackendFailure(err);
      throw err;
    }
  };

  const addInvestment = async (record: Omit<InvestmentRecord, 'id'>): Promise<InvestmentRecord> => {
    const token = requireAuthToken();
    try {
      const created = await backendInvestmentsApi.create(token, record);
      setBackendHealth('online');
      setState((prev) => ({
        ...prev,
        investments: [created, ...prev.investments],
      }));
      return created;
    } catch (err) {
      handleBackendFailure(err);
      throw err;
    }
  };

  const updateInvestment = async (
    id: string,
    patch: Partial<InvestmentRecord>
  ): Promise<InvestmentRecord> => {
    const token = requireAuthToken();
    const existing = stateRef.current.investments.find((i) => i.id === id);
    if (!existing) {
      throw new Error('Investment record not found in active workspace.');
    }
    const merged: Omit<InvestmentRecord, 'id'> = { ...existing, ...patch };
    try {
      const updated = await backendInvestmentsApi.update(token, id, merged);
      setBackendHealth('online');
      setState((prev) => ({
        ...prev,
        investments: prev.investments.map((i) => (i.id === id ? updated : i)),
      }));
      return updated;
    } catch (err) {
      handleBackendFailure(err);
      throw err;
    }
  };

  const deleteInvestment = async (id: string): Promise<void> => {
    const token = requireAuthToken();
    try {
      await backendInvestmentsApi.delete(token, id);
      setBackendHealth('online');
      setState((prev) => ({
        ...prev,
        investments: prev.investments.filter((i) => i.id !== id),
      }));
    } catch (err) {
      handleBackendFailure(err);
      throw err;
    }
  };

  const addInsurance = async (policy: Omit<InsurancePolicy, 'id'>): Promise<InsurancePolicy> => {
    const token = requireAuthToken();
    try {
      const created = await backendInsuranceApi.create(token, policy);
      setBackendHealth('online');
      setState((prev) => ({
        ...prev,
        insurance: [created, ...prev.insurance],
      }));
      return created;
    } catch (err) {
      handleBackendFailure(err);
      throw err;
    }
  };

  const updateInsurance = async (
    id: string,
    patch: Partial<InsurancePolicy>
  ): Promise<InsurancePolicy> => {
    const token = requireAuthToken();
    const existing = stateRef.current.insurance.find((p) => p.id === id);
    if (!existing) {
      throw new Error('Insurance policy not found in active workspace.');
    }
    const merged: Omit<InsurancePolicy, 'id'> = { ...existing, ...patch };
    try {
      const updated = await backendInsuranceApi.update(token, id, merged);
      setBackendHealth('online');
      setState((prev) => ({
        ...prev,
        insurance: prev.insurance.map((p) => (p.id === id ? updated : p)),
      }));
      return updated;
    } catch (err) {
      handleBackendFailure(err);
      throw err;
    }
  };

  const deleteInsurance = async (id: string): Promise<void> => {
    const token = requireAuthToken();
    try {
      await backendInsuranceApi.delete(token, id);
      setBackendHealth('online');
      setState((prev) => ({
        ...prev,
        insurance: prev.insurance.filter((p) => p.id !== id),
      }));
    } catch (err) {
      handleBackendFailure(err);
      throw err;
    }
  };

  const addAsset = async (asset: Omit<AssetRecord, 'id'>): Promise<AssetRecord> => {
    const token = requireAuthToken();
    try {
      const created = await backendAssetsApi.create(token, asset);
      setBackendHealth('online');
      setState((prev) => ({
        ...prev,
        assets: [created, ...prev.assets],
      }));
      return created;
    } catch (err) {
      handleBackendFailure(err);
      throw err;
    }
  };

  const updateAsset = async (id: string, patch: Partial<AssetRecord>): Promise<AssetRecord> => {
    const token = requireAuthToken();
    const existing = stateRef.current.assets.find((a) => a.id === id);
    if (!existing) {
      throw new Error('Asset record not found in active workspace.');
    }
    const merged: Omit<AssetRecord, 'id'> = { ...existing, ...patch };
    try {
      const updated = await backendAssetsApi.update(token, id, merged);
      setBackendHealth('online');
      setState((prev) => ({
        ...prev,
        assets: prev.assets.map((a) => (a.id === id ? updated : a)),
      }));
      return updated;
    } catch (err) {
      handleBackendFailure(err);
      throw err;
    }
  };

  const deleteAsset = async (id: string): Promise<void> => {
    const token = requireAuthToken();
    try {
      await backendAssetsApi.delete(token, id);
      setBackendHealth('online');
      setState((prev) => ({
        ...prev,
        assets: prev.assets.filter((a) => a.id !== id),
      }));
    } catch (err) {
      handleBackendFailure(err);
      throw err;
    }
  };

  const addLiability = async (
    liability: Omit<LiabilityRecord, 'id'>
  ): Promise<LiabilityRecord> => {
    const token = requireAuthToken();
    try {
      const created = await backendLiabilitiesApi.create(token, liability);
      setBackendHealth('online');
      setState((prev) => ({
        ...prev,
        liabilities: [created, ...prev.liabilities],
      }));
      return created;
    } catch (err) {
      handleBackendFailure(err);
      throw err;
    }
  };

  const updateLiability = async (
    id: string,
    patch: Partial<LiabilityRecord>
  ): Promise<LiabilityRecord> => {
    const token = requireAuthToken();
    const existing = stateRef.current.liabilities.find((l) => l.id === id);
    if (!existing) {
      throw new Error('Liability record not found in active workspace.');
    }
    const merged: Omit<LiabilityRecord, 'id'> = { ...existing, ...patch };
    try {
      const updated = await backendLiabilitiesApi.update(token, id, merged);
      setBackendHealth('online');
      setState((prev) => ({
        ...prev,
        liabilities: prev.liabilities.map((l) => (l.id === id ? updated : l)),
      }));
      return updated;
    } catch (err) {
      handleBackendFailure(err);
      throw err;
    }
  };

  const deleteLiability = async (id: string): Promise<void> => {
    const token = requireAuthToken();
    try {
      await backendLiabilitiesApi.delete(token, id);
      setBackendHealth('online');
      setState((prev) => ({
        ...prev,
        liabilities: prev.liabilities.filter((l) => l.id !== id),
      }));
    } catch (err) {
      handleBackendFailure(err);
      throw err;
    }
  };

  const addTransaction = async (
    txn: Omit<TransactionRecord, 'id'>
  ): Promise<TransactionRecord> => {
    const token = requireAuthToken();
    try {
      const created = await backendTransactionsApi.create(token, txn);
      setBackendHealth('online');
      setState((prev) => ({
        ...prev,
        transactions: [created, ...prev.transactions],
      }));
      return created;
    } catch (err) {
      handleBackendFailure(err);
      throw err;
    }
  };

  const updateTransaction = async (
    id: string,
    patch: Partial<TransactionRecord>
  ): Promise<TransactionRecord> => {
    const token = requireAuthToken();
    const existing = stateRef.current.transactions.find((t) => t.id === id);
    if (!existing) {
      throw new Error('Transaction record not found in active workspace.');
    }
    const merged: Omit<TransactionRecord, 'id'> = { ...existing, ...patch };
    try {
      const updated = await backendTransactionsApi.update(token, id, merged);
      setBackendHealth('online');
      setState((prev) => ({
        ...prev,
        transactions: prev.transactions.map((t) => (t.id === id ? updated : t)),
      }));
      return updated;
    } catch (err) {
      handleBackendFailure(err);
      throw err;
    }
  };

  const deleteTransaction = async (id: string): Promise<void> => {
    const token = requireAuthToken();
    try {
      await backendTransactionsApi.delete(token, id);
      setBackendHealth('online');
      setState((prev) => ({
        ...prev,
        transactions: prev.transactions.filter((t) => t.id !== id),
      }));
    } catch (err) {
      handleBackendFailure(err);
      throw err;
    }
  };

  const loadTransactionsPage = async (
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
  ): Promise<PagedResponse<TransactionRecord>> => {
    const token = requireAuthToken();
    try {
      const result = await backendTransactionsApi.listPage(token, params);
      setBackendHealth('online');
      return result;
    } catch (err) {
      handleBackendFailure(err);
      throw err;
    }
  };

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

  const resetDemoData = (seed?: number | string) => {
    // Only reset/regenerate client-side ITR checklist/history preview state inside demo mode;
    // never overwrite PostgreSQL-backed profile, personal-finance, or tax-input records.
    if (!session.isDemoAccount && !state.isDemoData) {
      return;
    }
    const fresh = createInitialDemoState(state.persona, seed ?? DEFAULT_DEMO_SEED);
    storageApi.clearDemoState(state.persona);
    setState((prev) => ({
      ...fresh,
      profile: prev.profile,
      salary: prev.salary,
      gig: prev.gig,
      corporate: prev.corporate,
      taxDeductions: prev.taxDeductions,
      investments: prev.investments,
      insurance: prev.insurance,
      assets: prev.assets,
      liabilities: prev.liabilities,
      transactions: prev.transactions,
    }));
  };

  const regenerateDemoData = () => {
    const nextSeed = Date.now() ^ Math.floor(Math.random() * 100_000);
    resetDemoData(nextSeed);
  };

  const signOutToAuth = () => {
    calcRequestSeqRef.current += 1;
    storageApi.clearAuthToken();
    storageApi.clearSession();
    setAuthNotice(null);
    setPersonalFinanceError(null);
    setTaxInputsError(null);
    setProfileInitialized(false);
    setUserConsents([]);
    setOrganizations([]);
    setSelectedOrganizationId(null);
    setOrgConsents([]);
    setCalculationSnapshot(emptyCalculationSnapshot('idle'));
    setCalculationIsStale(false);
    setAiStatus(null);
    setAiStatusError(null);
    setSession(defaultSignedOutSession());
  };

  const loginWithBackend = async ({
    email,
    password,
    persona,
  }: {
    email: string;
    password: string;
    persona: AccountPersona;
  }): Promise<void> => {
    const loginResp = await backendAuthApi.login({
      email: email.trim(),
      password,
    });
    setBackendHealth('online');
    storageApi.saveAuthToken(loginResp.accessToken);

    const matchedDemo = resolveDemoPersonaByEmail(loginResp.user.email);
    const resolvedPersona = matchedDemo ?? persona;
    const isDemoAccount = Boolean(matchedDemo);

    const nextSession: UserSession = {
      signedIn: true,
      userId: loginResp.user.id,
      persona: resolvedPersona,
      email: loginResp.user.email,
      fullName: loginResp.user.displayName,
      isDemoAccount,
      expiresAt: loginResp.expiresAt,
    };
    const baseState = buildBaseWorkspaceState(nextSession);
    setState(baseState);
    setSelectedTaxYear(baseState.selectedFY);
    storageApi.saveSession(nextSession);
    setSession(nextSession);
    setAuthNotice(null);
    await Promise.all([
      loadPersonalFinanceFromBackend(loginResp.accessToken, nextSession),
      loadTaxInputsFromBackend(loginResp.accessToken, nextSession, baseState.selectedFY),
    ]);
  };

  const registerWithBackend = async ({
    email,
    password,
    displayName,
    persona,
  }: {
    email: string;
    password: string;
    displayName: string;
    persona: AccountPersona;
  }): Promise<void> => {
    await backendAuthApi.register({
      email: email.trim(),
      password,
      displayName: displayName.trim(),
    });
    const loginResp = await backendAuthApi.login({
      email: email.trim(),
      password,
    });
    setBackendHealth('online');
    storageApi.saveAuthToken(loginResp.accessToken);

    const nextSession: UserSession = {
      signedIn: true,
      userId: loginResp.user.id,
      persona,
      email: loginResp.user.email,
      fullName: loginResp.user.displayName,
      isDemoAccount: false,
      expiresAt: loginResp.expiresAt,
    };
    // Newly registered real users MUST start with empty financial & tax records from PostgreSQL
    const emptyState = createEmptyUserState(persona, {
      fullName: loginResp.user.displayName,
      email: loginResp.user.email,
    });
    storageApi.saveSession(nextSession);
    setState(emptyState);
    setSelectedTaxYear(emptyState.selectedFY);
    setSession(nextSession);
    setAuthNotice(null);
    await Promise.all([
      loadPersonalFinanceFromBackend(loginResp.accessToken, nextSession),
      loadTaxInputsFromBackend(loginResp.accessToken, nextSession, emptyState.selectedFY),
    ]);
  };

  const buildAiFinancialContext = () => {
    const base = {
      activePersona: state.persona,
      isDemoDataset: state.isDemoData,
      financialYear: selectedTaxYear,
      assessmentYear: selectedAssessmentYear ?? 'Unsupported',
      taxCalculationAvailable: isSupportedTaxYear,
      unsupportedTaxYearMessage,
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
        gigTaxation: gigTaxSummary
          ? {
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
            }
          : null,
      };
    }

    if (state.persona === 'corporate') {
      return {
        ...base,
        corporateFinance: corporateTaxSummary
          ? {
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
            }
          : {
              companyName: state.corporate.companyName,
              cin: state.corporate.cin,
              gstin: state.corporate.gstin,
              taxSection: state.corporate.taxSection,
              calculationAvailable: false,
            },
      };
    }

    return {
      ...base,
      salary: salarySummary
        ? {
            grossMonthlySalary: salarySummary.grossMonthlySalary,
            monthlyTakeHome: salarySummary.monthlyTakeHome,
            annualCtc: salarySummary.annualCtc,
            grossAnnualIncome: salarySummary.grossAnnualIncome,
          }
        : null,
      taxComputation: taxComparison
        ? {
            recommendedRegime: taxComparison.recommendedRegime,
            savingsByChoosingRecommended: taxComparison.savingsAmount,
            hraExemption: taxComparison.hraExemption,
            oldRegimeTaxableIncome: taxComparison.oldRegime.taxableIncome,
            oldRegimeTotalTax: taxComparison.oldRegime.totalTaxLiability,
            newRegimeTaxableIncome: taxComparison.newRegime.taxableIncome,
            newRegimeTotalTax: taxComparison.newRegime.totalTaxLiability,
            tdsDeductedAnnual: taxComparison.tdsDeductedAnnual,
            netTaxPayableOrRefund: taxComparison.netTaxPayableOrRefund,
          }
        : null,
    };
  };

  return (
    <FinanceContext.Provider
      value={{
        state,
        session,
        isVerifyingSession,
        isLoadingPersonalFinance,
        personalFinanceError,
        profileInitialized,
        reloadPersonalFinance,
        selectedTaxYear,
        isSupportedTaxYear,
        selectedAssessmentYear,
        unsupportedTaxYearMessage,
        isLoadingTaxInputs,
        taxInputsError,
        salaryInitialized,
        deductionsInitialized,
        gigProfileInitialized,
        corporateSummaryInitialized,
        reloadTaxInputs,
        userConsents,
        hasPersonalAdvisoryConsent,
        hasGigProcessingConsent,
        hasAiFinancialContextConsent,
        organizations,
        selectedOrganization,
        selectedOrganizationId,
        selectOrganization,
        orgConsents,
        hasCorporateConsent,
        canEditCorporateTaxInputs,
        grantUserConsent,
        revokeUserConsent,
        createOrganization,
        grantOrganizationConsent,
        revokeOrganizationConsent,
        authNotice,
        backendHealth,
        refreshBackendHealth,
        clearAuthNotice,
        calculationStatus,
        calculationError,
        calculationMetadata,
        calculationIsStale,
        refreshCalculations,
        salarySummary,
        taxComparison,
        gigTaxSummary,
        corporateTaxSummary,
        aiStatus,
        isLoadingAiStatus,
        aiStatusError,
        refreshAiStatus,
        askTaxAi,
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
        saveProfile,
        updateSalary,
        updateGigProfile,
        addGigStream,
        updateGigStream,
        deleteGigStream,
        addGigExpense,
        updateGigExpense,
        deleteGigExpense,
        updateCorporateData,
        addCorporateDepartment,
        updateCorporateDepartment,
        deleteCorporateDepartment,
        upsertCorporateGstQuarter,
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
        loadTransactionsPage,
        addForm16Upload,
        toggleChecklistItem,
        updateCurrentItrMeta,
        markNotificationRead,
        markAllNotificationsRead,
        resetDemoData,
        regenerateDemoData,
        signOutToAuth,
        loginWithBackend,
        registerWithBackend,
        verifySession,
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
