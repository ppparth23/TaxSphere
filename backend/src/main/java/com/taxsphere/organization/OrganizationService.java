package com.taxsphere.organization;

import com.taxsphere.audit.AuditLogService;
import com.taxsphere.audit.AuditOutcome;
import com.taxsphere.security.AuthenticatedUser;
import com.taxsphere.user.AccountStatus;
import com.taxsphere.user.UserAccount;
import com.taxsphere.user.UserAccountRepository;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.dao.DataIntegrityViolationException;
import org.springframework.security.access.AccessDeniedException;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.util.List;
import java.util.Map;
import java.util.UUID;
import java.util.function.Function;
import java.util.stream.Collectors;

/**
 * Transactional organization lifecycle and membership management.
 */
@Service
public class OrganizationService {

    private static final Logger log = LoggerFactory.getLogger(OrganizationService.class);

    private final OrganizationRepository organizationRepository;
    private final OrganizationMembershipRepository membershipRepository;
    private final UserAccountRepository userRepository;
    private final OrganizationAuthorizationService authorizationService;
    private final AuditLogService auditLogService;

    public OrganizationService(
            OrganizationRepository organizationRepository,
            OrganizationMembershipRepository membershipRepository,
            UserAccountRepository userRepository,
            OrganizationAuthorizationService authorizationService,
            AuditLogService auditLogService) {
        this.organizationRepository = organizationRepository;
        this.membershipRepository = membershipRepository;
        this.userRepository = userRepository;
        this.authorizationService = authorizationService;
        this.auditLogService = auditLogService;
    }

    @Transactional
    public OrganizationResponse createOrganization(AuthenticatedUser principal, CreateOrganizationRequest request) {
        UserAccount creator = requireActiveCaller(principal);

        if (request.gstin() != null && organizationRepository.existsByGstin(request.gstin())) {
            throw new DuplicateOrganizationIdentifierException("An organization with this GSTIN already exists.");
        }

        Organization org = new Organization(
                request.name(),
                request.gstin(),
                request.pan(),
                request.tan(),
                creator.getId()
        );

        try {
            Organization savedOrg = organizationRepository.saveAndFlush(org);
            OrganizationMembership ownerMembership = new OrganizationMembership(
                    savedOrg.getId(),
                    creator.getId(),
                    OrganizationRole.OWNER,
                    creator.getId()
            );
            membershipRepository.save(ownerMembership);
            auditLogService.record(
                    creator.getId(),
                    savedOrg.getId(),
                    "ORGANIZATION_CREATED",
                    "ORGANIZATION",
                    savedOrg.getId().toString(),
                    AuditOutcome.SUCCESS,
                    Map.of(
                            "role", OrganizationRole.OWNER.name(),
                            "hasGstin", savedOrg.getGstin() != null
                    )
            );
            log.info("Created organization id={} by userId={}", savedOrg.getId(), creator.getId());
            return OrganizationResponse.from(savedOrg, OrganizationRole.OWNER);
        } catch (DataIntegrityViolationException ex) {
            throw new DuplicateOrganizationIdentifierException("An organization with this GSTIN already exists.");
        }
    }

    @Transactional(readOnly = true)
    public List<OrganizationResponse> listMyOrganizations(AuthenticatedUser principal) {
        UserAccount caller = requireActiveCaller(principal);
        List<OrganizationMembership> memberships = membershipRepository
                .findByUserIdAndStatusOrderByCreatedAtDesc(caller.getId(), MembershipStatus.ACTIVE);
        if (memberships.isEmpty()) {
            return List.of();
        }

        Map<UUID, OrganizationRole> roleByOrgId = memberships.stream()
                .collect(Collectors.toMap(OrganizationMembership::getOrganizationId, OrganizationMembership::getRole));
        List<UUID> orgIds = memberships.stream()
                .map(OrganizationMembership::getOrganizationId)
                .toList();

        return organizationRepository.findByIdInOrderByCreatedAtDesc(orgIds).stream()
                .filter(org -> org.getStatus() == OrganizationStatus.ACTIVE)
                .map(org -> OrganizationResponse.from(org, roleByOrgId.get(org.getId())))
                .toList();
    }

    @Transactional(readOnly = true)
    public OrganizationResponse getOrganization(AuthenticatedUser principal, UUID organizationId) {
        OrganizationMembership membership = authorizationService.requireActiveMember(principal, organizationId);
        Organization org = organizationRepository.findById(organizationId)
                .orElseThrow(() -> new AccessDeniedException("Access denied for this organization."));
        return OrganizationResponse.from(org, membership.getRole());
    }

    @Transactional(readOnly = true)
    public List<MemberResponse> listMembers(AuthenticatedUser principal, UUID organizationId) {
        authorizationService.requireRole(principal, organizationId, OrganizationRole.ADMIN);

        List<OrganizationMembership> activeMemberships = membershipRepository
                .findByOrganizationIdAndStatusOrderByCreatedAtAsc(organizationId, MembershipStatus.ACTIVE);
        if (activeMemberships.isEmpty()) {
            return List.of();
        }

        List<UUID> userIds = activeMemberships.stream()
                .map(OrganizationMembership::getUserId)
                .toList();
        Map<UUID, UserAccount> usersById = userRepository.findAllById(userIds).stream()
                .collect(Collectors.toMap(UserAccount::getId, Function.identity()));

        return activeMemberships.stream()
                .filter(m -> usersById.containsKey(m.getUserId()))
                .map(m -> MemberResponse.from(m, usersById.get(m.getUserId())))
                .toList();
    }

    @Transactional
    public MemberResponse addMember(
            AuthenticatedUser principal,
            UUID organizationId,
            AddMemberRequest request) {
        authorizationService.requireRole(principal, organizationId, OrganizationRole.OWNER);

        // Lock organization row so concurrent membership additions/removals serialize safely
        organizationRepository.findByIdForUpdate(organizationId)
                .orElseThrow(() -> new AccessDeniedException("Access denied for this organization."));

        String normalizedEmail = UserAccount.normalizeEmail(request.email());
        UserAccount targetUser = userRepository.findByEmail(normalizedEmail)
                .filter(user -> user.getStatus() == AccountStatus.ACTIVE)
                .orElseThrow(() -> new ResourceNotFoundException("No active user found for the supplied email."));

        OrganizationMembership existing = membershipRepository
                .findByOrganizationIdAndUserId(organizationId, targetUser.getId())
                .orElse(null);

        boolean reactivated = existing != null;
        OrganizationMembership toSave;
        if (existing != null) {
            if (existing.getStatus() == MembershipStatus.ACTIVE) {
                throw new DuplicateMembershipException("User is already an active member of this organization.");
            }
            existing.setStatus(MembershipStatus.ACTIVE);
            existing.setRole(request.role());
            existing.setAddedBy(principal.userId());
            toSave = existing;
        } else {
            toSave = new OrganizationMembership(
                    organizationId,
                    targetUser.getId(),
                    request.role(),
                    principal.userId()
            );
        }

        try {
            OrganizationMembership saved = membershipRepository.saveAndFlush(toSave);
            auditLogService.record(
                    principal.userId(),
                    organizationId,
                    reactivated ? "ORGANIZATION_MEMBER_REACTIVATED" : "ORGANIZATION_MEMBER_ADDED",
                    "ORGANIZATION_MEMBERSHIP",
                    saved.getId().toString(),
                    AuditOutcome.SUCCESS,
                    Map.of(
                            "memberUserId", targetUser.getId().toString(),
                            "role", saved.getRole().name()
                    )
            );
            log.info("Added member userId={} role={} to organizationId={} by ownerId={}",
                    targetUser.getId(), saved.getRole(), organizationId, principal.userId());
            return MemberResponse.from(saved, targetUser);
        } catch (DataIntegrityViolationException ex) {
            throw new DuplicateMembershipException("User is already an active member of this organization.");
        }
    }

    @Transactional
    public void removeMember(
            AuthenticatedUser principal,
            UUID organizationId,
            UUID targetUserId) {
        authorizationService.requireRole(principal, organizationId, OrganizationRole.OWNER);

        // Lock organization row to prevent concurrent removal of the last remaining owner
        organizationRepository.findByIdForUpdate(organizationId)
                .orElseThrow(() -> new AccessDeniedException("Access denied for this organization."));

        OrganizationMembership targetMembership = membershipRepository
                .findByOrganizationIdAndUserIdAndStatus(organizationId, targetUserId, MembershipStatus.ACTIVE)
                .orElseThrow(() -> new ResourceNotFoundException("Active membership not found in this organization."));

        if (targetMembership.getRole() == OrganizationRole.OWNER) {
            long activeOwnerCount = membershipRepository.countByOrganizationIdAndRoleAndStatus(
                    organizationId,
                    OrganizationRole.OWNER,
                    MembershipStatus.ACTIVE
            );
            if (activeOwnerCount <= 1) {
                throw new LastOwnerRemovalException("Cannot remove the last active owner of an organization.");
            }
        }

        targetMembership.setStatus(MembershipStatus.REVOKED);
        membershipRepository.save(targetMembership);
        auditLogService.record(
                principal.userId(),
                organizationId,
                "ORGANIZATION_MEMBER_REMOVED",
                "ORGANIZATION_MEMBERSHIP",
                targetMembership.getId().toString(),
                AuditOutcome.SUCCESS,
                Map.of(
                        "memberUserId", targetUserId.toString(),
                        "previousRole", targetMembership.getRole().name()
                )
        );
        log.info("Removed member userId={} from organizationId={} by ownerId={}",
                targetUserId, organizationId, principal.userId());
    }

    private UserAccount requireActiveCaller(AuthenticatedUser principal) {
        if (principal == null || principal.userId() == null) {
            throw new AccessDeniedException("Authentication is required.");
        }
        UserAccount user = userRepository.findById(principal.userId())
                .orElseThrow(() -> new AccessDeniedException("Authenticated user account was not found."));
        if (user.getStatus() != AccountStatus.ACTIVE) {
            throw new AccessDeniedException("Authenticated user account is not active.");
        }
        return user;
    }
}
