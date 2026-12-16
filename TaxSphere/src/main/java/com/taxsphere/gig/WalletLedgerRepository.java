package com.taxsphere.gig;

import org.springframework.data.jpa.repository.JpaRepository;
import java.util.List;

public interface WalletLedgerRepository extends JpaRepository<WalletLedgerEntry, Long> {
    List<WalletLedgerEntry> findByUserIdOrderByRecordedAtDesc(String userId);
}
