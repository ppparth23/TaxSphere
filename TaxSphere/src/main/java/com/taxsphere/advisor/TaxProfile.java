package com.taxsphere.advisor;

import jakarta.persistence.*;
import java.math.BigDecimal;
import java.time.Instant;

/**
 * Module B1: Persisted salaried/multi-source taxpayer profile.
 */
@Entity
@Table(name = "advisor_tax_profiles")
public class TaxProfile {

    @Id
    private String userId;

    @Column(precision = 18, scale = 2, nullable = false)
    private BigDecimal annualSalaryIncome = BigDecimal.ZERO;

    @Column(precision = 18, scale = 2, nullable = false)
    private BigDecimal secondaryIncome = BigDecimal.ZERO;

    @Column(precision = 18, scale = 2, nullable = false)
    private BigDecimal rentalIncome = BigDecimal.ZERO;

    @Column(precision = 18, scale = 2, nullable = false)
    private BigDecimal capitalGainsIncome = BigDecimal.ZERO;

    private int age;

    @Column(length = 20)
    private String riskComfort;

    @Column(length = 120)
    private String financialGoal;

    @Column(precision = 18, scale = 2, nullable = false)
    private BigDecimal section80CInvestments = BigDecimal.ZERO;

    @Column(precision = 18, scale = 2, nullable = false)
    private BigDecimal section80DHealthInsurance = BigDecimal.ZERO;

    @Column(precision = 18, scale = 2, nullable = false)
    private BigDecimal nps80CCD1B = BigDecimal.ZERO;

    @Column(precision = 18, scale = 2, nullable = false)
    private BigDecimal homeLoanInterest24b = BigDecimal.ZERO;

    @Column(precision = 18, scale = 2, nullable = false)
    private BigDecimal hraExemption = BigDecimal.ZERO;

    @Column(length = 30)
    private String lastRecommendedRegime;

    @Column(nullable = false)
    private Instant updatedAt = Instant.now();

    public String getUserId() { return userId; }
    public void setUserId(String userId) { this.userId = userId; }
    public BigDecimal getAnnualSalaryIncome() { return annualSalaryIncome; }
    public void setAnnualSalaryIncome(BigDecimal v) { this.annualSalaryIncome = v; }
    public BigDecimal getSecondaryIncome() { return secondaryIncome; }
    public void setSecondaryIncome(BigDecimal v) { this.secondaryIncome = v; }
    public BigDecimal getRentalIncome() { return rentalIncome; }
    public void setRentalIncome(BigDecimal v) { this.rentalIncome = v; }
    public BigDecimal getCapitalGainsIncome() { return capitalGainsIncome; }
    public void setCapitalGainsIncome(BigDecimal v) { this.capitalGainsIncome = v; }
    public int getAge() { return age; }
    public void setAge(int age) { this.age = age; }
    public String getRiskComfort() { return riskComfort; }
    public void setRiskComfort(String riskComfort) { this.riskComfort = riskComfort; }
    public String getFinancialGoal() { return financialGoal; }
    public void setFinancialGoal(String financialGoal) { this.financialGoal = financialGoal; }
    public BigDecimal getSection80CInvestments() { return section80CInvestments; }
    public void setSection80CInvestments(BigDecimal v) { this.section80CInvestments = v; }
    public BigDecimal getSection80DHealthInsurance() { return section80DHealthInsurance; }
    public void setSection80DHealthInsurance(BigDecimal v) { this.section80DHealthInsurance = v; }
    public BigDecimal getNps80CCD1B() { return nps80CCD1B; }
    public void setNps80CCD1B(BigDecimal v) { this.nps80CCD1B = v; }
    public BigDecimal getHomeLoanInterest24b() { return homeLoanInterest24b; }
    public void setHomeLoanInterest24b(BigDecimal v) { this.homeLoanInterest24b = v; }
    public BigDecimal getHraExemption() { return hraExemption; }
    public void setHraExemption(BigDecimal v) { this.hraExemption = v; }
    public String getLastRecommendedRegime() { return lastRecommendedRegime; }
    public void setLastRecommendedRegime(String v) { this.lastRecommendedRegime = v; }
    public Instant getUpdatedAt() { return updatedAt; }
    public void setUpdatedAt(Instant updatedAt) { this.updatedAt = updatedAt; }
}
