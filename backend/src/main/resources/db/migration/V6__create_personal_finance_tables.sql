-- Phase 5B: Authenticated current-user persistence for existing frontend investments,
-- insurance policies, transactions, assets, and liabilities.

CREATE TABLE IF NOT EXISTS investments (
    id UUID PRIMARY KEY,
    user_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    name VARCHAR(150) NOT NULL,
    category VARCHAR(40) NOT NULL,
    invested_amount NUMERIC(15, 2) NOT NULL,
    current_value NUMERIC(15, 2) NOT NULL,
    realized_gain NUMERIC(15, 2) NOT NULL DEFAULT 0,
    investment_date DATE NOT NULL,
    maturity_date DATE,
    monthly_sip NUMERIC(15, 2),
    tax_section VARCHAR(32) NOT NULL DEFAULT 'NONE',
    notes VARCHAR(500),
    created_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT chk_investments_invested_non_negative CHECK (invested_amount >= 0),
    CONSTRAINT chk_investments_current_non_negative CHECK (current_value >= 0),
    CONSTRAINT chk_investments_sip_non_negative CHECK (monthly_sip IS NULL OR monthly_sip >= 0),
    CONSTRAINT chk_investments_category CHECK (
        category IN (
            'MUTUAL_FUNDS', 'SIPS', 'STOCKS', 'FIXED_DEPOSITS', 'PPF',
            'EPF', 'NPS', 'BONDS', 'GOLD', 'OTHER_INVESTMENTS'
        )
    ),
    CONSTRAINT chk_investments_tax_section CHECK (
        tax_section IN ('SECTION_80C', 'SECTION_80CCD_1B', 'NONE')
    )
);

CREATE INDEX IF NOT EXISTS idx_investments_user_date ON investments (user_id, investment_date DESC);

CREATE TABLE IF NOT EXISTS insurance_policies (
    id UUID PRIMARY KEY,
    user_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    provider VARCHAR(120) NOT NULL,
    policy_name VARCHAR(150) NOT NULL,
    policy_number VARCHAR(64) NOT NULL,
    category VARCHAR(40) NOT NULL,
    coverage_amount NUMERIC(15, 2) NOT NULL,
    annual_premium NUMERIC(15, 2) NOT NULL,
    payment_frequency VARCHAR(24) NOT NULL,
    start_date DATE NOT NULL,
    renewal_date DATE NOT NULL,
    expiry_date DATE NOT NULL,
    nominee_name VARCHAR(120) NOT NULL,
    nominee_relation VARCHAR(64) NOT NULL,
    tax_section VARCHAR(32) NOT NULL DEFAULT 'NONE',
    created_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT chk_insurance_coverage_non_negative CHECK (coverage_amount >= 0),
    CONSTRAINT chk_insurance_premium_non_negative CHECK (annual_premium >= 0),
    CONSTRAINT chk_insurance_category CHECK (
        category IN (
            'HEALTH_INSURANCE', 'LIFE_INSURANCE', 'TERM_INSURANCE',
            'VEHICLE_INSURANCE', 'HOME_INSURANCE', 'OTHER_INSURANCE'
        )
    ),
    CONSTRAINT chk_insurance_frequency CHECK (
        payment_frequency IN ('ANNUAL', 'SEMI_ANNUAL', 'QUARTERLY', 'MONTHLY')
    ),
    CONSTRAINT chk_insurance_tax_section CHECK (
        tax_section IN ('SECTION_80D_SELF', 'SECTION_80D_PARENTS', 'SECTION_80C', 'NONE')
    )
);

CREATE INDEX IF NOT EXISTS idx_insurance_user_renewal ON insurance_policies (user_id, renewal_date ASC);

CREATE TABLE IF NOT EXISTS transactions (
    id UUID PRIMARY KEY,
    user_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    txn_date DATE NOT NULL,
    description VARCHAR(255) NOT NULL,
    category VARCHAR(40) NOT NULL,
    txn_type VARCHAR(16) NOT NULL,
    amount NUMERIC(15, 2) NOT NULL,
    payment_method VARCHAR(40) NOT NULL,
    status VARCHAR(24) NOT NULL,
    financial_year VARCHAR(16) NOT NULL,
    created_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT chk_transactions_amount_positive CHECK (amount > 0),
    CONSTRAINT chk_transactions_type CHECK (txn_type IN ('CREDIT', 'DEBIT')),
    CONSTRAINT chk_transactions_category CHECK (
        category IN (
            'SALARY_CREDIT', 'BONUS_AND_INCENTIVE', 'OTHER_INCOME', 'HOUSEHOLD_EXPENSES',
            'INVESTMENTS', 'INSURANCE', 'TAX_PAYMENTS', 'LOAN_REPAYMENTS', 'SAVINGS_TRANSFER'
        )
    ),
    CONSTRAINT chk_transactions_method CHECK (
        payment_method IN (
            'BANK_TRANSFER_NEFT', 'UPI', 'AUTO_DEBIT_ECS',
            'CREDIT_CARD', 'NET_BANKING', 'DIRECT_PAYROLL'
        )
    ),
    CONSTRAINT chk_transactions_status CHECK (status IN ('COMPLETED', 'PENDING', 'SCHEDULED')),
    CONSTRAINT chk_transactions_fy CHECK (financial_year ~ '^FY [0-9]{4}-[0-9]{2}$')
);

CREATE INDEX IF NOT EXISTS idx_transactions_user_date ON transactions (user_id, txn_date DESC);
CREATE INDEX IF NOT EXISTS idx_transactions_user_fy_cat ON transactions (user_id, financial_year, category);

CREATE TABLE IF NOT EXISTS assets (
    id UUID PRIMARY KEY,
    user_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    name VARCHAR(150) NOT NULL,
    category VARCHAR(40) NOT NULL,
    purchase_value NUMERIC(15, 2) NOT NULL,
    current_value NUMERIC(15, 2) NOT NULL,
    purchase_date DATE NOT NULL,
    valuation_method VARCHAR(40) NOT NULL,
    location_or_institution VARCHAR(150),
    created_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT chk_assets_purchase_non_negative CHECK (purchase_value >= 0),
    CONSTRAINT chk_assets_current_non_negative CHECK (current_value >= 0),
    CONSTRAINT chk_assets_category CHECK (
        category IN (
            'RESIDENTIAL_PROPERTY', 'LAND', 'VEHICLES', 'GOLD',
            'BANK_DEPOSITS', 'INVESTMENTS', 'OTHER_VALUABLES'
        )
    ),
    CONSTRAINT chk_assets_valuation_method CHECK (
        valuation_method IN (
            'MARKET_VALUE_APPRECIATION', 'MARKET_RESALE_VALUATION', 'FIXED_DEPOSIT_PRINCIPAL'
        )
    )
);

CREATE INDEX IF NOT EXISTS idx_assets_user_created ON assets (user_id, created_at DESC);

CREATE TABLE IF NOT EXISTS liabilities (
    id UUID PRIMARY KEY,
    user_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    name VARCHAR(150) NOT NULL,
    lender VARCHAR(150) NOT NULL,
    category VARCHAR(40) NOT NULL,
    outstanding_balance NUMERIC(15, 2) NOT NULL,
    original_principal NUMERIC(15, 2) NOT NULL,
    monthly_emi NUMERIC(15, 2) NOT NULL,
    interest_rate NUMERIC(6, 3) NOT NULL,
    remaining_tenure_months INTEGER NOT NULL,
    annual_interest_paid NUMERIC(15, 2),
    created_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT chk_liabilities_outstanding_non_negative CHECK (outstanding_balance >= 0),
    CONSTRAINT chk_liabilities_principal_non_negative CHECK (original_principal >= 0),
    CONSTRAINT chk_liabilities_emi_non_negative CHECK (monthly_emi >= 0),
    CONSTRAINT chk_liabilities_rate_range CHECK (interest_rate >= 0 AND interest_rate <= 100),
    CONSTRAINT chk_liabilities_tenure_non_negative CHECK (remaining_tenure_months >= 0),
    CONSTRAINT chk_liabilities_interest_paid_non_negative CHECK (annual_interest_paid IS NULL OR annual_interest_paid >= 0),
    CONSTRAINT chk_liabilities_category CHECK (
        category IN (
            'HOME_LOANS', 'CAR_LOANS', 'PERSONAL_LOANS',
            'EDUCATION_LOANS', 'CREDIT_CARD_DUES'
        )
    )
);

CREATE INDEX IF NOT EXISTS idx_liabilities_user_created ON liabilities (user_id, created_at DESC);
