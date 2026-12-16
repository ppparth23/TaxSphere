-- Phase 6A: Persistence for existing frontend tax-page inputs across Individual, Gig, and Corporate workflows.

CREATE TABLE IF NOT EXISTS salary_structures (
    id UUID PRIMARY KEY,
    user_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    financial_year VARCHAR(16) NOT NULL,
    basic_monthly NUMERIC(15, 2) NOT NULL,
    hra_monthly NUMERIC(15, 2) NOT NULL,
    special_allowance_monthly NUMERIC(15, 2) NOT NULL,
    lta_monthly NUMERIC(15, 2) NOT NULL,
    annual_bonus NUMERIC(15, 2) NOT NULL,
    other_annual_income NUMERIC(15, 2) NOT NULL,
    employee_pf_monthly NUMERIC(15, 2) NOT NULL,
    employer_pf_monthly NUMERIC(15, 2) NOT NULL,
    professional_tax_monthly NUMERIC(15, 2) NOT NULL,
    monthly_tds NUMERIC(15, 2) NOT NULL,
    monthly_rent_paid NUMERIC(15, 2) NOT NULL,
    lta_claimed_annual NUMERIC(15, 2) NOT NULL,
    previous_year_ctc NUMERIC(15, 2) NOT NULL,
    previous_month_net_salary NUMERIC(15, 2) NOT NULL,
    created_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT uq_salary_user_fy UNIQUE (user_id, financial_year),
    CONSTRAINT chk_salary_fy CHECK (financial_year ~ '^FY [0-9]{4}-[0-9]{2}$'),
    CONSTRAINT chk_salary_non_negative CHECK (
        basic_monthly >= 0 AND hra_monthly >= 0 AND special_allowance_monthly >= 0 AND lta_monthly >= 0
        AND annual_bonus >= 0 AND other_annual_income >= 0 AND employee_pf_monthly >= 0
        AND employer_pf_monthly >= 0 AND professional_tax_monthly >= 0 AND monthly_tds >= 0
        AND monthly_rent_paid >= 0 AND lta_claimed_annual >= 0 AND previous_year_ctc >= 0
        AND previous_month_net_salary >= 0
    )
);

CREATE TABLE IF NOT EXISTS tax_deductions (
    id UUID PRIMARY KEY,
    user_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    financial_year VARCHAR(16) NOT NULL,
    section_80c NUMERIC(15, 2) NOT NULL,
    section_80d_self NUMERIC(15, 2) NOT NULL,
    section_80d_parents NUMERIC(15, 2) NOT NULL,
    parents_are_senior_citizens BOOLEAN NOT NULL DEFAULT FALSE,
    section_80ccd_1b NUMERIC(15, 2) NOT NULL,
    home_loan_interest_24b NUMERIC(15, 2) NOT NULL,
    other_deductions_80tta_80g NUMERIC(15, 2) NOT NULL,
    advance_tax_paid NUMERIC(15, 2) NOT NULL,
    self_assessment_tax_paid NUMERIC(15, 2) NOT NULL,
    created_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT uq_deductions_user_fy UNIQUE (user_id, financial_year),
    CONSTRAINT chk_deductions_fy CHECK (financial_year ~ '^FY [0-9]{4}-[0-9]{2}$'),
    CONSTRAINT chk_deductions_non_negative CHECK (
        section_80c >= 0 AND section_80d_self >= 0 AND section_80d_parents >= 0
        AND section_80ccd_1b >= 0 AND home_loan_interest_24b >= 0 AND other_deductions_80tta_80g >= 0
        AND advance_tax_paid >= 0 AND self_assessment_tax_paid >= 0
    )
);

CREATE TABLE IF NOT EXISTS gig_tax_profiles (
    id UUID PRIMARY KEY,
    user_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    financial_year VARCHAR(16) NOT NULL,
    profession_title VARCHAR(150) NOT NULL,
    presumptive_scheme VARCHAR(24) NOT NULL,
    gst_registered BOOLEAN NOT NULL DEFAULT FALSE,
    gst_threshold NUMERIC(15, 2) NOT NULL,
    advance_paid_q1_jun NUMERIC(15, 2) NOT NULL DEFAULT 0,
    advance_paid_q2_sep NUMERIC(15, 2) NOT NULL DEFAULT 0,
    advance_paid_q3_dec NUMERIC(15, 2) NOT NULL DEFAULT 0,
    advance_paid_q4_mar NUMERIC(15, 2) NOT NULL DEFAULT 0,
    created_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT uq_gig_profile_user_fy UNIQUE (user_id, financial_year),
    CONSTRAINT chk_gig_profile_fy CHECK (financial_year ~ '^FY [0-9]{4}-[0-9]{2}$'),
    CONSTRAINT chk_gig_profile_scheme CHECK (presumptive_scheme IN ('SEC_44ADA', 'SEC_44AD', 'REGULAR')),
    CONSTRAINT chk_gig_profile_non_negative CHECK (
        gst_threshold >= 0 AND advance_paid_q1_jun >= 0 AND advance_paid_q2_sep >= 0
        AND advance_paid_q3_dec >= 0 AND advance_paid_q4_mar >= 0
    )
);

CREATE TABLE IF NOT EXISTS gig_income_streams (
    id UUID PRIMARY KEY,
    user_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    financial_year VARCHAR(16) NOT NULL,
    client_or_platform VARCHAR(150) NOT NULL,
    stream_type VARCHAR(32) NOT NULL,
    monthly_avg_payout NUMERIC(15, 2) NOT NULL,
    ytd_received NUMERIC(15, 2) NOT NULL,
    tds_deducted_rate NUMERIC(6, 3) NOT NULL,
    tds_section VARCHAR(24) NOT NULL,
    gst_applicable BOOLEAN NOT NULL DEFAULT FALSE,
    created_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT chk_gig_stream_fy CHECK (financial_year ~ '^FY [0-9]{4}-[0-9]{2}$'),
    CONSTRAINT chk_gig_stream_type CHECK (
        stream_type IN ('FREELANCE_RETAINER', 'GIG_PLATFORM', 'CONSULTING_PROJECT', 'CREATOR_ROYALTY')
    ),
    CONSTRAINT chk_gig_stream_tds_section CHECK (
        tds_section IN ('SEC_194J', 'SEC_194C', 'SEC_194O', 'NONE_OR_EXPORT')
    ),
    CONSTRAINT chk_gig_stream_ranges CHECK (
        monthly_avg_payout >= 0 AND ytd_received >= 0 AND tds_deducted_rate >= 0 AND tds_deducted_rate <= 100
    )
);

CREATE INDEX IF NOT EXISTS idx_gig_streams_user_fy ON gig_income_streams (user_id, financial_year, created_at DESC);

CREATE TABLE IF NOT EXISTS gig_expenses (
    id UUID PRIMARY KEY,
    user_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    financial_year VARCHAR(16) NOT NULL,
    category VARCHAR(100) NOT NULL,
    description VARCHAR(255) NOT NULL,
    annual_amount NUMERIC(15, 2) NOT NULL,
    deductible_percent NUMERIC(6, 2) NOT NULL,
    created_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT chk_gig_expense_fy CHECK (financial_year ~ '^FY [0-9]{4}-[0-9]{2}$'),
    CONSTRAINT chk_gig_expense_ranges CHECK (
        annual_amount >= 0 AND deductible_percent >= 0 AND deductible_percent <= 100
    )
);

CREATE INDEX IF NOT EXISTS idx_gig_expenses_user_fy ON gig_expenses (user_id, financial_year, created_at DESC);

CREATE TABLE IF NOT EXISTS corporate_tax_summaries (
    id UUID PRIMARY KEY,
    organization_id UUID NOT NULL REFERENCES organizations(id) ON DELETE CASCADE,
    financial_year VARCHAR(16) NOT NULL,
    company_name VARCHAR(150) NOT NULL,
    cin VARCHAR(21),
    gstin VARCHAR(15),
    tan VARCHAR(10),
    incorporation_date DATE,
    tax_section VARCHAR(24) NOT NULL,
    annual_gross_revenue NUMERIC(15, 2) NOT NULL,
    annual_operating_expenses NUMERIC(15, 2) NOT NULL,
    annual_depreciation_it_act NUMERIC(15, 2) NOT NULL,
    annual_interest_expense NUMERIC(15, 2) NOT NULL,
    previous_year_revenue NUMERIC(15, 2) NOT NULL,
    advance_tax_paid_corporate NUMERIC(15, 2) NOT NULL,
    tds_receivable_26as NUMERIC(15, 2) NOT NULL,
    updated_by UUID REFERENCES users(id),
    created_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT uq_corp_summary_org_fy UNIQUE (organization_id, financial_year),
    CONSTRAINT chk_corp_summary_fy CHECK (financial_year ~ '^FY [0-9]{4}-[0-9]{2}$'),
    CONSTRAINT chk_corp_summary_section CHECK (tax_section IN ('SEC_115BAA', 'STANDARD_25', 'STANDARD_30')),
    CONSTRAINT chk_corp_summary_cin CHECK (cin IS NULL OR cin ~ '^[LU][0-9]{5}[A-Z]{2}[0-9]{4}[A-Z]{3}[0-9]{6}$'),
    CONSTRAINT chk_corp_summary_gstin CHECK (gstin IS NULL OR gstin ~ '^[0-9]{2}[A-Z]{5}[0-9]{4}[A-Z][1-9A-Z]Z[0-9A-Z]$'),
    CONSTRAINT chk_corp_summary_tan CHECK (tan IS NULL OR tan ~ '^[A-Z]{4}[0-9]{5}[A-Z]$'),
    CONSTRAINT chk_corp_summary_non_negative CHECK (
        annual_gross_revenue >= 0 AND annual_operating_expenses >= 0 AND annual_depreciation_it_act >= 0
        AND annual_interest_expense >= 0 AND previous_year_revenue >= 0
        AND advance_tax_paid_corporate >= 0 AND tds_receivable_26as >= 0
    )
);

CREATE TABLE IF NOT EXISTS corporate_payroll_departments (
    id UUID PRIMARY KEY,
    organization_id UUID NOT NULL REFERENCES organizations(id) ON DELETE CASCADE,
    financial_year VARCHAR(16) NOT NULL,
    department VARCHAR(120) NOT NULL,
    headcount INTEGER NOT NULL,
    monthly_gross_payroll NUMERIC(15, 2) NOT NULL,
    monthly_tds_192 NUMERIC(15, 2) NOT NULL,
    monthly_employer_pf NUMERIC(15, 2) NOT NULL,
    created_by UUID REFERENCES users(id),
    created_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT chk_corp_dept_fy CHECK (financial_year ~ '^FY [0-9]{4}-[0-9]{2}$'),
    CONSTRAINT chk_corp_dept_non_negative CHECK (
        headcount >= 0 AND monthly_gross_payroll >= 0 AND monthly_tds_192 >= 0 AND monthly_employer_pf >= 0
    )
);

CREATE INDEX IF NOT EXISTS idx_corp_depts_org_fy ON corporate_payroll_departments (organization_id, financial_year, created_at DESC);

CREATE TABLE IF NOT EXISTS corporate_gst_quarters (
    id UUID PRIMARY KEY,
    organization_id UUID NOT NULL REFERENCES organizations(id) ON DELETE CASCADE,
    financial_year VARCHAR(16) NOT NULL,
    quarter_code VARCHAR(8) NOT NULL,
    output_gst NUMERIC(15, 2) NOT NULL,
    input_tax_credit NUMERIC(15, 2) NOT NULL,
    filed_status VARCHAR(32) NOT NULL,
    updated_by UUID REFERENCES users(id),
    created_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT uq_corp_gst_org_fy_q UNIQUE (organization_id, financial_year, quarter_code),
    CONSTRAINT chk_corp_gst_fy CHECK (financial_year ~ '^FY [0-9]{4}-[0-9]{2}$'),
    CONSTRAINT chk_corp_gst_quarter CHECK (quarter_code IN ('Q1', 'Q2', 'Q3', 'Q4')),
    CONSTRAINT chk_corp_gst_status CHECK (filed_status IN ('FILED_GSTR_3B', 'DUE_NEXT_MONTH', 'RECONCILING')),
    CONSTRAINT chk_corp_gst_non_negative CHECK (output_gst >= 0 AND input_tax_credit >= 0)
);
