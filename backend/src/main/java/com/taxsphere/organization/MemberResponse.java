package com.taxsphere.organization;

import com.taxsphere.user.UserAccount;

import java.time.Instant;
import java.util.UUID;

/**
 * Organization membership view containing only organization-scoped member attributes.
 */
public record MemberResponse(
        UUID membershipId,
        UUID organizationId,
        UUID userId,
        String email,
        String displayName,
        OrganizationRole role,
        MembershipStatus status,
        Instant createdAt
) {
    public static MemberResponse from(OrganizationMembership membership, UserAccount user) {
        return new MemberResponse(
                membership.getId(),
                membership.getOrganizationId(),
                user.getId(),
                user.getEmail(),
                user.getDisplayName(),
                membership.getRole(),
                membership.getStatus(),
                membership.getCreatedAt()
        );
    }
}
