package com.taxsphere.taxinput.individual;

import jakarta.validation.constraints.*;

import java.math.BigDecimal;

public record SalaryStructureRequest(
        @NotBlank(message = "Financial year is required.")
        String financialYear,

        @NotNull @DecimalMin("0.00") @Digits(integer = 13, fraction = 2) BigDecimal basicMonthly,
        @NotNull @DecimalMin("0.00") @Digits(integer = 13, fraction = 2) BigDecimal hraMonthly,
        @NotNull @DecimalMin("0.00") @Digits(integer = 13, fraction = 2) BigDecimal specialAllowanceMonthly,
        @NotNull @DecimalMin("0.00") @Digits(integer = 13, fraction = 2) BigDecimal ltaMonthly,
        @NotNull @DecimalMin("0.00") @Digits(integer = 13, fraction = 2) BigDecimal annualBonus,
        @NotNull @DecimalMin("0.00") @Digits(integer = 13, fraction = 2) BigDecimal otherAnnualIncome,
        @NotNull @DecimalMin("0.00") @Digits(integer = 13, fraction = 2) BigDecimal employeePfMonthly,
        @NotNull @DecimalMin("0.00") @Digits(integer = 13, fraction = 2) BigDecimal employerPfMonthly,
        @NotNull @DecimalMin("0.00") @Digits(integer = 13, fraction = 2) BigDecimal professionalTaxMonthly,
        @NotNull @DecimalMin("0.00") @Digits(integer = 13, fraction = 2) BigDecimal monthlyTds,
        @NotNull @DecimalMin("0.00") @Digits(integer = 13, fraction = 2) BigDecimal monthlyRentPaid,
        @NotNull @DecimalMin("0.00") @Digits(integer = 13, fraction = 2) BigDecimal ltaClaimedAnnual,
        @NotNull @DecimalMin("0.00") @Digits(integer = 13, fraction = 2) BigDecimal previousYearCtc,
        @NotNull @DecimalMin("0.00") @Digits(integer = 13, fraction = 2) BigDecimal previousMonthNetSalary
) {
}
