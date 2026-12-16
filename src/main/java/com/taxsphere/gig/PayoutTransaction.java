package com.taxsphere.gig;

import jakarta.persistence.*;
import java.math.BigDecimal;
import java.time.Instant;

@Entity
@Table(name = "gig_payout_transactions", indexes = {
    @Index(name = "idx_payout_user_fy", columnList = "user_id, financial_year")
})
public class PayoutTransaction {

    @Id
    private String transactionId; // Idempotency key from payout platform webhook

    @Column(nullable = false)
    private String userId;

    @Column(nullable = false)
    private String platformName;

    @Column(nullable = false, length = 15)
    private String financialYear = "2026-27";

    @Column(precision = 18, scale = 2, nullable = false)
    private BigDecimal grossPayoutAmount;

    @Column(precision = 5, scale = 4, nullable = false)
    private BigDecimal effectiveReserveRate;

    @Column(precision = 18, scale = 2, nullable = false)
    private BigDecimal taxParkedAmount;

    @Column(nullable = false)
    private Instant receivedAt = Instant.now();

    public String getTransactionId() { return transactionId; }
    public void setTransactionId(String transactionId) { this.transactionId = transactionId; }
    public String getUserId() { return userId; }
    public void setUserId(String userId) { this.userId = userId; }
    public String getPlatformName() { return platformName; }
    public void setPlatformName(String platformName) { this.platformName = platformName; }
    public String getFinancialYear() { return financialYear; }
    public void setFinancialYear(String financialYear) { this.financialYear = financialYear; }
    public BigDecimal getGrossPayoutAmount() { return grossPayoutAmount; }
    public void setGrossPayoutAmount(BigDecimal v) { this.grossPayoutAmount = v; }
    public BigDecimal getEffectiveReserveRate() { return effectiveReserveRate; }
    public void setEffectiveReserveRate(BigDecimal v) { this.effectiveReserveRate = v; }
    public BigDecimal getTaxParkedAmount() { return taxParkedAmount; }
    public void setTaxParkedAmount(BigDecimal v) { this.taxParkedAmount = v; }
    public Instant getReceivedAt() { return receivedAt; }
}
