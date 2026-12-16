package com.taxsphere.consent;

import java.time.Instant;
import java.util.UUID;

public record ConsentResponse(
        UUID id,
        ConsentScope scope,
        UUID subjectUserId,
        UUID subjectOrganizationId,
        ConsentPurpose purpose,
        ConsentStatus status,
        String policyVersion,
        UUID grantedBy,
        Instant grantedAt,
        UUID revokedBy,
        Instant revokedAt,
        Instant createdAt,
        Instant updatedAt
) {
    public static ConsentResponse from(ConsentRecord record) {
        return new ConsentResponse(
                record.getId(),
                record.getScope(),
                record.getSubjectUserId(),
                record.getSubjectOrganizationId(),
                record.getPurpose(),
                record.getStatus(),
                record.getPolicyVersion(),
                record.getGrantedBy(),
                record.getGrantedAt(),
                record.getRevokedBy(),
                record.getRevokedAt(),
                record.getCreatedAt(),
                record.getUpdatedAt()
        );
    }
}
