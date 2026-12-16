import React, { useState } from 'react';
import { Link } from 'react-router-dom';
import {
  AlertCircle,
  Building2,
  Loader2,
  RefreshCw,
  ShieldCheck,
} from 'lucide-react';
import type { AccountPersona, FinancialYear } from '../types/finance';
import type { ConsentPurposeCode } from '../services/api';
import { UnsupportedTaxCalculationNotice } from './UnsupportedTaxCalculationNotice';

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

interface TaxCalculationStatusNoticeProps {
  status: CalculationStatus;
  selectedTaxYear: string;
  persona: AccountPersona;
  error?: string | null;
  title?: string;
  canEditOrgConsent?: boolean;
  onGrantConsent?: () => Promise<void> | void;
  onSelectYear?: (fy: FinancialYear) => void;
  onRetry?: () => Promise<void> | void;
  compact?: boolean;
}

/**
 * Displays backend deterministic calculation states (loading, consent-required,
 * missing persisted inputs, unsupported FY, engine unavailability, and errors)
 * without ever presenting zeroed or stale tax figures as valid results.
 */
export const TaxCalculationStatusNotice: React.FC<TaxCalculationStatusNoticeProps> = ({
  status,
  selectedTaxYear,
  persona,
  error,
  title,
  canEditOrgConsent = true,
  onGrantConsent,
  onSelectYear,
  onRetry,
  compact = false,
}) => {
  const [busy, setBusy] = useState(false);

  if (status === 'ready') {
    return null;
  }

  if (status === 'unsupported_year') {
    return (
      <UnsupportedTaxCalculationNotice
        selectedTaxYear={selectedTaxYear}
        title={title}
        message={error}
        onSelectYear={onSelectYear}
        compact={compact}
      />
    );
  }

  if (status === 'loading') {
    return (
      <div
        role="status"
        className={`glass-card text-[#3E3936] flex items-center gap-2.5 text-xs ${
          compact ? 'rounded-2xl px-4 py-3' : 'rounded-3xl px-5 py-4'
        }`}
      >
        <Loader2 className="w-4 h-4 animate-spin text-[#B46927] shrink-0" />
        <span>
          {title ? `${title}: ` : ''}Running deterministic rules engine for {selectedTaxYear}…
        </span>
      </div>
    );
  }

  const requiredPurpose: ConsentPurposeCode =
    persona === 'corporate'
      ? 'CORPORATE_RECONCILIATION'
      : persona === 'gig'
      ? 'GIG_TAX_PROCESSING'
      : 'PERSONAL_TAX_ADVISORY';

  if (status === 'consent_required') {
    const canGrant = Boolean(onGrantConsent) && (persona !== 'corporate' || canEditOrgConsent);
    return (
      <div
        role="status"
        className={`border border-amber-300 bg-amber-50/95 text-amber-950 flex flex-col sm:flex-row sm:items-center justify-between gap-3 ${
          compact ? 'rounded-2xl p-4 text-xs' : 'rounded-3xl p-5 sm:p-6 text-sm'
        }`}
      >
        <div className="flex items-start gap-2.5">
          <ShieldCheck className="w-4 h-4 text-amber-700 shrink-0 mt-0.5" />
          <div>
            <p className="font-bold">
              {title ? `${title} — ` : ''}Consent Required ({requiredPurpose})
            </p>
            <p className="text-xs text-amber-900 mt-1">
              {error ||
                `Grant explicit ${requiredPurpose} consent before backend tax calculations for ${selectedTaxYear} can run.`}
            </p>
            {persona === 'corporate' && !canEditOrgConsent && (
              <p className="text-[11px] text-amber-900 font-medium mt-1">
                Ask an organization OWNER or ADMIN to grant corporate consent.
              </p>
            )}
          </div>
        </div>
        {canGrant && (
          <button
            type="button"
            disabled={busy}
            onClick={() => {
              if (!onGrantConsent) return;
              setBusy(true);
              void Promise.resolve(onGrantConsent()).finally(() => setBusy(false));
            }}
            className="inline-flex items-center gap-1.5 rounded-full glass-pill-active px-4 py-1.5 text-xs font-semibold text-white cursor-pointer disabled:opacity-50 shrink-0 self-start sm:self-auto"
          >
            {busy && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
            Grant Consent
          </button>
        )}
      </div>
    );
  }

  if (status === 'org_required') {
    return (
      <div
        role="status"
        className={`glass-card text-[#2C2826] flex flex-col sm:flex-row sm:items-center justify-between gap-3 ${
          compact ? 'rounded-2xl p-4 text-xs' : 'rounded-3xl p-5 sm:p-6 text-sm'
        }`}
      >
        <div className="flex items-start gap-2.5">
          <Building2 className="w-4 h-4 text-[#B46927] shrink-0 mt-0.5" />
          <div>
            <p className="font-bold">
              {title ? `${title} — ` : ''}Organization Required
            </p>
            <p className="text-xs text-[#524C48] mt-1">
              {error || 'Create or select an organization to compute corporate taxes in PostgreSQL.'}
            </p>
          </div>
        </div>
        <Link
          to="/salary"
          className="inline-flex items-center rounded-full glass-pill-active px-4 py-1.5 text-xs font-semibold text-white shrink-0 self-start sm:self-auto"
        >
          Manage Organizations
        </Link>
      </div>
    );
  }

  if (status === 'missing_inputs' || status === 'idle') {
    return (
      <div
        role="status"
        className={`border border-amber-300/80 bg-amber-50/85 text-amber-950 flex flex-col sm:flex-row sm:items-center justify-between gap-3 ${
          compact ? 'rounded-2xl p-4 text-xs' : 'rounded-3xl p-5 sm:p-6 text-sm'
        }`}
      >
        <div className="flex items-start gap-2.5">
          <AlertCircle className="w-4 h-4 text-amber-700 shrink-0 mt-0.5" />
          <div>
            <p className="font-bold">
              {title ? `${title} — ` : ''}Saved {selectedTaxYear} Tax Inputs Required
            </p>
            <p className="text-xs text-amber-900 mt-1">
              {error ||
                (persona === 'individual'
                  ? `Save both your Salary Structure and Tax Deductions for ${selectedTaxYear} to run authoritative backend calculations.`
                  : persona === 'gig'
                  ? `Save your Gig Tax Profile for ${selectedTaxYear} to run authoritative backend calculations.`
                  : `Save your Corporate Tax Summary for ${selectedTaxYear} to run authoritative backend calculations.`)}
            </p>
          </div>
        </div>
        {!compact && (
          <div className="flex items-center gap-2 shrink-0 flex-wrap">
            <Link
              to="/salary"
              className="rounded-full bg-white hover:bg-amber-100 border border-amber-300 px-3 py-1.5 text-xs font-semibold text-amber-950"
            >
              Edit Inputs
            </Link>
            <Link
              to="/tax"
              className="rounded-full bg-white hover:bg-amber-100 border border-amber-300 px-3 py-1.5 text-xs font-semibold text-amber-950"
            >
              Deductions &amp; Tax
            </Link>
          </div>
        )}
      </div>
    );
  }

  return (
    <div
      role="alert"
      className={`border border-rose-200 bg-rose-50/95 text-rose-900 flex flex-col sm:flex-row sm:items-center justify-between gap-3 ${
        compact ? 'rounded-2xl p-4 text-xs' : 'rounded-3xl p-5 sm:p-6 text-sm'
      }`}
    >
      <div className="flex items-start gap-2.5">
        <AlertCircle className="w-4 h-4 text-rose-700 shrink-0 mt-0.5" />
        <div>
          <p className="font-bold">
            {title ? `${title} — ` : ''}Backend Tax Calculation Error
          </p>
          <p className="text-xs text-rose-800 mt-1">
            {error || 'Authoritative backend tax calculation failed.'}
          </p>
        </div>
      </div>
      {onRetry && (
        <button
          type="button"
          disabled={busy}
          onClick={() => {
            setBusy(true);
            void Promise.resolve(onRetry()).finally(() => setBusy(false));
          }}
          className="inline-flex items-center gap-1.5 rounded-full bg-white hover:bg-rose-100 border border-rose-300 px-3.5 py-1.5 text-xs font-semibold text-rose-900 cursor-pointer disabled:opacity-50 shrink-0 self-start sm:self-auto"
        >
          <RefreshCw className={`w-3.5 h-3.5 ${busy ? 'animate-spin' : ''}`} />
          Retry Calculation
        </button>
      )}
    </div>
  );
};
