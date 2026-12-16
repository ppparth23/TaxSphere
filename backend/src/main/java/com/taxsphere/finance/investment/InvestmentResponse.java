package com.taxsphere.finance.investment;

import java.math.BigDecimal;
import java.time.Instant;
import java.time.LocalDate;
import java.util.UUID;

public record InvestmentResponse(
        UUID id,
        String name,
        InvestmentCategory category,
        BigDecimal investedAmount,
        BigDecimal currentValue,
        BigDecimal realizedGain,
        LocalDate investmentDate,
        LocalDate maturityDate,
        BigDecimal monthlySip,
        InvestmentTaxSection taxSection,
        String notes,
        Instant createdAt,
        Instant updatedAt
) {
    public static InvestmentResponse from(InvestmentRecord entity) {
        return new InvestmentResponse(
                entity.getId(),
                entity.getName(),
                entity.getCategory(),
                entity.getInvestedAmount(),
                entity.getCurrentValue(),
                entity.getRealizedGain(),
                entity.getInvestmentDate(),
                entity.getMaturityDate(),
                entity.getMonthlySip(),
                entity.getTaxSection(),
                entity.getNotes(),
                entity.getCreatedAt(),
                entity.getUpdatedAt()
        );
    }
}
