package com.taxsphere.taxinput.gig;

import com.taxsphere.finance.FinanceSupport;
import jakarta.validation.constraints.*;

import java.math.BigDecimal;

public record GigExpenseRequest(
        @NotBlank(message = "Financial year is required.")
        String financialYear,

        @NotBlank(message = "Expense category is required.")
        @Size(max = 100, message = "Expense category must not exceed 100 characters.")
        String category,

        @NotBlank(message = "Expense description is required.")
        @Size(max = 255, message = "Description must not exceed 255 characters.")
        String description,

        @NotNull @DecimalMin("0.00") @Digits(integer = 13, fraction = 2) BigDecimal annualAmount,
        @NotNull @DecimalMin("0.00") @DecimalMax("100.00") @Digits(integer = 3, fraction = 2) BigDecimal deductiblePercent
) {
    public GigExpenseRequest {
        category = FinanceSupport.normalizeText(category);
        description = FinanceSupport.normalizeText(description);
    }
}
