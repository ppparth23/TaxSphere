package com.taxsphere.taxinput.gig;

import jakarta.validation.constraints.DecimalMin;
import jakarta.validation.constraints.Digits;
import jakarta.validation.constraints.NotNull;

import java.math.BigDecimal;

public record QuarterlyAdvancePaid(
        @NotNull @DecimalMin("0.00") @Digits(integer = 13, fraction = 2) BigDecimal q1Jun,
        @NotNull @DecimalMin("0.00") @Digits(integer = 13, fraction = 2) BigDecimal q2Sep,
        @NotNull @DecimalMin("0.00") @Digits(integer = 13, fraction = 2) BigDecimal q3Dec,
        @NotNull @DecimalMin("0.00") @Digits(integer = 13, fraction = 2) BigDecimal q4Mar
) {
}
