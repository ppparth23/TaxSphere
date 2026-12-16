package com.taxsphere.finance.transaction;

import java.math.BigDecimal;
import java.time.Instant;
import java.time.LocalDate;
import java.util.UUID;

public record TransactionResponse(
        UUID id,
        LocalDate date,
        String description,
        TransactionCategory category,
        TransactionType type,
        BigDecimal amount,
        PaymentMethod paymentMethod,
        TransactionStatus status,
        String financialYear,
        Instant createdAt,
        Instant updatedAt
) {
    public static TransactionResponse from(TransactionRecord entity) {
        return new TransactionResponse(
                entity.getId(),
                entity.getTxnDate(),
                entity.getDescription(),
                entity.getCategory(),
                entity.getType(),
                entity.getAmount(),
                entity.getPaymentMethod(),
                entity.getStatus(),
                entity.getFinancialYear(),
                entity.getCreatedAt(),
                entity.getUpdatedAt()
        );
    }
}
