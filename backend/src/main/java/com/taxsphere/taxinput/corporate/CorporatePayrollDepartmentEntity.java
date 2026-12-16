package com.taxsphere.taxinput.corporate;

import com.taxsphere.finance.FinanceSupport;
import jakarta.persistence.*;

import java.math.BigDecimal;
import java.time.Instant;
import java.util.UUID;

@Entity
@Table(name = "corporate_payroll_departments")
public class CorporatePayrollDepartmentEntity {

    @Id
    private UUID id;

    @Column(name = "organization_id", nullable = false)
    private UUID organizationId;

    @Column(name = "financial_year", nullable = false, length = 16)
    private String financialYear;

    @Column(name = "department", nullable = false, length = 120)
    private String department;

    @Column(name = "headcount", nullable = false)
    private int headcount;

    @Column(name = "monthly_gross_payroll", nullable = false, precision = 15, scale = 2)
    private BigDecimal monthlyGrossPayroll;

    @Column(name = "monthly_tds_192", nullable = false, precision = 15, scale = 2)
    private BigDecimal monthlyTds192;

    @Column(name = "monthly_employer_pf", nullable = false, precision = 15, scale = 2)
    private BigDecimal monthlyEmployerPf;

    @Column(name = "created_by")
    private UUID createdBy;

    @Column(name = "created_at", nullable = false, updatable = false)
    private Instant createdAt;

    @Column(name = "updated_at", nullable = false)
    private Instant updatedAt;

    protected CorporatePayrollDepartmentEntity() {
    }

    public CorporatePayrollDepartmentEntity(UUID organizationId, String financialYear) {
        this.id = UUID.randomUUID();
        this.organizationId = organizationId;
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
    public UUID getOrganizationId() { return organizationId; }
    public String getFinancialYear() { return financialYear; }
    public void setFinancialYear(String fy) { this.financialYear = fy; }
    public String getDepartment() { return department; }
    public void setDepartment(String v) { this.department = FinanceSupport.normalizeText(v); }
    public int getHeadcount() { return headcount; }
    public void setHeadcount(int v) { this.headcount = v; }
    public BigDecimal getMonthlyGrossPayroll() { return monthlyGrossPayroll; }
    public void setMonthlyGrossPayroll(BigDecimal v) { this.monthlyGrossPayroll = v; }
    public BigDecimal getMonthlyTds192() { return monthlyTds192; }
    public void setMonthlyTds192(BigDecimal v) { this.monthlyTds192 = v; }
    public BigDecimal getMonthlyEmployerPf() { return monthlyEmployerPf; }
    public void setMonthlyEmployerPf(BigDecimal v) { this.monthlyEmployerPf = v; }
    public UUID getCreatedBy() { return createdBy; }
    public void setCreatedBy(UUID createdBy) { this.createdBy = createdBy; }
    public Instant getCreatedAt() { return createdAt; }
    public Instant getUpdatedAt() { return updatedAt; }

    @Override
    public String toString() {
        return "CorporatePayrollDepartmentEntity{id=" + id + ", organizationId=" + organizationId + ", financialYear='" + financialYear + "', amounts='[REDACTED]'}";
    }
}
