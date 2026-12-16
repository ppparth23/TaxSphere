package com.taxsphere.finance.transaction;

import com.taxsphere.finance.FinanceSupport;
import jakarta.validation.constraints.*;

import java.math.BigDecimal;
import java.time.LocalDate;

public record TransactionRequest(
        @NotNull(message = "Transaction date is required.")
        LocalDate date,

        @NotBlank(message = "Description is required.")
        @Size(max = 255, message = "Description must not exceed 255 characters.")
        String description,

        @NotNull(message = "Transaction category is required.")
        TransactionCategory category,

        @NotNull(message = "Transaction type is required.")
        TransactionType type,

        @NotNull(message = "Amount is required.")
        @DecimalMin(value = "0.01", message = "Transaction amount must be positive.")
        @Digits(integer = 13, fraction = 2, message = "Amount precision exceeds limit.")
        BigDecimal amount,

        @NotNull(message = "Payment method is required.")
        PaymentMethod paymentMethod,

        @NotNull(message = "Transaction status is required.")
        TransactionStatus status,

        @NotBlank(message = "Financial year is required.")
        @Pattern(regexp = "^FY [0-9]{4}-[0-9]{2}$", message = "Financial year must match 'FY YYYY-YY'.")
        String financialYear
) {
    public TransactionRequest {
        description = FinanceSupport.normalizeText(description);
        financialYear = FinanceSupport.normalizeText(financialYear);
    }
}
