package com.taxsphere.gig;

import jakarta.validation.constraints.DecimalMin;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import java.math.BigDecimal;

public record PayoutWebhookEvent(
        @NotBlank String transactionId,
        @NotBlank String userId,
        @NotBlank String platformName,
        @NotNull @DecimalMin("0.01") BigDecimal grossAmount,
        String financialYear
) {}
