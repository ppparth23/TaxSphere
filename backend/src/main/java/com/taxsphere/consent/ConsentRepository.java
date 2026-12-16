package com.taxsphere.consent;

import org.springframework.data.jpa.repository.JpaRepository;

import java.util.List;
import java.util.Optional;
import java.util.UUID;

/**
 * Repository for {@link ConsentRecord} persistence and active-consent lookup.
 */
public interface ConsentRepository extends JpaRepository<ConsentRecord, UUID> {

    Optional<ConsentRecord> findByScopeAndSubjectUserIdAndPurpose(
            ConsentScope scope,
            UUID subjectUserId,
            ConsentPurpose purpose
    );

    Optional<ConsentRecord> findByScopeAndSubjectOrganizationIdAndPurpose(
            ConsentScope scope,
            UUID subjectOrganizationId,
            ConsentPurpose purpose
    );

    List<ConsentRecord> findByScopeAndSubjectUserIdOrderByUpdatedAtDesc(
            ConsentScope scope,
            UUID subjectUserId
    );

    List<ConsentRecord> findByScopeAndSubjectOrganizationIdOrderByUpdatedAtDesc(
            ConsentScope scope,
            UUID subjectOrganizationId
    );
}
