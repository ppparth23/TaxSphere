package com.taxsphere.finance.insurance;

import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.data.jpa.repository.JpaRepository;

import java.util.Optional;
import java.util.UUID;

public interface InsurancePolicyRepository extends JpaRepository<InsurancePolicy, UUID> {

    Page<InsurancePolicy> findByUserId(UUID userId, Pageable pageable);

    Page<InsurancePolicy> findByUserIdAndCategory(UUID userId, InsuranceCategory category, Pageable pageable);

    Optional<InsurancePolicy> findByIdAndUserId(UUID id, UUID userId);
}
