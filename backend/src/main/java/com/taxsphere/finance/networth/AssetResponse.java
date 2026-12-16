package com.taxsphere.finance.networth;

import java.math.BigDecimal;
import java.time.Instant;
import java.time.LocalDate;
import java.util.UUID;

public record AssetResponse(
        UUID id,
        String name,
        AssetCategory category,
        BigDecimal purchaseValue,
        BigDecimal currentValue,
        LocalDate purchaseDate,
        ValuationMethod valuationMethod,
        String locationOrInstitution,
        Instant createdAt,
        Instant updatedAt
) {
    public static AssetResponse from(AssetRecord entity) {
        return new AssetResponse(
                entity.getId(),
                entity.getName(),
                entity.getCategory(),
                entity.getPurchaseValue(),
                entity.getCurrentValue(),
                entity.getPurchaseDate(),
                entity.getValuationMethod(),
                entity.getLocationOrInstitution(),
                entity.getCreatedAt(),
                entity.getUpdatedAt()
        );
    }
}
