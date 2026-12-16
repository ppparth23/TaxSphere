package com.taxsphere.rulesengine;

import com.taxsphere.finance.FinanceSupport;
import jakarta.validation.constraints.NotBlank;

public record CalculationRequest(
        @NotBlank(message = "Financial year is required.")
        String financialYear
) {
    public CalculationRequest {
        financialYear = FinanceSupport.normalizeText(financialYear);
    }
}
