package com.taxsphere.taxinput.gig;

import com.taxsphere.finance.FinanceSupport;
import jakarta.validation.constraints.*;

import java.math.BigDecimal;

public record GigIncomeStreamRequest(
        @NotBlank(message = "Financial year is required.")
        String financialYear,

        @NotBlank(message = "Client or platform is required.")
        @Size(max = 150, message = "Client or platform must not exceed 150 characters.")
        String clientOrPlatform,

        @NotNull(message = "Stream type is required.")
        GigStreamType streamType,

        @NotNull @DecimalMin("0.00") @Digits(integer = 13, fraction = 2) BigDecimal monthlyAvgPayout,
        @NotNull @DecimalMin("0.00") @Digits(integer = 13, fraction = 2) BigDecimal ytdReceived,
        @NotNull @DecimalMin("0.000") @DecimalMax("100.000") @Digits(integer = 3, fraction = 3) BigDecimal tdsDeductedRate,

        @NotNull(message = "TDS section is required.")
        GigTdsSection tdsSection,

        Boolean gstApplicable
) {
    public GigIncomeStreamRequest {
        clientOrPlatform = FinanceSupport.normalizeText(clientOrPlatform);
    }
}
