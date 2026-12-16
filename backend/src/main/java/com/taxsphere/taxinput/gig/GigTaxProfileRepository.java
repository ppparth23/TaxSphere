package com.taxsphere.taxinput.gig;

import org.springframework.data.jpa.repository.JpaRepository;

import java.util.Optional;
import java.util.UUID;

public interface GigTaxProfileRepository extends JpaRepository<GigTaxProfileEntity, UUID> {
    Optional<GigTaxProfileEntity> findByUserIdAndFinancialYear(UUID userId, String financialYear);
}
