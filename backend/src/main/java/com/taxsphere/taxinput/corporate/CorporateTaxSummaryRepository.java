package com.taxsphere.taxinput.corporate;

import org.springframework.data.jpa.repository.JpaRepository;

import java.util.Optional;
import java.util.UUID;

public interface CorporateTaxSummaryRepository extends JpaRepository<CorporateTaxSummaryEntity, UUID> {
    Optional<CorporateTaxSummaryEntity> findByOrganizationIdAndFinancialYear(UUID organizationId, String financialYear);
}
