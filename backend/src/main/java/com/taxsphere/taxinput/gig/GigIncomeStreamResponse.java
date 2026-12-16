package com.taxsphere.taxinput.gig;

import java.math.BigDecimal;
import java.time.Instant;
import java.util.UUID;

public record GigIncomeStreamResponse(
        UUID id,
        String financialYear,
        String clientOrPlatform,
        GigStreamType streamType,
        BigDecimal monthlyAvgPayout,
        BigDecimal ytdReceived,
        BigDecimal tdsDeductedRate,
        GigTdsSection tdsSection,
        boolean gstApplicable,
        Instant createdAt,
        Instant updatedAt
) {
    public static GigIncomeStreamResponse from(GigIncomeStreamEntity e) {
        return new GigIncomeStreamResponse(
                e.getId(), e.getFinancialYear(), e.getClientOrPlatform(), e.getStreamType(),
                e.getMonthlyAvgPayout(), e.getYtdReceived(), e.getTdsDeductedRate(),
                e.getTdsSection(), e.isGstApplicable(), e.getCreatedAt(), e.getUpdatedAt()
        );
    }
}
