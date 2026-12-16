package com.taxsphere.taxinput.corporate;

import jakarta.validation.constraints.*;

import java.math.BigDecimal;

public record CorporateGstQuarterRequest(
        @NotBlank(message = "Financial year is required.")
        String financialYear,

        @NotNull(message = "Quarter is required.")
        GstQuarterCode quarter,

        @NotNull @DecimalMin("0.00") @Digits(integer = 13, fraction = 2) BigDecimal outputGst,
        @NotNull @DecimalMin("0.00") @Digits(integer = 13, fraction = 2) BigDecimal inputTaxCredit,

        @NotNull(message = "Filed status is required.")
        GstFiledStatus filedStatus
) {
}
