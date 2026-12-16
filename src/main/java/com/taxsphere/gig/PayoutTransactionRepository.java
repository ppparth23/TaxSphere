package com.taxsphere.gig;

import org.springframework.data.jpa.repository.JpaRepository;
import java.util.List;

public interface PayoutTransactionRepository extends JpaRepository<PayoutTransaction, String> {
    List<PayoutTransaction> findByUserIdOrderByReceivedAtDesc(String userId);
    List<PayoutTransaction> findByUserIdAndFinancialYearOrderByReceivedAtDesc(String userId, String financialYear);
}
