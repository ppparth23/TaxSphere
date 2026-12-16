package com.taxsphere.ai;

import com.taxsphere.finance.FinanceSupport;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Size;

public record AiExplanationRequest(
        @Size(max = 16, message = "Financial year must not exceed 16 characters.")
        String financialYear,

        @NotBlank(message = "Question is required.")
        @Size(max = 1000, message = "Question must not exceed 1000 characters.")
        String question,

        Boolean includeFinancialContext
) {
    public AiExplanationRequest {
        financialYear = FinanceSupport.normalizeText(financialYear);
        question = FinanceSupport.normalizeText(question);
    }

    public boolean shouldIncludeFinancialContext() {
        return includeFinancialContext == null || includeFinancialContext;
    }
}
