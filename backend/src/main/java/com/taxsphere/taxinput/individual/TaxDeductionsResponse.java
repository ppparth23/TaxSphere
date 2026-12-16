package com.taxsphere.taxinput.individual;

import com.fasterxml.jackson.annotation.JsonProperty;

import java.math.BigDecimal;
import java.time.Instant;
import java.util.UUID;

public record TaxDeductionsResponse(
        UUID id,
        String financialYear,
        BigDecimal section80C,
        BigDecimal section80DSelf,
        BigDecimal section80DParents,
        boolean parentsAreSeniorCitizens,
        BigDecimal section80CCD1B,
        BigDecimal homeLoanInterest24b,
        @JsonProperty("otherDeductions80TTA_80G") BigDecimal otherDeductions80TTA80G,
        BigDecimal advanceTaxPaid,
        BigDecimal selfAssessmentTaxPaid,
        Instant createdAt,
        Instant updatedAt
) {
    public static TaxDeductionsResponse from(TaxDeductionsEntity e) {
        return new TaxDeductionsResponse(
                e.getId(), e.getFinancialYear(), e.getSection80C(), e.getSection80DSelf(),
                e.getSection80DParents(), e.isParentsAreSeniorCitizens(), e.getSection80CCD1B(),
                e.getHomeLoanInterest24b(), e.getOtherDeductions80TTA80G(), e.getAdvanceTaxPaid(),
                e.getSelfAssessmentTaxPaid(), e.getCreatedAt(), e.getUpdatedAt()
        );
    }
}
