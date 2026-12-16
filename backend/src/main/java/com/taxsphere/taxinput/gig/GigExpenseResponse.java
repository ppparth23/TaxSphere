package com.taxsphere.taxinput.gig;

import java.math.BigDecimal;
import java.time.Instant;
import java.util.UUID;

public record GigExpenseResponse(
        UUID id,
        String financialYear,
        String category,
        String description,
        BigDecimal annualAmount,
        BigDecimal deductiblePercent,
        Instant createdAt,
        Instant updatedAt
) {
    public static GigExpenseResponse from(GigExpenseEntity e) {
        return new GigExpenseResponse(
                e.getId(), e.getFinancialYear(), e.getCategory(), e.getDescription(),
                e.getAnnualAmount(), e.getDeductiblePercent(), e.getCreatedAt(), e.getUpdatedAt()
        );
    }
}
