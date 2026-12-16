package com.taxsphere.advisor;

import jakarta.validation.constraints.DecimalMin;
import jakarta.validation.constraints.Min;
import jakarta.validation.constraints.NotNull;
import java.math.BigDecimal;

public record TaxProfileRequest(
        @NotNull @DecimalMin("0.00") BigDecimal annualSalaryIncome,
        @DecimalMin("0.00") BigDecimal secondaryIncome,       // B5: Dividends, interest, or consulting
        @DecimalMin("0.00") BigDecimal rentalIncome,          // B5: Gross rental income (30% Sec 24(a) deduction applied)
        @DecimalMin("0.00") BigDecimal capitalGainsIncome,    // B5: Special-rate gains (excluded from Sec 87A rebate)
        @Min(18) int age,
        String riskComfort,                                   // LOW, MODERATE, HIGH
        String financialGoal,                                 // e.g., Wealth Creation, Retirement, Home Purchase
        @DecimalMin("0.00") BigDecimal section80CInvestments,
        @DecimalMin("0.00") BigDecimal section80DHealthInsurance,
        @DecimalMin("0.00") BigDecimal nps80CCD1B,            // Additional Rs. 50,000 NPS deduction
        @DecimalMin("0.00") BigDecimal homeLoanInterest24b,   // Up to Rs. 2,00,000 self-occupied property
        @DecimalMin("0.00") BigDecimal hraExemption
) {}
