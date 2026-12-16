import React, { useState } from 'react';
import {
  AlertCircle,
  AlertTriangle,
  Building2,
  CheckCircle2,
  Loader2,
  Plus,
  RefreshCw,
  ShieldCheck,
  X,
} from 'lucide-react';
import { useFinance } from '../context/FinanceContext';
import type { ConsentPurposeCode } from '../services/api';
import { SUPPORTED_FINANCIAL_YEARS } from '../utils/taxYear';

interface TaxInputsAccessBannerProps {
  actionError?: string | null;
  onDismissActionError?: () => void;
}

export const TaxInputsAccessBanner: React.FC<TaxInputsAccessBannerProps> = ({
  actionError,
  onDismissActionError,
}) => {
  const {
    state,
    selectedTaxYear,
    isSupportedTaxYear,
    unsupportedTaxYearMessage,
    setFinancialYear,
    isLoadingTaxInputs,
    taxInputsError,
    reloadTaxInputs,
    hasPersonalAdvisoryConsent,
    hasGigProcessingConsent,
    organizations,
    selectedOrganization,
    selectOrganization,
    hasCorporateConsent,
    canEditCorporateTaxInputs,
    grantUserConsent,
    revokeUserConsent,
    createOrganization,
    grantOrganizationConsent,
    revokeOrganizationConsent,
  } = useFinance();

  const [consentBusy, setConsentBusy] = useState(false);
  const [consentError, setConsentError] = useState<string | null>(null);

  const [orgForm, setOrgForm] = useState({ name: '', gstin: '', pan: '', tan: '' });
  const [orgBusy, setOrgBusy] = useState(false);
  const [orgError, setOrgError] = useState<string | null>(null);

  const requiredPurpose: ConsentPurposeCode =
    state.persona === 'corporate'
      ? 'CORPORATE_RECONCILIATION'
      : state.persona === 'gig'
      ? 'GIG_TAX_PROCESSING'
      : 'PERSONAL_TAX_ADVISORY';

  const isConsentGranted =
    state.persona === 'corporate'
      ? hasCorporateConsent
      : state.persona === 'gig'
      ? hasGigProcessingConsent
      : hasPersonalAdvisoryConsent;

  const consentTitle =
    state.persona === 'corporate'
      ? 'Corporate Tax & GST Processing Consent (CORPORATE_RECONCILIATION)'
      : state.persona === 'gig'
      ? 'Gig Tax Processing Consent (GIG_TAX_PROCESSING)'
      : 'Personal Tax Advisory Consent (PERSONAL_TAX_ADVISORY)';

  const handleGrantConsent = async () => {
    setConsentBusy(true);
    setConsentError(null);
    try {
      if (state.persona === 'corporate') {
        if (!selectedOrganization) {
          throw new Error('Create or select an organization first.');
        }
        await grantOrganizationConsent(
          selectedOrganization.id,
          'CORPORATE_RECONCILIATION',
          'Explicit consent granted via TaxSphere UI'
        );
      } else {
        await grantUserConsent(requiredPurpose, 'Explicit consent granted via TaxSphere UI');
      }
    } catch (err) {
      setConsentError(err instanceof Error ? err.message : 'Could not grant consent.');
    } finally {
      setConsentBusy(false);
    }
  };

  const handleRevokeConsent = async () => {
    setConsentBusy(true);
    setConsentError(null);
    try {
      if (state.persona === 'corporate' && selectedOrganization) {
        await revokeOrganizationConsent(
          selectedOrganization.id,
          'CORPORATE_RECONCILIATION',
          'Revoked by user via TaxSphere UI'
        );
      } else {
        await revokeUserConsent(requiredPurpose, 'Revoked by user via TaxSphere UI');
      }
    } catch (err) {
      setConsentError(err instanceof Error ? err.message : 'Could not revoke consent.');
    } finally {
      setConsentBusy(false);
    }
  };

  const handleCreateOrg = async (e: React.FormEvent) => {
    e.preventDefault();
    if (orgForm.name.trim().length < 2) {
      setOrgError('Organization name must be at least 2 characters.');
      return;
    }
    setOrgBusy(true);
    setOrgError(null);
    try {
      await createOrganization({
        name: orgForm.name,
        gstin: orgForm.gstin || undefined,
        pan: orgForm.pan || undefined,
        tan: orgForm.tan || undefined,
      });
      setOrgForm({ name: '', gstin: '', pan: '', tan: '' });
    } catch (err) {
      setOrgError(err instanceof Error ? err.message : 'Failed to create organization.');
    } finally {
      setOrgBusy(false);
    }
  };

  return (
    <div className="space-y-3">
      {!isSupportedTaxYear && unsupportedTaxYearMessage && (
        <div
          role="alert"
          className="rounded-2xl bg-amber-50/95 border border-amber-300 px-4 py-3.5 text-xs text-amber-950 space-y-2"
        >
          <div className="flex items-start gap-2.5">
            <AlertTriangle className="w-4 h-4 text-amber-700 shrink-0 mt-0.5" />
            <div>
              <p className="font-bold">
                Unsupported Tax Year Selected: <span className="font-mono-num">{selectedTaxYear}</span>
              </p>
              <p className="mt-0.5 text-amber-900">{unsupportedTaxYearMessage}</p>
            </div>
          </div>
          <div className="flex items-center gap-2 flex-wrap pl-6">
            <span className="text-[11px] font-semibold text-amber-900">Switch to a supported year:</span>
            {SUPPORTED_FINANCIAL_YEARS.map((fy) => (
              <button
                key={fy}
                type="button"
                onClick={() => setFinancialYear(fy)}
                className="rounded-full bg-white hover:bg-amber-100 border border-amber-300 px-3 py-1 text-[11px] font-mono-num font-semibold text-amber-950 cursor-pointer"
              >
                {fy}
              </button>
            ))}
          </div>
        </div>
      )}

      {isLoadingTaxInputs && (
        <div
          role="status"
          className="rounded-2xl glass-card px-4 py-3 flex items-center gap-2.5 text-xs text-[#3E3936]"
        >
          <Loader2 className="w-4 h-4 animate-spin text-[#B46927] shrink-0" />
          <span>Loading {selectedTaxYear} tax inputs from PostgreSQL…</span>
        </div>
      )}

      {taxInputsError && (
        <div
          role="alert"
          className="rounded-2xl bg-rose-50/95 border border-rose-200 px-4 py-3 flex flex-col sm:flex-row sm:items-center justify-between gap-3 text-xs text-rose-900"
        >
          <div className="flex items-start gap-2.5">
            <AlertCircle className="w-4 h-4 text-rose-700 shrink-0 mt-0.5" />
            <div>
              <p className="font-semibold">Could not sync tax inputs from PostgreSQL</p>
              <p className="text-rose-800 mt-0.5">{taxInputsError}</p>
            </div>
          </div>
          <button
            type="button"
            onClick={() => void reloadTaxInputs()}
            className="inline-flex items-center gap-1.5 rounded-full bg-white hover:bg-rose-100 border border-rose-300 px-3.5 py-1.5 text-xs font-semibold text-rose-900 cursor-pointer shrink-0 self-start sm:self-auto"
          >
            <RefreshCw className="w-3.5 h-3.5" />
            Retry
          </button>
        </div>
      )}

      {actionError && (
        <div
          role="alert"
          className="rounded-2xl bg-rose-50/95 border border-rose-200 px-4 py-3 flex items-center justify-between gap-3 text-xs text-rose-900"
        >
          <div className="flex items-start gap-2.5">
            <AlertCircle className="w-4 h-4 text-rose-700 shrink-0 mt-0.5" />
            <span>{actionError}</span>
          </div>
          {onDismissActionError && (
            <button
              type="button"
              onClick={onDismissActionError}
              aria-label="Dismiss error"
              className="p-1 rounded-lg text-rose-700 hover:bg-rose-100 cursor-pointer shrink-0"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          )}
        </div>
      )}

      {state.persona === 'corporate' && !isLoadingTaxInputs && organizations.length === 0 && (
        <section className="glass-card rounded-3xl p-5 space-y-4">
          <div className="flex items-start gap-3">
            <div className="w-9 h-9 rounded-2xl bg-[#141316] text-white flex items-center justify-center shrink-0">
              <Building2 className="w-4 h-4" />
            </div>
            <div>
              <h2 className="text-sm font-bold text-[#141316] font-display">
                Create Organization to Store Corporate Tax Inputs
              </h2>
              <p className="text-xs text-[#524C48] mt-0.5">
                Corporate tax summaries, payroll departments, and GST quarters are organization-scoped in PostgreSQL. Create your entity below to get started (creator becomes OWNER).
              </p>
            </div>
          </div>

          {orgError && (
            <div className="rounded-xl bg-rose-50 border border-rose-200 px-3 py-2 text-xs text-rose-900">
              {orgError}
            </div>
          )}

          <form onSubmit={handleCreateOrg} className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
            <input
              type="text"
              required
              placeholder="Company / Organization Name *"
              value={orgForm.name}
              onChange={(e) => setOrgForm((p) => ({ ...p, name: e.target.value }))}
              className="rounded-xl border border-black/15 bg-white px-3 py-2 text-xs text-[#141316]"
            />
            <input
              type="text"
              maxLength={15}
              placeholder="GSTIN (Optional 15-char)"
              value={orgForm.gstin}
              onChange={(e) => setOrgForm((p) => ({ ...p, gstin: e.target.value.toUpperCase() }))}
              className="rounded-xl border border-black/15 bg-white px-3 py-2 text-xs font-mono-num text-[#141316]"
            />
            <input
              type="text"
              maxLength={10}
              placeholder="PAN (Optional 10-char)"
              value={orgForm.pan}
              onChange={(e) => setOrgForm((p) => ({ ...p, pan: e.target.value.toUpperCase() }))}
              className="rounded-xl border border-black/15 bg-white px-3 py-2 text-xs font-mono-num text-[#141316]"
            />
            <button
              type="submit"
              disabled={orgBusy}
              className="inline-flex items-center justify-center gap-1.5 rounded-full glass-pill-active px-4 py-2 text-xs font-semibold text-white cursor-pointer disabled:opacity-60"
            >
              {orgBusy ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Plus className="w-3.5 h-3.5" />}
              {orgBusy ? 'Creating…' : 'Create Organization'}
            </button>
          </form>
        </section>
      )}

      {state.persona === 'corporate' && selectedOrganization && (
        <div className="glass-card rounded-2xl px-4 py-3 flex flex-col sm:flex-row sm:items-center justify-between gap-2 text-xs">
          <div className="flex items-center gap-2 flex-wrap">
            <Building2 className="w-4 h-4 text-[#B46927]" />
            <span className="font-semibold text-[#141316]">Active Organization:</span>
            {organizations.length > 1 ? (
              <select
                value={selectedOrganization.id}
                onChange={(e) => selectOrganization(e.target.value)}
                className="rounded-full border border-black/15 bg-white px-3 py-1 text-xs font-semibold text-[#141316]"
              >
                {organizations.map((org) => (
                  <option key={org.id} value={org.id}>
                    {org.name} ({org.myRole})
                  </option>
                ))}
              </select>
            ) : (
              <span className="font-semibold text-[#141316]">{selectedOrganization.name}</span>
            )}
            <span className="rounded-full bg-black/5 px-2.5 py-0.5 text-[11px] font-mono-num text-[#524C48]">
              Role: {selectedOrganization.myRole}
            </span>
          </div>
          {!canEditCorporateTaxInputs && (
            <span className="text-[11px] text-amber-800 font-medium">
              Read-only view: OWNER or ADMIN role is required to save corporate tax inputs.
            </span>
          )}
        </div>
      )}

      {(state.persona !== 'corporate' || selectedOrganization) && !isLoadingTaxInputs && (
        <div
          className={`rounded-2xl px-4 py-3 flex flex-col sm:flex-row sm:items-center justify-between gap-3 text-xs ${
            isConsentGranted
              ? 'glass-card text-[#3E3936]'
              : 'bg-amber-50/95 border border-amber-300 text-amber-950'
          }`}
        >
          <div className="flex items-start gap-2.5">
            {isConsentGranted ? (
              <CheckCircle2 className="w-4 h-4 text-emerald-700 shrink-0 mt-0.5" />
            ) : (
              <ShieldCheck className="w-4 h-4 text-amber-700 shrink-0 mt-0.5" />
            )}
            <div>
              <p className="font-semibold">
                {consentTitle}:{' '}
                <span className={isConsentGranted ? 'text-emerald-800' : 'text-amber-800'}>
                  {isConsentGranted ? 'Granted' : 'Required before loading or saving PostgreSQL tax inputs'}
                </span>
              </p>
              {!isConsentGranted && (
                <p className="text-[11px] text-amber-900 mt-0.5">
                  TaxSphere enforces explicit purpose-specific consent in PostgreSQL. Grant consent to persist or load your {selectedTaxYear} inputs.
                </p>
              )}
              {consentError && (
                <p className="text-[11px] text-rose-800 font-semibold mt-1">{consentError}</p>
              )}
            </div>
          </div>

          <div className="shrink-0">
            {isConsentGranted ? (
              <button
                type="button"
                disabled={consentBusy || (state.persona === 'corporate' && !canEditCorporateTaxInputs)}
                onClick={() => void handleRevokeConsent()}
                className="rounded-full bg-white hover:bg-rose-50 border border-black/15 px-3.5 py-1.5 text-[11px] font-semibold text-[#524C48] hover:text-rose-800 cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed"
              >
                {consentBusy ? 'Updating…' : 'Revoke Consent'}
              </button>
            ) : (
              <button
                type="button"
                disabled={consentBusy || (state.persona === 'corporate' && !canEditCorporateTaxInputs)}
                onClick={() => void handleGrantConsent()}
                className="inline-flex items-center gap-1.5 rounded-full glass-pill-active px-4 py-1.5 text-xs font-semibold text-white cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed"
              >
                {consentBusy && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
                {consentBusy ? 'Granting…' : 'Grant Consent'}
              </button>
            )}
          </div>
        </div>
      )}
    </div>
  );
};
