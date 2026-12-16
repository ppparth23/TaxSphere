package com.taxsphere.audit;

import org.springframework.data.jpa.repository.JpaRepository;

import java.util.List;
import java.util.UUID;

/**
 * Repository for {@link AuditLog} persistence and verification queries.
 */
public interface AuditLogRepository extends JpaRepository<AuditLog, UUID> {

    List<AuditLog> findByActorUserIdOrderByCreatedAtDesc(UUID actorUserId);

    List<AuditLog> findByOrganizationIdOrderByCreatedAtDesc(UUID organizationId);

    List<AuditLog> findByActionAndTargetIdOrderByCreatedAtDesc(String action, String targetId);
}
