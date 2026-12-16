package com.taxsphere.taxinput.corporate;

import com.taxsphere.finance.FinanceSupport;
import jakarta.persistence.*;

import java.math.BigDecimal;
import java.time.Instant;
import java.time.LocalDate;
import java.util.Locale;
import java.util.UUID;

@Entity
@Table(name = "corporate_tax_summaries")
public class CorporateTaxSummaryEntity {

    @Id
    private UUID id;

    @Column(name = "organization_id", nullable = false)
    private UUID organizationId;

    @Column(name = "financial_year", nullable = false, length = 16)
    private String financialYear;

    @Column(name = "company_name", nullable = false, length = 150)
    private String companyName;

    @Column(name = "cin", length = 21)
    private String cin;

    @Column(name = "gstin", length = 15)
    private String gstin;

    @Column(name = "tan", length = 10)
    private String tan;

    @Column(name = "incorporation_date")
    private LocalDate incorporationDate;

    @Enumerated(EnumType.STRING)
    @Column(name = "tax_section", nullable = false, length = 24)
    private CorporateTaxSection taxSection;

    @Column(name = "annual_gross_revenue", nullable = false, precision = 15, scale = 2)
    private BigDecimal annualGrossRevenue;

    @Column(name = "annual_operating_expenses", nullable = false, precision = 15, scale = 2)
    private BigDecimal annualOperatingExpenses;

    @Column(name = "annual_depreciation_it_act", nullable = false, precision = 15, scale = 2)
    private BigDecimal annualDepreciationITAct;

    @Column(name = "annual_interest_expense", nullable = false, precision = 15, scale = 2)
    private BigDecimal annualInterestExpense;

    @Column(name = "previous_year_revenue", nullable = false, precision = 15, scale = 2)
    private BigDecimal previousYearRevenue;

    @Column(name = "advance_tax_paid_corporate", nullable = false, precision = 15, scale = 2)
    private BigDecimal advanceTaxPaidCorporate;

    @Column(name = "tds_receivable_26as", nullable = false, precision = 15, scale = 2)
    private BigDecimal tdsReceivable26AS;

    @Column(name = "updated_by")
    private UUID updatedBy;

    @Column(name = "created_at", nullable = false, updatable = false)
    private Instant createdAt;

    @Column(name = "updated_at", nullable = false)
    private Instant updatedAt;

    protected CorporateTaxSummaryEntity() {
    }

    public CorporateTaxSummaryEntity(UUID organizationId, String financialYear) {
        this.id = UUID.randomUUID();
        this.organizationId = organizationId;
        this.financialYear = financialYear;
    }

    public static String normalizeCode(String raw) {
        String trimmed = FinanceSupport.normalizeText(raw);
        return trimmed == null ? null : trimmed.toUpperCase(Locale.ROOT);
    }

    @PrePersist
    void onCreate() {
        if (this.id == null) {
            this.id = UUID.randomUUID();
        }
        Instant now = Instant.now();
        if (this.createdAt == null) {
            this.createdAt = now;
        }
        this.updatedAt = now;
    }

    @PreUpdate
    void onUpdate() {
        this.updatedAt = Instant.now();
    }

    public UUID getId() { return id; }
    public UUID getOrganizationId() { return organizationId; }
    public String getFinancialYear() { return financialYear; }
    public String getCompanyName() { return companyName; }
    public void setCompanyName(String v) { this.companyName = FinanceSupport.normalizeText(v); }
    public String getCin() { return cin; }
    public void setCin(String v) { this.cin = normalizeCode(v); }
    public String getGstin() { return gstin; }
    public void setGstin(String v) { this.gstin = normalizeCode(v); }
    public String getTan() { return tan; }
    public void setTan(String v) { this.tan = normalizeCode(v); }
    public LocalDate getIncorporationDate() { return incorporationDate; }
    public void setIncorporationDate(LocalDate v) { this.incorporationDate = v; }
    public CorporateTaxSection getTaxSection() { return taxSection; }
    public void setTaxSection(CorporateTaxSection v) { this.taxSection = v; }
    public BigDecimal getAnnualGrossRevenue() { return annualGrossRevenue; }
    public void setAnnualGrossRevenue(BigDecimal v) { this.annualGrossRevenue = v; }
    public BigDecimal getAnnualOperatingExpenses() { return annualOperatingExpenses; }
    public void setAnnualOperatingExpenses(BigDecimal v) { this.annualOperatingExpenses = v; }
    public BigDecimal getAnnualDepreciationITAct() { return annualDepreciationITAct; }
    public void setAnnualDepreciationITAct(BigDecimal v) { this.annualDepreciationITAct = v; }
    public BigDecimal getAnnualInterestExpense() { return annualInterestExpense; }
    public void setAnnualInterestExpense(BigDecimal v) { this.annualInterestExpense = v; }
    public BigDecimal getPreviousYearRevenue() { return previousYearRevenue; }
    public void setPreviousYearRevenue(BigDecimal v) { this.previousYearRevenue = v; }
    public BigDecimal getAdvanceTaxPaidCorporate() { return advanceTaxPaidCorporate; }
    public void setAdvanceTaxPaidCorporate(BigDecimal v) { this.advanceTaxPaidCorporate = v; }
    public BigDecimal getTdsReceivable26AS() { return tdsReceivable26AS; }
    public void setTdsReceivable26AS(BigDecimal v) { this.tdsReceivable26AS = v; }
    public UUID getUpdatedBy() { return updatedBy; }
    public void setUpdatedBy(UUID updatedBy) { this.updatedBy = updatedBy; }
    public Instant getCreatedAt() { return createdAt; }
    public Instant getUpdatedAt() { return updatedAt; }

    @Override
    public String toString() {
        return "CorporateTaxSummaryEntity{id=" + id + ", organizationId=" + organizationId + ", financialYear='" + financialYear + "', sensitiveFields='[REDACTED]'}";
    }
}
