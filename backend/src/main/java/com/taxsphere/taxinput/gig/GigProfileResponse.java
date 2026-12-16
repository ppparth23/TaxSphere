package com.taxsphere.taxinput.gig;

import java.math.BigDecimal;
import java.time.Instant;
import java.util.UUID;

public record GigProfileResponse(
        UUID id,
        String financialYear,
        String professionTitle,
        PresumptiveScheme presumptiveScheme,
        boolean gstRegistered,
        BigDecimal gstThreshold,
        QuarterlyAdvancePaid quarterlyAdvancePaid,
        Instant createdAt,
        Instant updatedAt
) {
    public static GigProfileResponse from(GigTaxProfileEntity e) {
        return new GigProfileResponse(
                e.getId(),
                e.getFinancialYear(),
                e.getProfessionTitle(),
                e.getPresumptiveScheme(),
                e.isGstRegistered(),
                e.getGstThreshold(),
                new QuarterlyAdvancePaid(
                        e.getAdvancePaidQ1Jun(),
                        e.getAdvancePaidQ2Sep(),
                        e.getAdvancePaidQ3Dec(),
                        e.getAdvancePaidQ4Mar()
                ),
                e.getCreatedAt(),
                e.getUpdatedAt()
        );
    }
}
