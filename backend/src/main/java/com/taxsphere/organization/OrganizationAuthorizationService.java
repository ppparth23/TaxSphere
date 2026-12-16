package com.taxsphere.organization;

import com.taxsphere.security.AuthenticatedUser;
import com.taxsphere.user.AccountStatus;
import com.taxsphere.user.UserAccount;
import com.taxsphere.user.UserAccountRepository;
import org.springframework.security.access.AccessDeniedException;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.util.UUID;

/**
 * Server-side organization authorization service.
 * Always verifies active user status, active organization status, active membership,
 * and persisted organization role from PostgreSQL—never trusting client-supplied roles.
 */
@Service
public class OrganizationAuthorizationService {

    private final UserAccountRepository userRepository;
    private final OrganizationRepository organizationRepository;
    private final OrganizationMembershipRepository membershipRepository;

    public OrganizationAuthorizationService(
            UserAccountRepository userRepository,
            OrganizationRepository organizationRepository,
            OrganizationMembershipRepository membershipRepository) {
        this.userRepository = userRepository;
        this.organizationRepository = organizationRepository;
        this.membershipRepository = membershipRepository;
    }

    @Transactional(readOnly = true)
    public OrganizationMembership requireActiveMember(AuthenticatedUser principal, UUID organizationId) {
        return requireRole(principal, organizationId, OrganizationRole.MEMBER);
    }

    @Transactional(readOnly = true)
    public OrganizationMembership requireRole(
            AuthenticatedUser principal,
            UUID organizationId,
            OrganizationRole minimumRole) {
        if (principal == null || principal.userId() == null || organizationId == null) {
            throw new AccessDeniedException("Authentication and organization scope are required.");
        }

        UserAccount caller = userRepository.findById(principal.userId())
                .orElseThrow(() -> new AccessDeniedException("Authenticated user account was not found."));
        if (caller.getStatus() != AccountStatus.ACTIVE) {
            throw new AccessDeniedException("Authenticated user account is not active.");
        }

        OrganizationMembership membership = membershipRepository
                .findByOrganizationIdAndUserIdAndStatus(organizationId, principal.userId(), MembershipStatus.ACTIVE)
                .orElseThrow(() -> new AccessDeniedException("Access denied for this organization."));

        Organization org = organizationRepository.findById(organizationId)
                .orElseThrow(() -> new AccessDeniedException("Access denied for this organization."));
        if (org.getStatus() != OrganizationStatus.ACTIVE) {
            throw new AccessDeniedException("Organization is not active.");
        }

        if (!membership.getRole().hasAtLeast(minimumRole)) {
            throw new AccessDeniedException("Insufficient organization role for this operation.");
        }

        return membership;
    }
}
