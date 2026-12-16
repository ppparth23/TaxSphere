package com.taxsphere.taxinput.individual;

import com.fasterxml.jackson.annotation.JsonAlias;
import com.fasterxml.jackson.annotation.JsonProperty;
import jakarta.validation.constraints.*;

import java.math.BigDecimal;

public record TaxDeductionsRequest(
        @NotBlank(message = "Financial year is required.")
        String financialYear,

        @NotNull @DecimalMin("0.00") @Digits(integer = 13, fraction = 2) BigDecimal section80C,
        @NotNull @DecimalMin("0.00") @Digits(integer = 13, fraction = 2) BigDecimal section80DSelf,
        @NotNull @DecimalMin("0.00") @Digits(integer = 13, fraction = 2) BigDecimal section80DParents,
        Boolean parentsAreSeniorCitizens,
        @NotNull @DecimalMin("0.00") @Digits(integer = 13, fraction = 2) BigDecimal section80CCD1B,
        @NotNull @DecimalMin("0.00") @Digits(integer = 13, fraction = 2) BigDecimal homeLoanInterest24b,
        @JsonProperty("otherDeductions80TTA_80G")
        @JsonAlias("otherDeductions80TTA80G")
        @NotNull @DecimalMin("0.00") @Digits(integer = 13, fraction = 2) BigDecimal otherDeductions80TTA80G,
        @NotNull @DecimalMin("0.00") @Digits(integer = 13, fraction = 2) BigDecimal advanceTaxPaid,
        @NotNull @DecimalMin("0.00") @Digits(integer = 13, fraction = 2) BigDecimal selfAssessmentTaxPaid
) {
}
