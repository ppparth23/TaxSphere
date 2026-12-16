package com.taxsphere.finance.insurance;

import com.taxsphere.finance.FinanceSupport;
import jakarta.persistence.*;

import java.math.BigDecimal;
import java.time.Instant;
import java.time.LocalDate;
import java.util.UUID;

@Entity
@Table(name = "insurance_policies")
public class InsurancePolicy {

    @Id
    private UUID id;

    @Column(name = "user_id", nullable = false)
    private UUID userId;

    @Column(name = "provider", nullable = false, length = 120)
    private String provider;

    @Column(name = "policy_name", nullable = false, length = 150)
    private String policyName;

    @Column(name = "policy_number", nullable = false, length = 64)
    private String policyNumber;

    @Enumerated(EnumType.STRING)
    @Column(name = "category", nullable = false, length = 40)
    private InsuranceCategory category;

    @Column(name = "coverage_amount", nullable = false, precision = 15, scale = 2)
    private BigDecimal coverageAmount;

    @Column(name = "annual_premium", nullable = false, precision = 15, scale = 2)
    private BigDecimal annualPremium;

    @Enumerated(EnumType.STRING)
    @Column(name = "payment_frequency", nullable = false, length = 24)
    private PremiumFrequency paymentFrequency;

    @Column(name = "start_date", nullable = false)
    private LocalDate startDate;

    @Column(name = "renewal_date", nullable = false)
    private LocalDate renewalDate;

    @Column(name = "expiry_date", nullable = false)
    private LocalDate expiryDate;

    @Column(name = "nominee_name", nullable = false, length = 120)
    private String nomineeName;

    @Column(name = "nominee_relation", nullable = false, length = 64)
    private String nomineeRelation;

    @Enumerated(EnumType.STRING)
    @Column(name = "tax_section", nullable = false, length = 32)
    private InsuranceTaxSection taxSection = InsuranceTaxSection.NONE;

    @Column(name = "created_at", nullable = false, updatable = false)
    private Instant createdAt;

    @Column(name = "updated_at", nullable = false)
    private Instant updatedAt;

    protected InsurancePolicy() {
    }

    public InsurancePolicy(UUID userId) {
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
    public String getProvider() { return provider; }
    public void setProvider(String provider) { this.provider = FinanceSupport.normalizeText(provider); }
    public String getPolicyName() { return policyName; }
    public void setPolicyName(String policyName) { this.policyName = FinanceSupport.normalizeText(policyName); }
    public String getPolicyNumber() { return policyNumber; }
    public void setPolicyNumber(String policyNumber) { this.policyNumber = FinanceSupport.normalizeText(policyNumber); }
    public InsuranceCategory getCategory() { return category; }
    public void setCategory(InsuranceCategory category) { this.category = category; }
    public BigDecimal getCoverageAmount() { return coverageAmount; }
    public void setCoverageAmount(BigDecimal coverageAmount) { this.coverageAmount = coverageAmount; }
    public BigDecimal getAnnualPremium() { return annualPremium; }
    public void setAnnualPremium(BigDecimal annualPremium) { this.annualPremium = annualPremium; }
    public PremiumFrequency getPaymentFrequency() { return paymentFrequency; }
    public void setPaymentFrequency(PremiumFrequency paymentFrequency) { this.paymentFrequency = paymentFrequency; }
    public LocalDate getStartDate() { return startDate; }
    public void setStartDate(LocalDate startDate) { this.startDate = startDate; }
    public LocalDate getRenewalDate() { return renewalDate; }
    public void setRenewalDate(LocalDate renewalDate) { this.renewalDate = renewalDate; }
    public LocalDate getExpiryDate() { return expiryDate; }
    public void setExpiryDate(LocalDate expiryDate) { this.expiryDate = expiryDate; }
    public String getNomineeName() { return nomineeName; }
    public void setNomineeName(String nomineeName) { this.nomineeName = FinanceSupport.normalizeText(nomineeName); }
    public String getNomineeRelation() { return nomineeRelation; }
    public void setNomineeRelation(String nomineeRelation) { this.nomineeRelation = FinanceSupport.normalizeText(nomineeRelation); }
    public InsuranceTaxSection getTaxSection() { return taxSection; }
    public void setTaxSection(InsuranceTaxSection taxSection) { this.taxSection = taxSection; }
    public Instant getCreatedAt() { return createdAt; }
    public Instant getUpdatedAt() { return updatedAt; }

    @Override
    public String toString() {
        return "InsurancePolicy{id=" + id + ", userId=" + userId + ", category=" + category + ", sensitiveFields='[REDACTED]'}";
    }
}
