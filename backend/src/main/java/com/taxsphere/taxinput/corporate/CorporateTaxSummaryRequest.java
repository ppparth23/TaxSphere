package com.taxsphere.taxinput.corporate;

import com.taxsphere.finance.FinanceSupport;
import jakarta.validation.constraints.*;

import java.math.BigDecimal;
import java.time.LocalDate;

public record CorporateTaxSummaryRequest(
        @NotBlank(message = "Financial year is required.")
        String financialYear,

        @NotBlank(message = "Company name is required.")
        @Size(max = 150, message = "Company name must not exceed 150 characters.")
        String companyName,

        @Pattern(
                regexp = "^$|^[LU][0-9]{5}[A-Z]{2}[0-9]{4}[A-Z]{3}[0-9]{6}$",
                message = "CIN must be a valid 21-character Indian CIN."
        )
        String cin,

        @Pattern(
                regexp = "^$|^[0-9]{2}[A-Z]{5}[0-9]{4}[A-Z][1-9A-Z]Z[0-9A-Z]$",
                message = "GSTIN must be a valid 15-character Indian GSTIN."
        )
        String gstin,

        @Pattern(
                regexp = "^$|^[A-Z]{4}[0-9]{5}[A-Z]$",
                message = "TAN must be a valid 10-character Indian TAN."
        )
        String tan,

        @PastOrPresent(message = "Incorporation date cannot be in the future.")
        LocalDate incorporationDate,

        @NotNull(message = "Corporate tax section is required.")
        CorporateTaxSection taxSection,

        @NotNull @DecimalMin("0.00") @Digits(integer = 13, fraction = 2) BigDecimal annualGrossRevenue,
        @NotNull @DecimalMin("0.00") @Digits(integer = 13, fraction = 2) BigDecimal annualOperatingExpenses,
        @NotNull @DecimalMin("0.00") @Digits(integer = 13, fraction = 2) BigDecimal annualDepreciationITAct,
        @NotNull @DecimalMin("0.00") @Digits(integer = 13, fraction = 2) BigDecimal annualInterestExpense,
        @NotNull @DecimalMin("0.00") @Digits(integer = 13, fraction = 2) BigDecimal previousYearRevenue,
        @NotNull @DecimalMin("0.00") @Digits(integer = 13, fraction = 2) BigDecimal advanceTaxPaidCorporate,
        @NotNull @DecimalMin("0.00") @Digits(integer = 13, fraction = 2) BigDecimal tdsReceivable26AS
) {
    public CorporateTaxSummaryRequest {
        companyName = FinanceSupport.normalizeText(companyName);
        cin = CorporateTaxSummaryEntity.normalizeCode(cin);
        gstin = CorporateTaxSummaryEntity.normalizeCode(gstin);
        tan = CorporateTaxSummaryEntity.normalizeCode(tan);
    }
}
