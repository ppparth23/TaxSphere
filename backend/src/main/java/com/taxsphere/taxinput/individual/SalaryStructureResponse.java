package com.taxsphere.taxinput.individual;

import java.math.BigDecimal;
import java.time.Instant;
import java.util.UUID;

public record SalaryStructureResponse(
        UUID id,
        String financialYear,
        BigDecimal basicMonthly,
        BigDecimal hraMonthly,
        BigDecimal specialAllowanceMonthly,
        BigDecimal ltaMonthly,
        BigDecimal annualBonus,
        BigDecimal otherAnnualIncome,
        BigDecimal employeePfMonthly,
        BigDecimal employerPfMonthly,
        BigDecimal professionalTaxMonthly,
        BigDecimal monthlyTds,
        BigDecimal monthlyRentPaid,
        BigDecimal ltaClaimedAnnual,
        BigDecimal previousYearCtc,
        BigDecimal previousMonthNetSalary,
        Instant createdAt,
        Instant updatedAt
) {
    public static SalaryStructureResponse from(SalaryStructureEntity e) {
        return new SalaryStructureResponse(
                e.getId(), e.getFinancialYear(), e.getBasicMonthly(), e.getHraMonthly(),
                e.getSpecialAllowanceMonthly(), e.getLtaMonthly(), e.getAnnualBonus(),
                e.getOtherAnnualIncome(), e.getEmployeePfMonthly(), e.getEmployerPfMonthly(),
                e.getProfessionalTaxMonthly(), e.getMonthlyTds(), e.getMonthlyRentPaid(),
                e.getLtaClaimedAnnual(), e.getPreviousYearCtc(), e.getPreviousMonthNetSalary(),
                e.getCreatedAt(), e.getUpdatedAt()
        );
    }
}
