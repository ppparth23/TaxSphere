package com.taxsphere.taxinput.corporate;

import java.math.BigDecimal;
import java.time.Instant;
import java.util.UUID;

public record CorporatePayrollDepartmentResponse(
        UUID id,
        UUID organizationId,
        String financialYear,
        String department,
        int headcount,
        BigDecimal monthlyGrossPayroll,
        BigDecimal monthlyTds192,
        BigDecimal monthlyEmployerPf,
        Instant createdAt,
        Instant updatedAt
) {
    public static CorporatePayrollDepartmentResponse from(CorporatePayrollDepartmentEntity e) {
        return new CorporatePayrollDepartmentResponse(
                e.getId(), e.getOrganizationId(), e.getFinancialYear(), e.getDepartment(),
                e.getHeadcount(), e.getMonthlyGrossPayroll(), e.getMonthlyTds192(),
                e.getMonthlyEmployerPf(), e.getCreatedAt(), e.getUpdatedAt()
        );
    }
}
