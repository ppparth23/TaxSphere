package com.taxsphere.taxinput.corporate;

import jakarta.persistence.*;

import java.math.BigDecimal;
import java.time.Instant;
import java.util.UUID;

@Entity
@Table(name = "corporate_gst_quarters")
public class CorporateGstQuarterEntity {

    @Id
    private UUID id;

    @Column(name = "organization_id", nullable = false)
    private UUID organizationId;

    @Column(name = "financial_year", nullable = false, length = 16)
    private String financialYear;

    @Enumerated(EnumType.STRING)
    @Column(name = "quarter_code", nullable = false, length = 8)
    private GstQuarterCode quarter;

    @Column(name = "output_gst", nullable = false, precision = 15, scale = 2)
    private BigDecimal outputGst;

    @Column(name = "input_tax_credit", nullable = false, precision = 15, scale = 2)
    private BigDecimal inputTaxCredit;

    @Enumerated(EnumType.STRING)
    @Column(name = "filed_status", nullable = false, length = 32)
    private GstFiledStatus filedStatus;

    @Column(name = "updated_by")
    private UUID updatedBy;

    @Column(name = "created_at", nullable = false, updatable = false)
    private Instant createdAt;

    @Column(name = "updated_at", nullable = false)
    private Instant updatedAt;

    protected CorporateGstQuarterEntity() {
    }

    public CorporateGstQuarterEntity(UUID organizationId, String financialYear, GstQuarterCode quarter) {
        this.id = UUID.randomUUID();
        this.organizationId = organizationId;
        this.financialYear = financialYear;
        this.quarter = quarter;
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
    public GstQuarterCode getQuarter() { return quarter; }
    public BigDecimal getOutputGst() { return outputGst; }
    public void setOutputGst(BigDecimal v) { this.outputGst = v; }
    public BigDecimal getInputTaxCredit() { return inputTaxCredit; }
    public void setInputTaxCredit(BigDecimal v) { this.inputTaxCredit = v; }
    public GstFiledStatus getFiledStatus() { return filedStatus; }
    public void setFiledStatus(GstFiledStatus v) { this.filedStatus = v; }
    public UUID getUpdatedBy() { return updatedBy; }
    public void setUpdatedBy(UUID updatedBy) { this.updatedBy = updatedBy; }
    public Instant getCreatedAt() { return createdAt; }
    public Instant getUpdatedAt() { return updatedAt; }

    @Override
    public String toString() {
        return "CorporateGstQuarterEntity{id=" + id + ", organizationId=" + organizationId + ", financialYear='" + financialYear + "', quarter=" + quarter + ", amounts='[REDACTED]'}";
    }
}
