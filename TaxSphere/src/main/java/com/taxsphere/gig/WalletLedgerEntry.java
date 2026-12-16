package com.taxsphere.gig;

import jakarta.persistence.*;
import java.math.BigDecimal;
import java.time.Instant;

@Entity
@Table(name = "gig_wallet_ledger")
public class WalletLedgerEntry {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @Column(nullable = false)
    private String userId;

    @Column(nullable = false, length = 20)
    private String entryType; // CREDIT_TAX_PARK, DEBIT_ADVANCE_TAX

    @Column(precision = 18, scale = 2, nullable = false)
    private BigDecimal amount;

    @Column(nullable = false)
    private String referenceId;

    @Column(nullable = false, updatable = false)
    private Instant recordedAt = Instant.now();

    public Long getId() { return id; }
    public String getUserId() { return userId; }
    public void setUserId(String userId) { this.userId = userId; }
    public String getEntryType() { return entryType; }
    public void setEntryType(String entryType) { this.entryType = entryType; }
    public BigDecimal getAmount() { return amount; }
    public void setAmount(BigDecimal amount) { this.amount = amount; }
    public String getReferenceId() { return referenceId; }
    public void setReferenceId(String referenceId) { this.referenceId = referenceId; }
    public Instant getRecordedAt() { return recordedAt; }
}
