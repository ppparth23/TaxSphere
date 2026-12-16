package com.taxsphere.platform;

import org.springframework.data.jpa.repository.JpaRepository;
import java.util.List;

public interface PlatformAlertRepository extends JpaRepository<PlatformAlert, Long> {
    List<PlatformAlert> findByTenantIdOrderByCreatedAtDesc(String tenantId);
    List<PlatformAlert> findByModuleAndTenantIdOrderByCreatedAtDesc(String module, String tenantId);
    List<PlatformAlert> findByResolvedFalseOrderByCreatedAtDesc();
    long countByResolvedFalse();
    boolean existsByModuleAndTenantIdAndAlertTypeAndReferenceIdAndResolvedFalse(
            String module, String tenantId, String alertType, String referenceId);
}
