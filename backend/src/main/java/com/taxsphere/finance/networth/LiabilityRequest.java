package com.taxsphere.finance.networth;

import com.taxsphere.finance.FinanceSupport;
import jakarta.validation.constraints.*;

import java.math.BigDecimal;

public record LiabilityRequest(
        @NotBlank(message = "Liability name is required.")
        @Size(max = 150, message = "Liability name must not exceed 150 characters.")
        String name,

        @NotBlank(message = "Lender is required.")
        @Size(max = 150, message = "Lender must not exceed 150 characters.")
        String lender,

        @NotNull(message = "Liability category is required.")
        LiabilityCategory category,

        @NotNull(message = "Outstanding balance is required.")
        @DecimalMin(value = "0.00", message = "Outstanding balance cannot be negative.")
        @Digits(integer = 13, fraction = 2, message = "Outstanding balance precision exceeds limit.")
        BigDecimal outstandingBalance,

        @NotNull(message = "Original principal is required.")
        @DecimalMin(value = "0.00", message = "Original principal cannot be negative.")
        @Digits(integer = 13, fraction = 2, message = "Original principal precision exceeds limit.")
        BigDecimal originalPrincipal,

        @NotNull(message = "Monthly EMI is required.")
        @DecimalMin(value = "0.00", message = "Monthly EMI cannot be negative.")
        @Digits(integer = 13, fraction = 2, message = "Monthly EMI precision exceeds limit.")
        BigDecimal monthlyEmi,

        @NotNull(message = "Interest rate is required.")
        @DecimalMin(value = "0.000", message = "Interest rate cannot be negative.")
        @DecimalMax(value = "100.000", message = "Interest rate cannot exceed 100%.")
        @Digits(integer = 3, fraction = 3, message = "Interest rate precision exceeds limit.")
        BigDecimal interestRate,

        @NotNull(message = "Remaining tenure in months is required.")
        @Min(value = 0, message = "Remaining tenure months cannot be negative.")
        Integer remainingTenureMonths,

        @DecimalMin(value = "0.00", message = "Annual interest paid cannot be negative.")
        @Digits(integer = 13, fraction = 2, message = "Annual interest paid precision exceeds limit.")
        BigDecimal annualInterestPaid
) {
    public LiabilityRequest {
        name = FinanceSupport.normalizeText(name);
        lender = FinanceSupport.normalizeText(lender);
    }
}
