package com.taxsphere.taxinput.gig;

import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.data.jpa.repository.JpaRepository;

import java.util.List;
import java.util.Optional;
import java.util.UUID;

public interface GigIncomeStreamRepository extends JpaRepository<GigIncomeStreamEntity, UUID> {
    Page<GigIncomeStreamEntity> findByUserIdAndFinancialYear(UUID userId, String financialYear, Pageable pageable);
    List<GigIncomeStreamEntity> findByUserIdAndFinancialYearOrderByCreatedAtDesc(UUID userId, String financialYear);
    Optional<GigIncomeStreamEntity> findByIdAndUserId(UUID id, UUID userId);
}
