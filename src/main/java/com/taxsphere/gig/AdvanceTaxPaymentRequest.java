package com.taxsphere.gig;

import jakarta.validation.constraints.DecimalMin;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import java.math.BigDecimal;

public record AdvanceTaxPaymentRequest(
        @NotBlank String quarter,
        @NotNull @DecimalMin("1.00") BigDecimal amount
) {}
