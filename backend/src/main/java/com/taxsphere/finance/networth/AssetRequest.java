package com.taxsphere.finance.networth;

import com.taxsphere.finance.FinanceSupport;
import jakarta.validation.constraints.*;

import java.math.BigDecimal;
import java.time.LocalDate;

public record AssetRequest(
        @NotBlank(message = "Asset name is required.")
        @Size(max = 150, message = "Asset name must not exceed 150 characters.")
        String name,

        @NotNull(message = "Asset category is required.")
        AssetCategory category,

        @NotNull(message = "Purchase value is required.")
        @DecimalMin(value = "0.00", message = "Purchase value cannot be negative.")
        @Digits(integer = 13, fraction = 2, message = "Purchase value precision exceeds limit.")
        BigDecimal purchaseValue,

        @NotNull(message = "Current value is required.")
        @DecimalMin(value = "0.00", message = "Current value cannot be negative.")
        @Digits(integer = 13, fraction = 2, message = "Current value precision exceeds limit.")
        BigDecimal currentValue,

        @NotNull(message = "Purchase date is required.")
        LocalDate purchaseDate,

        @NotNull(message = "Valuation method is required.")
        ValuationMethod valuationMethod,

        @Size(max = 150, message = "Location or institution must not exceed 150 characters.")
        String locationOrInstitution
) {
    public AssetRequest {
        name = FinanceSupport.normalizeText(name);
        locationOrInstitution = FinanceSupport.normalizeText(locationOrInstitution);
    }
}
