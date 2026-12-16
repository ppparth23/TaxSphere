-- Phase 3: Organizations and organization memberships with PostgreSQL constraints and indexes.

CREATE TABLE IF NOT EXISTS organizations (
    id UUID PRIMARY KEY,
    name VARCHAR(150) NOT NULL,
    gstin VARCHAR(15),
    pan VARCHAR(10),
    tan VARCHAR(10),
    status VARCHAR(32) NOT NULL,
    created_by UUID NOT NULL REFERENCES users (id),
    created_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT chk_organizations_status CHECK (status IN ('ACTIVE', 'SUSPENDED'))
);

CREATE UNIQUE INDEX IF NOT EXISTS uq_organizations_gstin
    ON organizations (gstin)
    WHERE gstin IS NOT NULL;

CREATE INDEX IF NOT EXISTS idx_organizations_created_by
    ON organizations (created_by);

CREATE TABLE IF NOT EXISTS organization_memberships (
    id UUID PRIMARY KEY,
    organization_id UUID NOT NULL REFERENCES organizations (id) ON DELETE CASCADE,
    user_id UUID NOT NULL REFERENCES users (id) ON DELETE CASCADE,
    role VARCHAR(32) NOT NULL,
    status VARCHAR(32) NOT NULL,
    added_by UUID NOT NULL REFERENCES users (id),
    created_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT uq_org_membership_org_user UNIQUE (organization_id, user_id),
    CONSTRAINT chk_org_membership_role CHECK (role IN ('OWNER', 'ADMIN', 'MEMBER')),
    CONSTRAINT chk_org_membership_status CHECK (status IN ('ACTIVE', 'REVOKED'))
);

CREATE INDEX IF NOT EXISTS idx_org_memberships_user_status
    ON organization_memberships (user_id, status);

CREATE INDEX IF NOT EXISTS idx_org_memberships_org_role_status
    ON organization_memberships (organization_id, role, status);
