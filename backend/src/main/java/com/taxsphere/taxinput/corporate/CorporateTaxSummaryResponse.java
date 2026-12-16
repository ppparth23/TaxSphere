package com.taxsphere.taxinput.corporate;

import java.math.BigDecimal;
import java.time.Instant;
import java.time.LocalDate;
import java.util.UUID;

public record CorporateTaxSummaryResponse(
        UUID id,
        UUID organizationId,
        String financialYear,
        String companyName,
        String cin,
        String gstin,
        String tan,
        LocalDate incorporationDate,
        CorporateTaxSection taxSection,
        BigDecimal annualGrossRevenue,
        BigDecimal annualOperatingExpenses,
        BigDecimal annualDepreciationITAct,
        BigDecimal annualInterestExpense,
        BigDecimal previousYearRevenue,
        BigDecimal advanceTaxPaidCorporate,
        BigDecimal tdsReceivable26AS,
        Instant createdAt,
        Instant updatedAt
) {
    public static CorporateTaxSummaryResponse from(CorporateTaxSummaryEntity e) {
        return new CorporateTaxSummaryResponse(
                e.getId(), e.getOrganizationId(), e.getFinancialYear(), e.getCompanyName(),
                e.getCin(), e.getGstin(), e.getTan(), e.getIncorporationDate(), e.getTaxSection(),
                e.getAnnualGrossRevenue(), e.getAnnualOperatingExpenses(), e.getAnnualDepreciationITAct(),
                e.getAnnualInterestExpense(), e.getPreviousYearRevenue(), e.getAdvanceTaxPaidCorporate(),
                e.getTdsReceivable26AS(), e.getCreatedAt(), e.getUpdatedAt()
        );
    }
}
