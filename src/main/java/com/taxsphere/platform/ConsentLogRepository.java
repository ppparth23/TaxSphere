package com.taxsphere.platform;

import org.springframework.data.jpa.repository.JpaRepository;
import java.util.List;
import java.util.Optional;

public interface ConsentLogRepository extends JpaRepository<ConsentLog, Long> {
    List<ConsentLog> findByUserIdOrderByRecordedAtDesc(String userId);
    Optional<ConsentLog> findFirstByUserIdAndDataSourceOrderByRecordedAtDesc(String userId, String dataSource);
}
