package com.taxsphere.organization;

import org.springframework.data.jpa.repository.JpaRepository;

import java.util.List;
import java.util.Optional;
import java.util.UUID;

/**
 * Repository for {@link OrganizationMembership} queries and last-owner checks.
 */
public interface OrganizationMembershipRepository extends JpaRepository<OrganizationMembership, UUID> {

    List<OrganizationMembership> findByUserIdAndStatusOrderByCreatedAtDesc(UUID userId, MembershipStatus status);

    Optional<OrganizationMembership> findByOrganizationIdAndUserId(UUID organizationId, UUID userId);

    Optional<OrganizationMembership> findByOrganizationIdAndUserIdAndStatus(
            UUID organizationId,
            UUID userId,
            MembershipStatus status
    );

    List<OrganizationMembership> findByOrganizationIdAndStatusOrderByCreatedAtAsc(
            UUID organizationId,
            MembershipStatus status
    );

    long countByOrganizationIdAndRoleAndStatus(
            UUID organizationId,
            OrganizationRole role,
            MembershipStatus status
    );
}
