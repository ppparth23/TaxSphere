package com.taxsphere.taxinput.individual;

import org.springframework.data.jpa.repository.JpaRepository;

import java.util.Optional;
import java.util.UUID;

public interface TaxDeductionsRepository extends JpaRepository<TaxDeductionsEntity, UUID> {
    Optional<TaxDeductionsEntity> findByUserIdAndFinancialYear(UUID userId, String financialYear);
}
