-- Phase 1 minimal Flyway migration to verify PostgreSQL connectivity and schema validation.
-- Full domain tables (users, organizations, consents, invoices, etc.) will be added in later phases.

CREATE TABLE IF NOT EXISTS foundation_metadata (
    id BIGINT PRIMARY KEY,
    component VARCHAR(100) NOT NULL,
    created_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP
);
