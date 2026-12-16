package com.taxsphere.consent;

import java.util.EnumSet;
import java.util.Set;

/**
 * Explicit, purpose-specific processing purposes supported by TaxSphere.
 */
public enum ConsentPurpose {

    /**
     * Corporate invoice/ledger CSV ingestion, GST/ITC reconciliation, and risk scoring.
     */
    CORPORATE_RECONCILIATION(EnumSet.of(ConsentScope.ORGANIZATION)),

    /**
     * Personal tax profile, salary/deductions/investments storage, and deterministic tax computation.
     */
    PERSONAL_TAX_ADVISORY(EnumSet.of(ConsentScope.USER)),

    /**
     * Gig worker payout ingestion, internal accounting-only Tax Wallet, and advance-tax schedules.
     */
    GIG_TAX_PROCESSING(EnumSet.of(ConsentScope.USER)),

    /**
     * Attaching verified deterministic financial/tax context snapshots to AI explanation prompts.
     */
    AI_FINANCIAL_CONTEXT(EnumSet.of(ConsentScope.USER, ConsentScope.ORGANIZATION));

    private final Set<ConsentScope> allowedScopes;

    ConsentPurpose(Set<ConsentScope> allowedScopes) {
        this.allowedScopes = allowedScopes;
    }

    public boolean supportsScope(ConsentScope scope) {
        return scope != null && allowedScopes.contains(scope);
    }
}
