package com.taxsphere.finance.investment;

import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.data.jpa.repository.JpaRepository;

import java.util.Optional;
import java.util.UUID;

public interface InvestmentRepository extends JpaRepository<InvestmentRecord, UUID> {

    Page<InvestmentRecord> findByUserId(UUID userId, Pageable pageable);

    Page<InvestmentRecord> findByUserIdAndCategory(UUID userId, InvestmentCategory category, Pageable pageable);

    Optional<InvestmentRecord> findByIdAndUserId(UUID id, UUID userId);
}
