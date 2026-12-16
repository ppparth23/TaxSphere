-- Phase 4: Purpose-specific consents and immutable JSONB audit logs.

CREATE TABLE IF NOT EXISTS consents (
    id UUID PRIMARY KEY,
    scope VARCHAR(32) NOT NULL,
    subject_user_id UUID REFERENCES users (id) ON DELETE CASCADE,
    subject_organization_id UUID REFERENCES organizations (id) ON DELETE CASCADE,
    purpose VARCHAR(64) NOT NULL,
    status VARCHAR(32) NOT NULL,
    policy_version VARCHAR(32) NOT NULL,
    granted_by UUID REFERENCES users (id),
    granted_at TIMESTAMPTZ,
    revoked_by UUID REFERENCES users (id),
    revoked_at TIMESTAMPTZ,
    created_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT chk_consents_scope CHECK (scope IN ('USER', 'ORGANIZATION')),
    CONSTRAINT chk_consents_status CHECK (status IN ('GRANTED', 'REVOKED')),
    CONSTRAINT chk_consents_purpose CHECK (purpose IN (
        'CORPORATE_RECONCILIATION',
        'PERSONAL_TAX_ADVISORY',
        'GIG_TAX_PROCESSING',
        'AI_FINANCIAL_CONTEXT'
    )),
    CONSTRAINT chk_consents_subject_scope CHECK (
        (scope = 'USER' AND subject_user_id IS NOT NULL AND subject_organization_id IS NULL)
        OR
        (scope = 'ORGANIZATION' AND subject_organization_id IS NOT NULL AND subject_user_id IS NULL)
    )
);

CREATE UNIQUE INDEX IF NOT EXISTS uq_consents_user_purpose
    ON consents (subject_user_id, purpose)
    WHERE scope = 'USER';

CREATE UNIQUE INDEX IF NOT EXISTS uq_consents_org_purpose
    ON consents (subject_organization_id, purpose)
    WHERE scope = 'ORGANIZATION';

CREATE INDEX IF NOT EXISTS idx_consents_user_status
    ON consents (subject_user_id, status);

CREATE INDEX IF NOT EXISTS idx_consents_org_status
    ON consents (subject_organization_id, status);

CREATE TABLE IF NOT EXISTS audit_logs (
    id UUID PRIMARY KEY,
    actor_user_id UUID REFERENCES users (id),
    organization_id UUID REFERENCES organizations (id),
    action VARCHAR(64) NOT NULL,
    target_type VARCHAR(64) NOT NULL,
    target_id VARCHAR(128) NOT NULL,
    outcome VARCHAR(32) NOT NULL,
    metadata JSONB NOT NULL DEFAULT '{}'::jsonb,
    created_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT chk_audit_logs_outcome CHECK (outcome IN ('SUCCESS', 'DENIED', 'FAILED'))
);

CREATE INDEX IF NOT EXISTS idx_audit_logs_actor_created
    ON audit_logs (actor_user_id, created_at DESC);

CREATE INDEX IF NOT EXISTS idx_audit_logs_org_created
    ON audit_logs (organization_id, created_at DESC);

CREATE INDEX IF NOT EXISTS idx_audit_logs_action_created
    ON audit_logs (action, created_at DESC);
