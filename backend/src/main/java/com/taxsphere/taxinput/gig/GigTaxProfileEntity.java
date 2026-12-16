package com.taxsphere.taxinput.gig;

import com.taxsphere.finance.FinanceSupport;
import jakarta.persistence.*;

import java.math.BigDecimal;
import java.time.Instant;
import java.util.UUID;

@Entity
@Table(name = "gig_tax_profiles")
public class GigTaxProfileEntity {

    @Id
    private UUID id;

    @Column(name = "user_id", nullable = false)
    private UUID userId;

    @Column(name = "financial_year", nullable = false, length = 16)
    private String financialYear;

    @Column(name = "profession_title", nullable = false, length = 150)
    private String professionTitle;

    @Enumerated(EnumType.STRING)
    @Column(name = "presumptive_scheme", nullable = false, length = 24)
    private PresumptiveScheme presumptiveScheme;

    @Column(name = "gst_registered", nullable = false)
    private boolean gstRegistered;

    @Column(name = "gst_threshold", nullable = false, precision = 15, scale = 2)
    private BigDecimal gstThreshold;

    @Column(name = "advance_paid_q1_jun", nullable = false, precision = 15, scale = 2)
    private BigDecimal advancePaidQ1Jun = BigDecimal.ZERO;

    @Column(name = "advance_paid_q2_sep", nullable = false, precision = 15, scale = 2)
    private BigDecimal advancePaidQ2Sep = BigDecimal.ZERO;

    @Column(name = "advance_paid_q3_dec", nullable = false, precision = 15, scale = 2)
    private BigDecimal advancePaidQ3Dec = BigDecimal.ZERO;

    @Column(name = "advance_paid_q4_mar", nullable = false, precision = 15, scale = 2)
    private BigDecimal advancePaidQ4Mar = BigDecimal.ZERO;

    @Column(name = "created_at", nullable = false, updatable = false)
    private Instant createdAt;

    @Column(name = "updated_at", nullable = false)
    private Instant updatedAt;

    protected GigTaxProfileEntity() {
    }

    public GigTaxProfileEntity(UUID userId, String financialYear) {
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
    public String getProfessionTitle() { return professionTitle; }
    public void setProfessionTitle(String v) { this.professionTitle = FinanceSupport.normalizeText(v); }
    public PresumptiveScheme getPresumptiveScheme() { return presumptiveScheme; }
    public void setPresumptiveScheme(PresumptiveScheme v) { this.presumptiveScheme = v; }
    public boolean isGstRegistered() { return gstRegistered; }
    public void setGstRegistered(boolean v) { this.gstRegistered = v; }
    public BigDecimal getGstThreshold() { return gstThreshold; }
    public void setGstThreshold(BigDecimal v) { this.gstThreshold = v; }
    public BigDecimal getAdvancePaidQ1Jun() { return advancePaidQ1Jun; }
    public void setAdvancePaidQ1Jun(BigDecimal v) { this.advancePaidQ1Jun = v; }
    public BigDecimal getAdvancePaidQ2Sep() { return advancePaidQ2Sep; }
    public void setAdvancePaidQ2Sep(BigDecimal v) { this.advancePaidQ2Sep = v; }
    public BigDecimal getAdvancePaidQ3Dec() { return advancePaidQ3Dec; }
    public void setAdvancePaidQ3Dec(BigDecimal v) { this.advancePaidQ3Dec = v; }
    public BigDecimal getAdvancePaidQ4Mar() { return advancePaidQ4Mar; }
    public void setAdvancePaidQ4Mar(BigDecimal v) { this.advancePaidQ4Mar = v; }
    public Instant getCreatedAt() { return createdAt; }
    public Instant getUpdatedAt() { return updatedAt; }

    @Override
    public String toString() {
        return "GigTaxProfileEntity{id=" + id + ", userId=" + userId + ", financialYear='" + financialYear + "', amounts='[REDACTED]'}";
    }
}
