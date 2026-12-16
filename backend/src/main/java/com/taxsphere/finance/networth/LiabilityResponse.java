package com.taxsphere.finance.networth;

import java.math.BigDecimal;
import java.time.Instant;
import java.util.UUID;

public record LiabilityResponse(
        UUID id,
        String name,
        String lender,
        LiabilityCategory category,
        BigDecimal outstandingBalance,
        BigDecimal originalPrincipal,
        BigDecimal monthlyEmi,
        BigDecimal interestRate,
        int remainingTenureMonths,
        BigDecimal annualInterestPaid,
        Instant createdAt,
        Instant updatedAt
) {
    public static LiabilityResponse from(LiabilityRecord entity) {
        return new LiabilityResponse(
                entity.getId(),
                entity.getName(),
                entity.getLender(),
                entity.getCategory(),
                entity.getOutstandingBalance(),
                entity.getOriginalPrincipal(),
                entity.getMonthlyEmi(),
                entity.getInterestRate(),
                entity.getRemainingTenureMonths(),
                entity.getAnnualInterestPaid(),
                entity.getCreatedAt(),
                entity.getUpdatedAt()
        );
    }
}
