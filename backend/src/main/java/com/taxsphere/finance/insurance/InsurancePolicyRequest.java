package com.taxsphere.finance.insurance;

import com.taxsphere.finance.FinanceSupport;
import jakarta.validation.constraints.*;

import java.math.BigDecimal;
import java.time.LocalDate;

public record InsurancePolicyRequest(
        @NotBlank(message = "Provider is required.")
        @Size(max = 120, message = "Provider must not exceed 120 characters.")
        String provider,

        @NotBlank(message = "Policy name is required.")
        @Size(max = 150, message = "Policy name must not exceed 150 characters.")
        String policyName,

        @NotBlank(message = "Policy number is required.")
        @Size(max = 64, message = "Policy number must not exceed 64 characters.")
        String policyNumber,

        @NotNull(message = "Insurance category is required.")
        InsuranceCategory category,

        @NotNull(message = "Coverage amount is required.")
        @DecimalMin(value = "0.00", message = "Coverage amount cannot be negative.")
        @Digits(integer = 13, fraction = 2, message = "Coverage amount precision exceeds limit.")
        BigDecimal coverageAmount,

        @NotNull(message = "Annual premium is required.")
        @DecimalMin(value = "0.00", message = "Annual premium cannot be negative.")
        @Digits(integer = 13, fraction = 2, message = "Annual premium precision exceeds limit.")
        BigDecimal annualPremium,

        @NotNull(message = "Payment frequency is required.")
        PremiumFrequency paymentFrequency,

        @NotNull(message = "Start date is required.")
        LocalDate startDate,

        @NotNull(message = "Renewal date is required.")
        LocalDate renewalDate,

        @NotNull(message = "Expiry date is required.")
        LocalDate expiryDate,

        @NotBlank(message = "Nominee name is required.")
        @Size(max = 120, message = "Nominee name must not exceed 120 characters.")
        String nomineeName,

        @NotBlank(message = "Nominee relation is required.")
        @Size(max = 64, message = "Nominee relation must not exceed 64 characters.")
        String nomineeRelation,

        InsuranceTaxSection taxSection
) {
    public InsurancePolicyRequest {
        provider = FinanceSupport.normalizeText(provider);
        policyName = FinanceSupport.normalizeText(policyName);
        policyNumber = FinanceSupport.normalizeText(policyNumber);
        nomineeName = FinanceSupport.normalizeText(nomineeName);
        nomineeRelation = FinanceSupport.normalizeText(nomineeRelation);
        taxSection = taxSection != null ? taxSection : InsuranceTaxSection.NONE;
    }
}
