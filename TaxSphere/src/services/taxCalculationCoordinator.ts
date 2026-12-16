import {
  BackendApiError,
  backendAiApi,
  backendCalculationsApi,
  type AiExplanationDto,
  type ConsentPurposeCode,
  type RuleMetadataDto,
  type SalarySummaryDto,
} from './api.ts';
import type { AccountPersona } from '../types/finance.ts';
import type {
  CorporateTaxSummary,
  GigTaxSummary,
  TaxComparisonResult,
} from '../utils/indianTaxEngine.ts';
import {
  describeUnsupportedFinancialYear,
  isSupportedFinancialYear,
} from '../utils/taxYear.ts';

export type CalculationStatus =
  | 'idle'
  | 'loading'
  | 'ready'
  | 'unsupported_year'
  | 'consent_required'
  | 'org_required'
  | 'missing_inputs'
  | 'engine_unavailable'
  | 'error';

export interface AuthoritativeCalculationSnapshot {
  status: CalculationStatus;
  error: string | null;
  metadata: RuleMetadataDto | null;
  salarySummary: SalarySummaryDto | null;
  taxComparison: TaxComparisonResult | null;
  gigTaxSummary: GigTaxSummary | null;
  corporateTaxSummary: CorporateTaxSummary | null;
}

export function emptyCalculationSnapshot(
  status: CalculationStatus = 'idle',
  error: string | null = null
): AuthoritativeCalculationSnapshot {
  return {
    status,
    error,
    metadata: null,
    salarySummary: null,
    taxComparison: null,
    gigTaxSummary: null,
    corporateTaxSummary: null,
  };
}

export function getRequiredCalculationConsentPurpose(
  persona: AccountPersona
): ConsentPurposeCode {
  if (persona === 'corporate') return 'CORPORATE_RECONCILIATION';
  if (persona === 'gig') return 'GIG_TAX_PROCESSING';
  return 'PERSONAL_TAX_ADVISORY';
}

export type CalculationApiClient = Pick<
  typeof backendCalculationsApi,
  'calculateIndividual' | 'calculateGig' | 'calculateCorporate'
>;

export async function resolveAuthoritativeCalculation(params: {
  persona: AccountPersona;
  financialYear: string;
  organizationId: string | null;
  hasModuleConsent: boolean;
  token: string | null;
  api?: CalculationApiClient;
}): Promise<AuthoritativeCalculationSnapshot> {
  const {
    persona,
    financialYear,
    organizationId,
    hasModuleConsent,
    token,
    api = backendCalculationsApi,
  } = params;

  if (!isSupportedFinancialYear(financialYear)) {
    return emptyCalculationSnapshot(
      'unsupported_year',
      describeUnsupportedFinancialYear(financialYear)
    );
  }

  if (persona === 'corporate' && !organizationId) {
    return emptyCalculationSnapshot(
      'org_required',
      'Create or select an organization to compute corporate taxes.'
    );
  }

  if (!hasModuleConsent) {
    const purpose = getRequiredCalculationConsentPurpose(persona);
    return emptyCalculationSnapshot(
      'consent_required',
      `Explicit consent (${purpose}) is required before backend tax calculations can run for ${financialYear}.`
    );
  }

  if (!token) {
    return emptyCalculationSnapshot(
      'idle',
      'Sign in to run backend deterministic tax calculations.'
    );
  }

  try {
    if (persona === 'corporate') {
      const env = await api.calculateCorporate(token, organizationId!, financialYear);
      return {
        status: 'ready',
        error: null,
        metadata: env.metadata,
        salarySummary: null,
        taxComparison: null,
        gigTaxSummary: null,
        corporateTaxSummary: env.calculation,
      };
    }

    if (persona === 'gig') {
      const env = await api.calculateGig(token, financialYear);
      return {
        status: 'ready',
        error: null,
        metadata: env.metadata,
        salarySummary: null,
        taxComparison: null,
        gigTaxSummary: env.calculation,
        corporateTaxSummary: null,
      };
    }

    const env = await api.calculateIndividual(token, financialYear);
    return {
      status: 'ready',
      error: null,
      metadata: env.metadata,
      salarySummary: env.calculation.salarySummary,
      taxComparison: env.calculation.comparison,
      gigTaxSummary: null,
      corporateTaxSummary: null,
    };
  } catch (err) {
    if (err instanceof BackendApiError) {
      if (err.isAuthFailure) {
        throw err;
      }
      if (err.isUnsupportedTaxYear) {
        return emptyCalculationSnapshot('unsupported_year', err.message);
      }
      if (err.isConsentRequired) {
        return emptyCalculationSnapshot('consent_required', err.message);
      }
      if (err.isNotFound) {
        return emptyCalculationSnapshot('missing_inputs', err.message);
      }
      if (err.isBackendUnavailable || err.code === 'RULES_ENGINE_UNAVAILABLE') {
        return emptyCalculationSnapshot('engine_unavailable', err.message);
      }
      return emptyCalculationSnapshot('error', err.message);
    }

    return emptyCalculationSnapshot(
      'error',
      err instanceof Error ? err.message : 'Backend tax calculation failed.'
    );
  }
}

export type AiApiClient = Pick<
  typeof backendAiApi,
  'getStatus' | 'explainIndividual' | 'explainGig' | 'explainCorporate'
>;

export async function requestAiTaxExplanation(params: {
  persona: AccountPersona;
  financialYear: string;
  organizationId: string | null;
  question: string;
  includeFinancialContext: boolean;
  hasAiContextConsent: boolean;
  hasModuleConsent: boolean;
  token: string | null;
  api?: AiApiClient;
}): Promise<AiExplanationDto<unknown>> {
  const {
    persona,
    financialYear,
    organizationId,
    question,
    includeFinancialContext,
    hasAiContextConsent,
    hasModuleConsent,
    token,
    api = backendAiApi,
  } = params;

  if (!token) {
    throw new BackendApiError(
      401,
      'UNAUTHORIZED',
      'Sign in to request tax explanations from the TaxSphere AI endpoints.'
    );
  }

  const trimmedQuestion = question.trim();
  if (!trimmedQuestion) {
    throw new BackendApiError(400, 'VALIDATION_FAILED', 'Question is required.');
  }

  if (persona === 'corporate' && !organizationId) {
    throw new BackendApiError(
      400,
      'ORGANIZATION_REQUIRED',
      'Create or select an organization first before requesting Corporate AI explanations.'
    );
  }

  if (includeFinancialContext) {
    if (!isSupportedFinancialYear(financialYear)) {
      throw new BackendApiError(
        400,
        'UNSUPPORTED_TAX_YEAR',
        describeUnsupportedFinancialYear(financialYear)
      );
    }
    if (!hasAiContextConsent) {
      throw new BackendApiError(
        412,
        'CONSENT_REQUIRED',
        'AI_FINANCIAL_CONTEXT consent is required before sending your persisted financial calculations to Ollama.'
      );
    }
    if (!hasModuleConsent) {
      const purpose = getRequiredCalculationConsentPurpose(persona);
      throw new BackendApiError(
        412,
        'CONSENT_REQUIRED',
        `${purpose} consent is required to include your persisted ${financialYear} tax computation.`
      );
    }
  }

  const payload = {
    financialYear: includeFinancialContext ? financialYear : null,
    question: trimmedQuestion,
    includeFinancialContext,
  };

  if (persona === 'corporate') {
    return api.explainCorporate(token, organizationId!, payload);
  }
  if (persona === 'gig') {
    return api.explainGig(token, payload);
  }
  return api.explainIndividual(token, payload);
}
