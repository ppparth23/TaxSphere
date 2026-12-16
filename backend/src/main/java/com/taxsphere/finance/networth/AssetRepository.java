package com.taxsphere.finance.networth;

import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.data.jpa.repository.JpaRepository;

import java.util.Optional;
import java.util.UUID;

public interface AssetRepository extends JpaRepository<AssetRecord, UUID> {

    Page<AssetRecord> findByUserId(UUID userId, Pageable pageable);

    Optional<AssetRecord> findByIdAndUserId(UUID id, UUID userId);
}
