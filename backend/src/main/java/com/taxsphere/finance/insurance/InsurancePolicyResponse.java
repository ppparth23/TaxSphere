package com.taxsphere.finance.insurance;

import java.math.BigDecimal;
import java.time.Instant;
import java.time.LocalDate;
import java.util.UUID;

public record InsurancePolicyResponse(
        UUID id,
        String provider,
        String policyName,
        String policyNumber,
        InsuranceCategory category,
        BigDecimal coverageAmount,
        BigDecimal annualPremium,
        PremiumFrequency paymentFrequency,
        LocalDate startDate,
        LocalDate renewalDate,
        LocalDate expiryDate,
        String nomineeName,
        String nomineeRelation,
        InsuranceTaxSection taxSection,
        Instant createdAt,
        Instant updatedAt
) {
    public static InsurancePolicyResponse from(InsurancePolicy entity) {
        return new InsurancePolicyResponse(
                entity.getId(),
                entity.getProvider(),
                entity.getPolicyName(),
                entity.getPolicyNumber(),
                entity.getCategory(),
                entity.getCoverageAmount(),
                entity.getAnnualPremium(),
                entity.getPaymentFrequency(),
                entity.getStartDate(),
                entity.getRenewalDate(),
                entity.getExpiryDate(),
                entity.getNomineeName(),
                entity.getNomineeRelation(),
                entity.getTaxSection(),
                entity.getCreatedAt(),
                entity.getUpdatedAt()
        );
    }
}
