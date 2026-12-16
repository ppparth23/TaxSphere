package com.taxsphere.taxinput.gig;

import com.taxsphere.finance.FinanceSupport;
import jakarta.validation.Valid;
import jakarta.validation.constraints.*;

import java.math.BigDecimal;

public record GigProfileRequest(
        @NotBlank(message = "Financial year is required.")
        String financialYear,

        @NotBlank(message = "Profession title is required.")
        @Size(max = 150, message = "Profession title must not exceed 150 characters.")
        String professionTitle,

        @NotNull(message = "Presumptive scheme is required.")
        PresumptiveScheme presumptiveScheme,

        Boolean gstRegistered,

        @NotNull(message = "GST threshold is required.")
        @DecimalMin("0.00")
        @Digits(integer = 13, fraction = 2)
        BigDecimal gstThreshold,

        @NotNull(message = "Quarterly advance tax paid breakdown is required.")
        @Valid
        QuarterlyAdvancePaid quarterlyAdvancePaid
) {
    public GigProfileRequest {
        professionTitle = FinanceSupport.normalizeText(professionTitle);
    }
}
