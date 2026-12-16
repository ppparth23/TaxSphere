package com.taxsphere.gig;

import jakarta.persistence.*;
import java.math.BigDecimal;
import java.time.Instant;

@Entity
@Table(name = "gig_tax_wallets")
public class TaxWallet {

    @Id
    private String userId;

    @Version
    private Long version; // Optimistic locking prevents lost updates on concurrent payout webhooks

    @Column(precision = 18, scale = 2, nullable = false)
    private BigDecimal totalMergedGrossIncome = BigDecimal.ZERO;

    @Column(precision = 18, scale = 2, nullable = false)
    private BigDecimal parkedTaxBalance = BigDecimal.ZERO;

    @Column(precision = 18, scale = 2, nullable = false)
    private BigDecimal totalAdvanceTaxPaid = BigDecimal.ZERO;

    @Column(nullable = false)
    private Instant updatedAt = Instant.now();

    public TaxWallet() {}

    public TaxWallet(String userId) {
        this.userId = userId;
    }

    public String getUserId() { return userId; }
    public Long getVersion() { return version; }
    public BigDecimal getTotalMergedGrossIncome() { return totalMergedGrossIncome; }
    public void setTotalMergedGrossIncome(BigDecimal v) { this.totalMergedGrossIncome = v; }
    public BigDecimal getParkedTaxBalance() { return parkedTaxBalance; }
    public void setParkedTaxBalance(BigDecimal v) { this.parkedTaxBalance = v; }
    public BigDecimal getTotalAdvanceTaxPaid() { return totalAdvanceTaxPaid; }
    public void setTotalAdvanceTaxPaid(BigDecimal v) { this.totalAdvanceTaxPaid = v; }
    public Instant getUpdatedAt() { return updatedAt; }
    public void setUpdatedAt(Instant updatedAt) { this.updatedAt = updatedAt; }
}
