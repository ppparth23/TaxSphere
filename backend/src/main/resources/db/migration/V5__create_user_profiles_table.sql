-- Phase 5A: Personal & tax profile persistence separated from account credentials in users.

CREATE TABLE IF NOT EXISTS user_profiles (
    id UUID PRIMARY KEY,
    user_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    full_name VARCHAR(120) NOT NULL,
    phone VARCHAR(20),
    pan VARCHAR(10),
    date_of_birth DATE,
    city VARCHAR(100),
    is_metro_city BOOLEAN NOT NULL DEFAULT FALSE,
    residency_status VARCHAR(16) NOT NULL DEFAULT 'RESIDENT',
    preferred_regime VARCHAR(16) NOT NULL DEFAULT 'NEW',
    employer_name VARCHAR(150),
    designation VARCHAR(120),
    employee_id VARCHAR(64),
    uan VARCHAR(12),
    employer_tan VARCHAR(10),
    joining_date DATE,
    created_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT uq_user_profiles_user_id UNIQUE (user_id),
    CONSTRAINT chk_user_profiles_residency CHECK (residency_status IN ('RESIDENT', 'RNOR', 'NRI')),
    CONSTRAINT chk_user_profiles_regime CHECK (preferred_regime IN ('NEW', 'OLD')),
    CONSTRAINT chk_user_profiles_pan CHECK (pan IS NULL OR pan ~ '^[A-Z]{5}[0-9]{4}[A-Z]$'),
    CONSTRAINT chk_user_profiles_uan CHECK (uan IS NULL OR uan ~ '^[0-9]{12}$'),
    CONSTRAINT chk_user_profiles_tan CHECK (employer_tan IS NULL OR employer_tan ~ '^[A-Z]{4}[0-9]{5}[A-Z]$')
);

CREATE INDEX IF NOT EXISTS idx_user_profiles_user_id ON user_profiles (user_id);
