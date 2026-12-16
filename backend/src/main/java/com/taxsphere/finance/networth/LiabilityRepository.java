package com.taxsphere.finance.networth;

import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.data.jpa.repository.JpaRepository;

import java.util.Optional;
import java.util.UUID;

public interface LiabilityRepository extends JpaRepository<LiabilityRecord, UUID> {

    Page<LiabilityRecord> findByUserId(UUID userId, Pageable pageable);

    Optional<LiabilityRecord> findByIdAndUserId(UUID id, UUID userId);
}
