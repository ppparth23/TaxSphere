package com.taxsphere.taxinput.gig;

import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.data.jpa.repository.JpaRepository;

import java.util.List;
import java.util.Optional;
import java.util.UUID;

public interface GigExpenseRepository extends JpaRepository<GigExpenseEntity, UUID> {
    Page<GigExpenseEntity> findByUserIdAndFinancialYear(UUID userId, String financialYear, Pageable pageable);
    List<GigExpenseEntity> findByUserIdAndFinancialYearOrderByCreatedAtDesc(UUID userId, String financialYear);
    Optional<GigExpenseEntity> findByIdAndUserId(UUID id, UUID userId);
}
