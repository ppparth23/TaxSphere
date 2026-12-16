package com.taxsphere.taxinput.individual;

import jakarta.persistence.*;

import java.math.BigDecimal;
import java.time.Instant;
import java.util.UUID;

@Entity
@Table(name = "tax_deductions")
public class TaxDeductionsEntity {

    @Id
    private UUID id;

    @Column(name = "user_id", nullable = false)
    private UUID userId;

    @Column(name = "financial_year", nullable = false, length = 16)
    private String financialYear;

    @Column(name = "section_80c", nullable = false, precision = 15, scale = 2)
    private BigDecimal section80C;

    @Column(name = "section_80d_self", nullable = false, precision = 15, scale = 2)
    private BigDecimal section80DSelf;

    @Column(name = "section_80d_parents", nullable = false, precision = 15, scale = 2)
    private BigDecimal section80DParents;

    @Column(name = "parents_are_senior_citizens", nullable = false)
    private boolean parentsAreSeniorCitizens;

    @Column(name = "section_80ccd_1b", nullable = false, precision = 15, scale = 2)
    private BigDecimal section80CCD1B;

    @Column(name = "home_loan_interest_24b", nullable = false, precision = 15, scale = 2)
    private BigDecimal homeLoanInterest24b;

    @Column(name = "other_deductions_80tta_80g", nullable = false, precision = 15, scale = 2)
    private BigDecimal otherDeductions80TTA80G;

    @Column(name = "advance_tax_paid", nullable = false, precision = 15, scale = 2)
    private BigDecimal advanceTaxPaid;

    @Column(name = "self_assessment_tax_paid", nullable = false, precision = 15, scale = 2)
    private BigDecimal selfAssessmentTaxPaid;

    @Column(name = "created_at", nullable = false, updatable = false)
    private Instant createdAt;

    @Column(name = "updated_at", nullable = false)
    private Instant updatedAt;

    protected TaxDeductionsEntity() {
    }

    public TaxDeductionsEntity(UUID userId, String financialYear) {
        this.id = UUID.randomUUID();
        this.userId = userId;
        this.financialYear = financialYear;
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
    public UUID getUserId() { return userId; }
    public String getFinancialYear() { return financialYear; }
    public BigDecimal getSection80C() { return section80C; }
    public void setSection80C(BigDecimal v) { this.section80C = v; }
    public BigDecimal getSection80DSelf() { return section80DSelf; }
    public void setSection80DSelf(BigDecimal v) { this.section80DSelf = v; }
    public BigDecimal getSection80DParents() { return section80DParents; }
    public void setSection80DParents(BigDecimal v) { this.section80DParents = v; }
    public boolean isParentsAreSeniorCitizens() { return parentsAreSeniorCitizens; }
    public void setParentsAreSeniorCitizens(boolean v) { this.parentsAreSeniorCitizens = v; }
    public BigDecimal getSection80CCD1B() { return section80CCD1B; }
    public void setSection80CCD1B(BigDecimal v) { this.section80CCD1B = v; }
    public BigDecimal getHomeLoanInterest24b() { return homeLoanInterest24b; }
    public void setHomeLoanInterest24b(BigDecimal v) { this.homeLoanInterest24b = v; }
    public BigDecimal getOtherDeductions80TTA80G() { return otherDeductions80TTA80G; }
    public void setOtherDeductions80TTA80G(BigDecimal v) { this.otherDeductions80TTA80G = v; }
    public BigDecimal getAdvanceTaxPaid() { return advanceTaxPaid; }
    public void setAdvanceTaxPaid(BigDecimal v) { this.advanceTaxPaid = v; }
    public BigDecimal getSelfAssessmentTaxPaid() { return selfAssessmentTaxPaid; }
    public void setSelfAssessmentTaxPaid(BigDecimal v) { this.selfAssessmentTaxPaid = v; }
    public Instant getCreatedAt() { return createdAt; }
    public Instant getUpdatedAt() { return updatedAt; }

    @Override
    public String toString() {
        return "TaxDeductionsEntity{id=" + id + ", userId=" + userId + ", financialYear='" + financialYear + "', amounts='[REDACTED]'}";
    }
}
