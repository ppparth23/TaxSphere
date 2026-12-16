package com.taxsphere.finance.investment;

import com.taxsphere.finance.FinanceSupport;
import jakarta.validation.constraints.*;

import java.math.BigDecimal;
import java.time.LocalDate;

public record InvestmentRequest(
        @NotBlank(message = "Investment name is required.")
        @Size(max = 150, message = "Investment name must not exceed 150 characters.")
        String name,

        @NotNull(message = "Investment category is required.")
        InvestmentCategory category,

        @NotNull(message = "Invested amount is required.")
        @DecimalMin(value = "0.00", message = "Invested amount cannot be negative.")
        @Digits(integer = 13, fraction = 2, message = "Invested amount precision exceeds limit.")
        BigDecimal investedAmount,

        @NotNull(message = "Current value is required.")
        @DecimalMin(value = "0.00", message = "Current value cannot be negative.")
        @Digits(integer = 13, fraction = 2, message = "Current value precision exceeds limit.")
        BigDecimal currentValue,

        @Digits(integer = 13, fraction = 2, message = "Realized gain precision exceeds limit.")
        BigDecimal realizedGain,

        @NotNull(message = "Investment date is required.")
        LocalDate investmentDate,

        LocalDate maturityDate,

        @DecimalMin(value = "0.00", message = "Monthly SIP cannot be negative.")
        @Digits(integer = 13, fraction = 2, message = "Monthly SIP precision exceeds limit.")
        BigDecimal monthlySip,

        InvestmentTaxSection taxSection,

        @Size(max = 500, message = "Notes must not exceed 500 characters.")
        String notes
) {
    public InvestmentRequest {
        name = FinanceSupport.normalizeText(name);
        realizedGain = realizedGain != null ? realizedGain : BigDecimal.ZERO;
        taxSection = taxSection != null ? taxSection : InvestmentTaxSection.NONE;
        notes = FinanceSupport.normalizeText(notes);
    }
}
