package com.taxsphere.finance.networth;

import com.taxsphere.finance.FinanceSupport;
import jakarta.persistence.*;

import java.math.BigDecimal;
import java.time.Instant;
import java.util.UUID;

@Entity
@Table(name = "liabilities")
public class LiabilityRecord {

    @Id
    private UUID id;

    @Column(name = "user_id", nullable = false)
    private UUID userId;

    @Column(name = "name", nullable = false, length = 150)
    private String name;

    @Column(name = "lender", nullable = false, length = 150)
    private String lender;

    @Enumerated(EnumType.STRING)
    @Column(name = "category", nullable = false, length = 40)
    private LiabilityCategory category;

    @Column(name = "outstanding_balance", nullable = false, precision = 15, scale = 2)
    private BigDecimal outstandingBalance;

    @Column(name = "original_principal", nullable = false, precision = 15, scale = 2)
    private BigDecimal originalPrincipal;

    @Column(name = "monthly_emi", nullable = false, precision = 15, scale = 2)
    private BigDecimal monthlyEmi;

    @Column(name = "interest_rate", nullable = false, precision = 6, scale = 3)
    private BigDecimal interestRate;

    @Column(name = "remaining_tenure_months", nullable = false)
    private int remainingTenureMonths;

    @Column(name = "annual_interest_paid", precision = 15, scale = 2)
    private BigDecimal annualInterestPaid;

    @Column(name = "created_at", nullable = false, updatable = false)
    private Instant createdAt;

    @Column(name = "updated_at", nullable = false)
    private Instant updatedAt;

    protected LiabilityRecord() {
    }

    public LiabilityRecord(UUID userId) {
        this.id = UUID.randomUUID();
        this.userId = userId;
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
    public String getName() { return name; }
    public void setName(String name) { this.name = FinanceSupport.normalizeText(name); }
    public String getLender() { return lender; }
    public void setLender(String lender) { this.lender = FinanceSupport.normalizeText(lender); }
    public LiabilityCategory getCategory() { return category; }
    public void setCategory(LiabilityCategory category) { this.category = category; }
    public BigDecimal getOutstandingBalance() { return outstandingBalance; }
    public void setOutstandingBalance(BigDecimal outstandingBalance) { this.outstandingBalance = outstandingBalance; }
    public BigDecimal getOriginalPrincipal() { return originalPrincipal; }
    public void setOriginalPrincipal(BigDecimal originalPrincipal) { this.originalPrincipal = originalPrincipal; }
    public BigDecimal getMonthlyEmi() { return monthlyEmi; }
    public void setMonthlyEmi(BigDecimal monthlyEmi) { this.monthlyEmi = monthlyEmi; }
    public BigDecimal getInterestRate() { return interestRate; }
    public void setInterestRate(BigDecimal interestRate) { this.interestRate = interestRate; }
    public int getRemainingTenureMonths() { return remainingTenureMonths; }
    public void setRemainingTenureMonths(int remainingTenureMonths) { this.remainingTenureMonths = remainingTenureMonths; }
    public BigDecimal getAnnualInterestPaid() { return annualInterestPaid; }
    public void setAnnualInterestPaid(BigDecimal annualInterestPaid) { this.annualInterestPaid = annualInterestPaid; }
    public Instant getCreatedAt() { return createdAt; }
    public Instant getUpdatedAt() { return updatedAt; }

    @Override
    public String toString() {
        return "LiabilityRecord{id=" + id + ", userId=" + userId + ", category=" + category + ", financialValues='[REDACTED]'}";
    }
}
