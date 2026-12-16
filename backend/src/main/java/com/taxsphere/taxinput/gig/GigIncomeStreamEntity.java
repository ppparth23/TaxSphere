package com.taxsphere.taxinput.gig;

import com.taxsphere.finance.FinanceSupport;
import jakarta.persistence.*;

import java.math.BigDecimal;
import java.time.Instant;
import java.util.UUID;

@Entity
@Table(name = "gig_income_streams")
public class GigIncomeStreamEntity {

    @Id
    private UUID id;

    @Column(name = "user_id", nullable = false)
    private UUID userId;

    @Column(name = "financial_year", nullable = false, length = 16)
    private String financialYear;

    @Column(name = "client_or_platform", nullable = false, length = 150)
    private String clientOrPlatform;

    @Enumerated(EnumType.STRING)
    @Column(name = "stream_type", nullable = false, length = 32)
    private GigStreamType streamType;

    @Column(name = "monthly_avg_payout", nullable = false, precision = 15, scale = 2)
    private BigDecimal monthlyAvgPayout;

    @Column(name = "ytd_received", nullable = false, precision = 15, scale = 2)
    private BigDecimal ytdReceived;

    @Column(name = "tds_deducted_rate", nullable = false, precision = 6, scale = 3)
    private BigDecimal tdsDeductedRate;

    @Enumerated(EnumType.STRING)
    @Column(name = "tds_section", nullable = false, length = 24)
    private GigTdsSection tdsSection;

    @Column(name = "gst_applicable", nullable = false)
    private boolean gstApplicable;

    @Column(name = "created_at", nullable = false, updatable = false)
    private Instant createdAt;

    @Column(name = "updated_at", nullable = false)
    private Instant updatedAt;

    protected GigIncomeStreamEntity() {
    }

    public GigIncomeStreamEntity(UUID userId, String financialYear) {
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
    public String getClientOrPlatform() { return clientOrPlatform; }
    public void setClientOrPlatform(String v) { this.clientOrPlatform = FinanceSupport.normalizeText(v); }
    public GigStreamType getStreamType() { return streamType; }
    public void setStreamType(GigStreamType v) { this.streamType = v; }
    public BigDecimal getMonthlyAvgPayout() { return monthlyAvgPayout; }
    public void setMonthlyAvgPayout(BigDecimal v) { this.monthlyAvgPayout = v; }
    public BigDecimal getYtdReceived() { return ytdReceived; }
    public void setYtdReceived(BigDecimal v) { this.ytdReceived = v; }
    public BigDecimal getTdsDeductedRate() { return tdsDeductedRate; }
    public void setTdsDeductedRate(BigDecimal v) { this.tdsDeductedRate = v; }
    public GigTdsSection getTdsSection() { return tdsSection; }
    public void setTdsSection(GigTdsSection v) { this.tdsSection = v; }
    public boolean isGstApplicable() { return gstApplicable; }
    public void setGstApplicable(boolean v) { this.gstApplicable = v; }
    public Instant getCreatedAt() { return createdAt; }
    public Instant getUpdatedAt() { return updatedAt; }

    @Override
    public String toString() {
        return "GigIncomeStreamEntity{id=" + id + ", userId=" + userId + ", financialYear='" + financialYear + "', amounts='[REDACTED]'}";
    }
}
