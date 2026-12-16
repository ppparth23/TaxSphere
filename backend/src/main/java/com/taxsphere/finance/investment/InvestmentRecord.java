package com.taxsphere.finance.investment;

import com.taxsphere.finance.FinanceSupport;
import jakarta.persistence.*;

import java.math.BigDecimal;
import java.time.Instant;
import java.time.LocalDate;
import java.util.UUID;

@Entity
@Table(name = "investments")
public class InvestmentRecord {

    @Id
    private UUID id;

    @Column(name = "user_id", nullable = false)
    private UUID userId;

    @Column(name = "name", nullable = false, length = 150)
    private String name;

    @Enumerated(EnumType.STRING)
    @Column(name = "category", nullable = false, length = 40)
    private InvestmentCategory category;

    @Column(name = "invested_amount", nullable = false, precision = 15, scale = 2)
    private BigDecimal investedAmount;

    @Column(name = "current_value", nullable = false, precision = 15, scale = 2)
    private BigDecimal currentValue;

    @Column(name = "realized_gain", nullable = false, precision = 15, scale = 2)
    private BigDecimal realizedGain = BigDecimal.ZERO;

    @Column(name = "investment_date", nullable = false)
    private LocalDate investmentDate;

    @Column(name = "maturity_date")
    private LocalDate maturityDate;

    @Column(name = "monthly_sip", precision = 15, scale = 2)
    private BigDecimal monthlySip;

    @Enumerated(EnumType.STRING)
    @Column(name = "tax_section", nullable = false, length = 32)
    private InvestmentTaxSection taxSection = InvestmentTaxSection.NONE;

    @Column(name = "notes", length = 500)
    private String notes;

    @Column(name = "created_at", nullable = false, updatable = false)
    private Instant createdAt;

    @Column(name = "updated_at", nullable = false)
    private Instant updatedAt;

    protected InvestmentRecord() {
    }

    public InvestmentRecord(UUID userId) {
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
    public InvestmentCategory getCategory() { return category; }
    public void setCategory(InvestmentCategory category) { this.category = category; }
    public BigDecimal getInvestedAmount() { return investedAmount; }
    public void setInvestedAmount(BigDecimal investedAmount) { this.investedAmount = investedAmount; }
    public BigDecimal getCurrentValue() { return currentValue; }
    public void setCurrentValue(BigDecimal currentValue) { this.currentValue = currentValue; }
    public BigDecimal getRealizedGain() { return realizedGain; }
    public void setRealizedGain(BigDecimal realizedGain) { this.realizedGain = realizedGain; }
    public LocalDate getInvestmentDate() { return investmentDate; }
    public void setInvestmentDate(LocalDate investmentDate) { this.investmentDate = investmentDate; }
    public LocalDate getMaturityDate() { return maturityDate; }
    public void setMaturityDate(LocalDate maturityDate) { this.maturityDate = maturityDate; }
    public BigDecimal getMonthlySip() { return monthlySip; }
    public void setMonthlySip(BigDecimal monthlySip) { this.monthlySip = monthlySip; }
    public InvestmentTaxSection getTaxSection() { return taxSection; }
    public void setTaxSection(InvestmentTaxSection taxSection) { this.taxSection = taxSection; }
    public String getNotes() { return notes; }
    public void setNotes(String notes) { this.notes = FinanceSupport.normalizeText(notes); }
    public Instant getCreatedAt() { return createdAt; }
    public Instant getUpdatedAt() { return updatedAt; }

    @Override
    public String toString() {
        return "InvestmentRecord{id=" + id + ", userId=" + userId + ", category=" + category + ", financialValues='[REDACTED]'}";
    }
}
