package com.taxsphere.taxinput.gig;

import com.taxsphere.finance.FinanceSupport;
import jakarta.persistence.*;

import java.math.BigDecimal;
import java.time.Instant;
import java.util.UUID;

@Entity
@Table(name = "gig_expenses")
public class GigExpenseEntity {

    @Id
    private UUID id;

    @Column(name = "user_id", nullable = false)
    private UUID userId;

    @Column(name = "financial_year", nullable = false, length = 16)
    private String financialYear;

    @Column(name = "category", nullable = false, length = 100)
    private String category;

    @Column(name = "description", nullable = false, length = 255)
    private String description;

    @Column(name = "annual_amount", nullable = false, precision = 15, scale = 2)
    private BigDecimal annualAmount;

    @Column(name = "deductible_percent", nullable = false, precision = 6, scale = 2)
    private BigDecimal deductiblePercent;

    @Column(name = "created_at", nullable = false, updatable = false)
    private Instant createdAt;

    @Column(name = "updated_at", nullable = false)
    private Instant updatedAt;

    protected GigExpenseEntity() {
    }

    public GigExpenseEntity(UUID userId, String financialYear) {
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
    public void setFinancialYear(String fy) { this.financialYear = fy; }
    public String getCategory() { return category; }
    public void setCategory(String v) { this.category = FinanceSupport.normalizeText(v); }
    public String getDescription() { return description; }
    public void setDescription(String v) { this.description = FinanceSupport.normalizeText(v); }
    public BigDecimal getAnnualAmount() { return annualAmount; }
    public void setAnnualAmount(BigDecimal v) { this.annualAmount = v; }
    public BigDecimal getDeductiblePercent() { return deductiblePercent; }
    public void setDeductiblePercent(BigDecimal v) { this.deductiblePercent = v; }
    public Instant getCreatedAt() { return createdAt; }
    public Instant getUpdatedAt() { return updatedAt; }

    @Override
    public String toString() {
        return "GigExpenseEntity{id=" + id + ", userId=" + userId + ", financialYear='" + financialYear + "', amounts='[REDACTED]'}";
    }
}
