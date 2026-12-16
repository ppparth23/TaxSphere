package com.taxsphere.platform;

import jakarta.persistence.*;
import jakarta.validation.constraints.DecimalMin;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import java.math.BigDecimal;
import java.time.Instant;

@Entity
@Table(name = "platform_tax_rules")
public class TaxRuleConfig {

    @Id
    @NotBlank
    private String assessmentYear;

    @NotNull @DecimalMin("0.00")
    @Column(precision = 18, scale = 2, nullable = false)
    private BigDecimal oldRegimeStandardDeduction;

    @NotNull @DecimalMin("0.00")
    @Column(precision = 18, scale = 2, nullable = false)
    private BigDecimal newRegimeStandardDeduction;

    @NotNull @DecimalMin("0.00")
    @Column(precision = 18, scale = 2, nullable = false)
    private BigDecimal section80CLimit;

    @NotNull @DecimalMin("0.00")
    @Column(precision = 18, scale = 2, nullable = false)
    private BigDecimal section80DLimit;

    @NotNull @DecimalMin("0.00")
    @Column(precision = 18, scale = 2, nullable = false)
    private BigDecimal section80DSeniorLimit = new BigDecimal("50000");

    @NotNull @DecimalMin("0.00")
    @Column(precision = 18, scale = 2, nullable = false)
    private BigDecimal section80CCD1BLimit = new BigDecimal("50000");

    @NotNull @DecimalMin("0.00")
    @Column(precision = 18, scale = 2, nullable = false)
    private BigDecimal section24bHomeLoanLimit = new BigDecimal("200000");

    @NotNull @DecimalMin("0.00")
    @Column(precision = 18, scale = 2, nullable = false)
    private BigDecimal oldRegimeRebateLimit = new BigDecimal("500000");

    @NotNull @DecimalMin("0.00")
    @Column(precision = 18, scale = 2, nullable = false)
    private BigDecimal newRegimeRebateLimit = new BigDecimal("1200000");

    @NotNull @DecimalMin("0.00")
    @Column(precision = 5, scale = 4, nullable = false)
    private BigDecimal cessRate = new BigDecimal("0.04");

    @NotNull @DecimalMin("0.00")
    @Column(precision = 10, scale = 2, nullable = false)
    private BigDecimal gstMismatchTolerance = new BigDecimal("1.00");

    @Column(nullable = false)
    private boolean active = true;

    @Column(nullable = false)
    private Instant updatedAt = Instant.now();

    public static TaxRuleConfig defaultRules() {
        TaxRuleConfig cfg = new TaxRuleConfig();
        cfg.setAssessmentYear("AY-2026-27");
        cfg.setOldRegimeStandardDeduction(new BigDecimal("50000"));
        cfg.setNewRegimeStandardDeduction(new BigDecimal("75000"));
        cfg.setSection80CLimit(new BigDecimal("150000"));
        cfg.setSection80DLimit(new BigDecimal("25000"));
        cfg.setSection80DSeniorLimit(new BigDecimal("50000"));
        cfg.setSection80CCD1BLimit(new BigDecimal("50000"));
        cfg.setSection24bHomeLoanLimit(new BigDecimal("200000"));
        cfg.setOldRegimeRebateLimit(new BigDecimal("500000"));
        cfg.setNewRegimeRebateLimit(new BigDecimal("1200000"));
        cfg.setCessRate(new BigDecimal("0.04"));
        cfg.setGstMismatchTolerance(new BigDecimal("1.00"));
        cfg.setActive(true);
        return cfg;
    }

    public String getAssessmentYear() { return assessmentYear; }
    public void setAssessmentYear(String assessmentYear) { this.assessmentYear = assessmentYear; }
    public BigDecimal getOldRegimeStandardDeduction() { return oldRegimeStandardDeduction; }
    public void setOldRegimeStandardDeduction(BigDecimal v) { this.oldRegimeStandardDeduction = v; }
    public BigDecimal getNewRegimeStandardDeduction() { return newRegimeStandardDeduction; }
    public void setNewRegimeStandardDeduction(BigDecimal v) { this.newRegimeStandardDeduction = v; }
    public BigDecimal getSection80CLimit() { return section80CLimit; }
    public void setSection80CLimit(BigDecimal v) { this.section80CLimit = v; }
    public BigDecimal getSection80DLimit() { return section80DLimit; }
    public void setSection80DLimit(BigDecimal v) { this.section80DLimit = v; }
    public BigDecimal getSection80DSeniorLimit() { return section80DSeniorLimit; }
    public void setSection80DSeniorLimit(BigDecimal v) { this.section80DSeniorLimit = v; }
    public BigDecimal getSection80CCD1BLimit() { return section80CCD1BLimit; }
    public void setSection80CCD1BLimit(BigDecimal v) { this.section80CCD1BLimit = v; }
    public BigDecimal getSection24bHomeLoanLimit() { return section24bHomeLoanLimit; }
    public void setSection24bHomeLoanLimit(BigDecimal v) { this.section24bHomeLoanLimit = v; }
    public BigDecimal getOldRegimeRebateLimit() { return oldRegimeRebateLimit; }
    public void setOldRegimeRebateLimit(BigDecimal v) { this.oldRegimeRebateLimit = v; }
    public BigDecimal getNewRegimeRebateLimit() { return newRegimeRebateLimit; }
    public void setNewRegimeRebateLimit(BigDecimal v) { this.newRegimeRebateLimit = v; }
    public BigDecimal getCessRate() { return cessRate; }
    public void setCessRate(BigDecimal v) { this.cessRate = v; }
    public BigDecimal getGstMismatchTolerance() { return gstMismatchTolerance; }
    public void setGstMismatchTolerance(BigDecimal v) { this.gstMismatchTolerance = v; }
    public boolean isActive() { return active; }
    public void setActive(boolean active) { this.active = active; }
    public Instant getUpdatedAt() { return updatedAt; }
    public void setUpdatedAt(Instant updatedAt) { this.updatedAt = updatedAt; }
}
