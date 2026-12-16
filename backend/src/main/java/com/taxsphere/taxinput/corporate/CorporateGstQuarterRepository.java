package com.taxsphere.taxinput.corporate;

import org.springframework.data.jpa.repository.JpaRepository;

import java.util.List;
import java.util.Optional;
import java.util.UUID;

public interface CorporateGstQuarterRepository extends JpaRepository<CorporateGstQuarterEntity, UUID> {
    List<CorporateGstQuarterEntity> findByOrganizationIdAndFinancialYearOrderByQuarterAsc(
            UUID organizationId, String financialYear);

    Optional<CorporateGstQuarterEntity> findByOrganizationIdAndFinancialYearAndQuarter(
            UUID organizationId, String financialYear, GstQuarterCode quarter);
}
