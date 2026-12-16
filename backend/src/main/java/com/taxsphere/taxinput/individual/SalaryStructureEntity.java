package com.taxsphere.taxinput.individual;

import jakarta.persistence.*;

import java.math.BigDecimal;
import java.time.Instant;
import java.util.UUID;

@Entity
@Table(name = "salary_structures")
public class SalaryStructureEntity {

    @Id
    private UUID id;

    @Column(name = "user_id", nullable = false)
    private UUID userId;

    @Column(name = "financial_year", nullable = false, length = 16)
    private String financialYear;

    @Column(name = "basic_monthly", nullable = false, precision = 15, scale = 2)
    private BigDecimal basicMonthly;

    @Column(name = "hra_monthly", nullable = false, precision = 15, scale = 2)
    private BigDecimal hraMonthly;

    @Column(name = "special_allowance_monthly", nullable = false, precision = 15, scale = 2)
    private BigDecimal specialAllowanceMonthly;

    @Column(name = "lta_monthly", nullable = false, precision = 15, scale = 2)
    private BigDecimal ltaMonthly;

    @Column(name = "annual_bonus", nullable = false, precision = 15, scale = 2)
    private BigDecimal annualBonus;

    @Column(name = "other_annual_income", nullable = false, precision = 15, scale = 2)
    private BigDecimal otherAnnualIncome;

    @Column(name = "employee_pf_monthly", nullable = false, precision = 15, scale = 2)
    private BigDecimal employeePfMonthly;

    @Column(name = "employer_pf_monthly", nullable = false, precision = 15, scale = 2)
    private BigDecimal employerPfMonthly;

    @Column(name = "professional_tax_monthly", nullable = false, precision = 15, scale = 2)
    private BigDecimal professionalTaxMonthly;

    @Column(name = "monthly_tds", nullable = false, precision = 15, scale = 2)
    private BigDecimal monthlyTds;

    @Column(name = "monthly_rent_paid", nullable = false, precision = 15, scale = 2)
    private BigDecimal monthlyRentPaid;

    @Column(name = "lta_claimed_annual", nullable = false, precision = 15, scale = 2)
    private BigDecimal ltaClaimedAnnual;

    @Column(name = "previous_year_ctc", nullable = false, precision = 15, scale = 2)
    private BigDecimal previousYearCtc;

    @Column(name = "previous_month_net_salary", nullable = false, precision = 15, scale = 2)
    private BigDecimal previousMonthNetSalary;

    @Column(name = "created_at", nullable = false, updatable = false)
    private Instant createdAt;

    @Column(name = "updated_at", nullable = false)
    private Instant updatedAt;

    protected SalaryStructureEntity() {
    }

    public SalaryStructureEntity(UUID userId, String financialYear) {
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
    public BigDecimal getBasicMonthly() { return basicMonthly; }
    public void setBasicMonthly(BigDecimal v) { this.basicMonthly = v; }
    public BigDecimal getHraMonthly() { return hraMonthly; }
    public void setHraMonthly(BigDecimal v) { this.hraMonthly = v; }
    public BigDecimal getSpecialAllowanceMonthly() { return specialAllowanceMonthly; }
    public void setSpecialAllowanceMonthly(BigDecimal v) { this.specialAllowanceMonthly = v; }
    public BigDecimal getLtaMonthly() { return ltaMonthly; }
    public void setLtaMonthly(BigDecimal v) { this.ltaMonthly = v; }
    public BigDecimal getAnnualBonus() { return annualBonus; }
    public void setAnnualBonus(BigDecimal v) { this.annualBonus = v; }
    public BigDecimal getOtherAnnualIncome() { return otherAnnualIncome; }
    public void setOtherAnnualIncome(BigDecimal v) { this.otherAnnualIncome = v; }
    public BigDecimal getEmployeePfMonthly() { return employeePfMonthly; }
    public void setEmployeePfMonthly(BigDecimal v) { this.employeePfMonthly = v; }
    public BigDecimal getEmployerPfMonthly() { return employerPfMonthly; }
    public void setEmployerPfMonthly(BigDecimal v) { this.employerPfMonthly = v; }
    public BigDecimal getProfessionalTaxMonthly() { return professionalTaxMonthly; }
    public void setProfessionalTaxMonthly(BigDecimal v) { this.professionalTaxMonthly = v; }
    public BigDecimal getMonthlyTds() { return monthlyTds; }
    public void setMonthlyTds(BigDecimal v) { this.monthlyTds = v; }
    public BigDecimal getMonthlyRentPaid() { return monthlyRentPaid; }
    public void setMonthlyRentPaid(BigDecimal v) { this.monthlyRentPaid = v; }
    public BigDecimal getLtaClaimedAnnual() { return ltaClaimedAnnual; }
    public void setLtaClaimedAnnual(BigDecimal v) { this.ltaClaimedAnnual = v; }
    public BigDecimal getPreviousYearCtc() { return previousYearCtc; }
    public void setPreviousYearCtc(BigDecimal v) { this.previousYearCtc = v; }
    public BigDecimal getPreviousMonthNetSalary() { return previousMonthNetSalary; }
    public void setPreviousMonthNetSalary(BigDecimal v) { this.previousMonthNetSalary = v; }
    public Instant getCreatedAt() { return createdAt; }
    public Instant getUpdatedAt() { return updatedAt; }

    @Override
    public String toString() {
        return "SalaryStructureEntity{id=" + id + ", userId=" + userId + ", financialYear='" + financialYear + "', amounts='[REDACTED]'}";
    }
}
