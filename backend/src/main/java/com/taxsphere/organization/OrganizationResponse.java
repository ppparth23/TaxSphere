package com.taxsphere.organization;

import java.time.Instant;
import java.util.UUID;

/**
 * Organization view scoped to the authenticated caller's membership role.
 */
public record OrganizationResponse(
        UUID id,
        String name,
        String gstin,
        String pan,
        String tan,
        OrganizationStatus status,
        OrganizationRole myRole,
        Instant createdAt
) {
    public static OrganizationResponse from(Organization org, OrganizationRole myRole) {
        return new OrganizationResponse(
                org.getId(),
                org.getName(),
                org.getGstin(),
                org.getPan(),
                org.getTan(),
                org.getStatus(),
                myRole,
                org.getCreatedAt()
        );
    }
}
