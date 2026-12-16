package com.taxsphere.finance.transaction;

import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.JpaSpecificationExecutor;

import java.util.Optional;
import java.util.UUID;

public interface TransactionRepository
        extends JpaRepository<TransactionRecord, UUID>, JpaSpecificationExecutor<TransactionRecord> {

    Optional<TransactionRecord> findByIdAndUserId(UUID id, UUID userId);
}
