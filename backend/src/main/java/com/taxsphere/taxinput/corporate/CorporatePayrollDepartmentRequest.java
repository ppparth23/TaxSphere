package com.taxsphere.taxinput.corporate;

import com.taxsphere.finance.FinanceSupport;
import jakarta.validation.constraints.*;

import java.math.BigDecimal;

public record CorporatePayrollDepartmentRequest(
        @NotBlank(message = "Financial year is required.")
        String financialYear,

        @NotBlank(message = "Department name is required.")
        @Size(max = 120, message = "Department name must not exceed 120 characters.")
        String department,

        @NotNull(message = "Headcount is required.")
        @Min(value = 0, message = "Headcount cannot be negative.")
        Integer headcount,

        @NotNull @DecimalMin("0.00") @Digits(integer = 13, fraction = 2) BigDecimal monthlyGrossPayroll,
        @NotNull @DecimalMin("0.00") @Digits(integer = 13, fraction = 2) BigDecimal monthlyTds192,
        @NotNull @DecimalMin("0.00") @Digits(integer = 13, fraction = 2) BigDecimal monthlyEmployerPf
) {
    public CorporatePayrollDepartmentRequest {
        department = FinanceSupport.normalizeText(department);
    }
}
