package com.taxsphere.taxinput.corporate;

import java.math.BigDecimal;
import java.time.Instant;
import java.util.UUID;

public record CorporateGstQuarterResponse(
        UUID id,
        UUID organizationId,
        String financialYear,
        GstQuarterCode quarter,
        String quarterLabel,
        BigDecimal outputGst,
        BigDecimal inputTaxCredit,
        GstFiledStatus filedStatus,
        Instant createdAt,
        Instant updatedAt
) {
    public static CorporateGstQuarterResponse from(CorporateGstQuarterEntity e) {
        return new CorporateGstQuarterResponse(
                e.getId(), e.getOrganizationId(), e.getFinancialYear(), e.getQuarter(),
                e.getQuarter().getDisplayLabel(), e.getOutputGst(), e.getInputTaxCredit(),
                e.getFiledStatus(), e.getCreatedAt(), e.getUpdatedAt()
        );
    }
}
