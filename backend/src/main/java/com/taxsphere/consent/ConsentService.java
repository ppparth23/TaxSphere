package com.taxsphere.consent;

import com.taxsphere.audit.AuditLogService;
import com.taxsphere.audit.AuditOutcome;
import com.taxsphere.auth.AccountInactiveException;
import com.taxsphere.organization.*;
import com.taxsphere.security.AuthenticatedUser;
import com.taxsphere.user.AccountStatus;
import com.taxsphere.user.UserAccount;
import com.taxsphere.user.UserAccountRepository;
import org.springframework.security.access.AccessDeniedException;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.time.Instant;
import java.util.*;

/**
 * Manages explicit user-scoped and organization-scoped consents, enforces fail-closed
 * purpose checks for future processing modules, and records transactional audit logs.
 */
@Service
public class ConsentService {

    public static final String DEFAULT_POLICY_VERSION = "v1";

    private final ConsentRepository consentRepository;
    private final UserAccountRepository userRepository;
    private final OrganizationRepository organizationRepository;
    private final OrganizationAuthorizationService authorizationService;
    private final AuditLogService auditLogService;

    public ConsentService(
            ConsentRepository consentRepository,
            UserAccountRepository userRepository,
            OrganizationRepository organizationRepository,
            OrganizationAuthorizationService authorizationService,
            AuditLogService auditLogService) {
        this.consentRepository = consentRepository;
        this.userRepository = userRepository;
        this.organizationRepository = organizationRepository;
        this.authorizationService = authorizationService;
        this.auditLogService = auditLogService;
    }

    public record GrantResult(ConsentResponse consent, boolean changed) {
    }

    @Transactional
    public GrantResult grantUserConsent(AuthenticatedUser principal, GrantConsentRequest request) {
        UserAccount actor = requireActiveUser(principal);
        ConsentPurpose purpose = requirePurposeForScope(request.purpose(), ConsentScope.USER);
        String policyVersion = normalizePolicyVersion(request.policyVersion());
        boolean noteProvided = request.note() != null && !request.note().isBlank();
        Instant now = Instant.now();

        Optional<ConsentRecord> existingOpt = consentRepository.findByScopeAndSubjectUserIdAndPurpose(
                ConsentScope.USER, actor.getId(), purpose);

        if (existingOpt.isPresent()) {
            ConsentRecord existing = existingOpt.get();
            if (existing.getStatus() == ConsentStatus.GRANTED
                    && Objects.equals(existing.getPolicyVersion(), policyVersion)) {
                return new GrantResult(ConsentResponse.from(existing), false);
            }
            ConsentStatus previousStatus = existing.getStatus();
            existing.markGranted(actor.getId(), policyVersion, now);
            ConsentRecord saved = consentRepository.saveAndFlush(existing);
            auditLogService.record(
                    actor.getId(),
                    null,
                    "CONSENT_GRANTED",
                    "CONSENT",
                    saved.getId().toString(),
                    AuditOutcome.SUCCESS,
                    buildConsentMetadata(ConsentScope.USER, purpose, policyVersion, previousStatus.name(), noteProvided, false)
            );
            return new GrantResult(ConsentResponse.from(saved), true);
        }

        ConsentRecord created = ConsentRecord.forUser(actor.getId(), purpose, policyVersion, actor.getId(), now);
        ConsentRecord saved = consentRepository.saveAndFlush(created);
        auditLogService.record(
                actor.getId(),
                null,
                "CONSENT_GRANTED",
                "CONSENT",
                saved.getId().toString(),
                AuditOutcome.SUCCESS,
                buildConsentMetadata(ConsentScope.USER, purpose, policyVersion, null, noteProvided, false)
        );
        return new GrantResult(ConsentResponse.from(saved), true);
    }

    @Transactional(readOnly = true)
    public List<ConsentResponse> listUserConsents(AuthenticatedUser principal) {
        UserAccount actor = requireActiveUser(principal);
        return consentRepository.findByScopeAndSubjectUserIdOrderByUpdatedAtDesc(ConsentScope.USER, actor.getId())
                .stream()
                .map(ConsentResponse::from)
                .toList();
    }

    @Transactional(readOnly = true)
    public ConsentResponse getUserConsent(AuthenticatedUser principal, ConsentPurpose purpose) {
        UserAccount actor = requireActiveUser(principal);
        ConsentPurpose validated = requirePurposeForScope(purpose, ConsentScope.USER);
        ConsentRecord record = consentRepository.findByScopeAndSubjectUserIdAndPurpose(
                        ConsentScope.USER, actor.getId(), validated)
                .orElseThrow(() -> new ResourceNotFoundException(
                        "Consent record not found for purpose " + validated + "."));
        return ConsentResponse.from(record);
    }

    @Transactional
    public ConsentResponse revokeUserConsent(AuthenticatedUser principal, RevokeConsentRequest request) {
        UserAccount actor = requireActiveUser(principal);
        ConsentPurpose purpose = requirePurposeForScope(request.purpose(), ConsentScope.USER);
        boolean reasonProvided = request.reason() != null && !request.reason().isBlank();

        ConsentRecord existing = consentRepository.findByScopeAndSubjectUserIdAndPurpose(
                        ConsentScope.USER, actor.getId(), purpose)
                .orElseThrow(() -> new ResourceNotFoundException(
                        "Consent record not found for purpose " + purpose + "."));

        if (existing.getStatus() == ConsentStatus.REVOKED) {
            return ConsentResponse.from(existing);
        }

        existing.markRevoked(actor.getId(), Instant.now());
        ConsentRecord saved = consentRepository.saveAndFlush(existing);
        auditLogService.record(
                actor.getId(),
                null,
                "CONSENT_REVOKED",
                "CONSENT",
                saved.getId().toString(),
                AuditOutcome.SUCCESS,
                buildConsentMetadata(ConsentScope.USER, purpose, saved.getPolicyVersion(), ConsentStatus.GRANTED.name(), false, reasonProvided)
        );
        return ConsentResponse.from(saved);
    }

    @Transactional
    public GrantResult grantOrganizationConsent(
            AuthenticatedUser principal,
            UUID organizationId,
            GrantConsentRequest request) {
        authorizationService.requireRole(principal, organizationId, OrganizationRole.OWNER);
        ConsentPurpose purpose = requirePurposeForScope(request.purpose(), ConsentScope.ORGANIZATION);
        Organization org = organizationRepository.findByIdForUpdate(organizationId)
                .orElseThrow(() -> new ResourceNotFoundException("Organization not found."));
        if (org.getStatus() != OrganizationStatus.ACTIVE) {
            throw new AccessDeniedException("Organization is not active.");
        }

        String policyVersion = normalizePolicyVersion(request.policyVersion());
        boolean noteProvided = request.note() != null && !request.note().isBlank();
        Instant now = Instant.now();

        Optional<ConsentRecord> existingOpt = consentRepository.findByScopeAndSubjectOrganizationIdAndPurpose(
                ConsentScope.ORGANIZATION, organizationId, purpose);

        if (existingOpt.isPresent()) {
            ConsentRecord existing = existingOpt.get();
            if (existing.getStatus() == ConsentStatus.GRANTED
                    && Objects.equals(existing.getPolicyVersion(), policyVersion)) {
                return new GrantResult(ConsentResponse.from(existing), false);
            }
            ConsentStatus previousStatus = existing.getStatus();
            existing.markGranted(principal.userId(), policyVersion, now);
            ConsentRecord saved = consentRepository.saveAndFlush(existing);
            auditLogService.record(
                    principal.userId(),
                    organizationId,
                    "CONSENT_GRANTED",
                    "CONSENT",
                    saved.getId().toString(),
                    AuditOutcome.SUCCESS,
                    buildConsentMetadata(ConsentScope.ORGANIZATION, purpose, policyVersion, previousStatus.name(), noteProvided, false)
            );
            return new GrantResult(ConsentResponse.from(saved), true);
        }

        ConsentRecord created = ConsentRecord.forOrganization(
                organizationId, purpose, policyVersion, principal.userId(), now);
        ConsentRecord saved = consentRepository.saveAndFlush(created);
        auditLogService.record(
                principal.userId(),
                organizationId,
                "CONSENT_GRANTED",
                "CONSENT",
                saved.getId().toString(),
                AuditOutcome.SUCCESS,
                buildConsentMetadata(ConsentScope.ORGANIZATION, purpose, policyVersion, null, noteProvided, false)
        );
        return new GrantResult(ConsentResponse.from(saved), true);
    }

    @Transactional(readOnly = true)
    public List<ConsentResponse> listOrganizationConsents(AuthenticatedUser principal, UUID organizationId) {
        authorizationService.requireActiveMember(principal, organizationId);
        return consentRepository.findByScopeAndSubjectOrganizationIdOrderByUpdatedAtDesc(
                        ConsentScope.ORGANIZATION, organizationId)
                .stream()
                .map(ConsentResponse::from)
                .toList();
    }

    @Transactional(readOnly = true)
    public ConsentResponse getOrganizationConsent(
            AuthenticatedUser principal,
            UUID organizationId,
            ConsentPurpose purpose) {
        authorizationService.requireActiveMember(principal, organizationId);
        ConsentPurpose validated = requirePurposeForScope(purpose, ConsentScope.ORGANIZATION);
        ConsentRecord record = consentRepository.findByScopeAndSubjectOrganizationIdAndPurpose(
                        ConsentScope.ORGANIZATION, organizationId, validated)
                .orElseThrow(() -> new ResourceNotFoundException(
                        "Consent record not found for purpose " + validated + "."));
        return ConsentResponse.from(record);
    }

    @Transactional
    public ConsentResponse revokeOrganizationConsent(
            AuthenticatedUser principal,
            UUID organizationId,
            RevokeConsentRequest request) {
        authorizationService.requireRole(principal, organizationId, OrganizationRole.OWNER);
        ConsentPurpose purpose = requirePurposeForScope(request.purpose(), ConsentScope.ORGANIZATION);
        Organization org = organizationRepository.findByIdForUpdate(organizationId)
                .orElseThrow(() -> new ResourceNotFoundException("Organization not found."));
        if (org.getStatus() != OrganizationStatus.ACTIVE) {
            throw new AccessDeniedException("Organization is not active.");
        }

        boolean reasonProvided = request.reason() != null && !request.reason().isBlank();
        ConsentRecord existing = consentRepository.findByScopeAndSubjectOrganizationIdAndPurpose(
                        ConsentScope.ORGANIZATION, organizationId, purpose)
                .orElseThrow(() -> new ResourceNotFoundException(
                        "Consent record not found for purpose " + purpose + "."));

        if (existing.getStatus() == ConsentStatus.REVOKED) {
            return ConsentResponse.from(existing);
        }

        existing.markRevoked(principal.userId(), Instant.now());
        ConsentRecord saved = consentRepository.saveAndFlush(existing);
        auditLogService.record(
                principal.userId(),
                organizationId,
                "CONSENT_REVOKED",
                "CONSENT",
                saved.getId().toString(),
                AuditOutcome.SUCCESS,
                buildConsentMetadata(ConsentScope.ORGANIZATION, purpose, saved.getPolicyVersion(), ConsentStatus.GRANTED.name(), false, reasonProvided)
        );
        return ConsentResponse.from(saved);
    }

    @Transactional(readOnly = true)
    public boolean hasActiveUserConsent(UUID userId, ConsentPurpose purpose) {
        if (userId == null || purpose == null || !purpose.supportsScope(ConsentScope.USER)) {
            return false;
        }
        return consentRepository.findByScopeAndSubjectUserIdAndPurpose(ConsentScope.USER, userId, purpose)
                .map(record -> record.getStatus() == ConsentStatus.GRANTED)
                .orElse(false);
    }

    @Transactional(readOnly = true)
    public boolean hasActiveOrganizationConsent(UUID organizationId, ConsentPurpose purpose) {
        if (organizationId == null || purpose == null || !purpose.supportsScope(ConsentScope.ORGANIZATION)) {
            return false;
        }
        return consentRepository.findByScopeAndSubjectOrganizationIdAndPurpose(
                        ConsentScope.ORGANIZATION, organizationId, purpose)
                .map(record -> record.getStatus() == ConsentStatus.GRANTED)
                .orElse(false);
    }

    /**
     * Fail-closed gate for future user-scoped processing modules.
     */
    @Transactional(readOnly = true)
    public void requireUserConsent(UUID userId, ConsentPurpose purpose) {
        ConsentPurpose validated = requirePurposeForScope(purpose, ConsentScope.USER);
        if (!hasActiveUserConsent(userId, validated)) {
            throw new ConsentRequiredException(ConsentScope.USER, validated);
        }
    }

    /**
     * Fail-closed gate for future organization-scoped processing modules.
     */
    @Transactional(readOnly = true)
    public void requireOrganizationConsent(UUID organizationId, ConsentPurpose purpose) {
        ConsentPurpose validated = requirePurposeForScope(purpose, ConsentScope.ORGANIZATION);
        if (!hasActiveOrganizationConsent(organizationId, validated)) {
            throw new ConsentRequiredException(ConsentScope.ORGANIZATION, validated);
        }
    }

    private UserAccount requireActiveUser(AuthenticatedUser principal) {
        if (principal == null || principal.userId() == null) {
            throw new AccessDeniedException("Authentication is required.");
        }
        UserAccount user = userRepository.findById(principal.userId())
                .orElseThrow(() -> new AccountInactiveException("User account is not active."));
        if (user.getStatus() != AccountStatus.ACTIVE) {
            throw new AccountInactiveException("User account is not active.");
        }
        return user;
    }

    private ConsentPurpose requirePurposeForScope(ConsentPurpose purpose, ConsentScope scope) {
        if (purpose == null) {
            throw new IllegalArgumentException("Consent purpose is required.");
        }
        if (!purpose.supportsScope(scope)) {
            throw new IllegalArgumentException(
                    "Consent purpose " + purpose + " is not supported for " + scope + " scope.");
        }
        return purpose;
    }

    private String normalizePolicyVersion(String rawVersion) {
        if (rawVersion == null || rawVersion.isBlank()) {
            return DEFAULT_POLICY_VERSION;
        }
        return rawVersion.trim();
    }

    private Map<String, Object> buildConsentMetadata(
            ConsentScope scope,
            ConsentPurpose purpose,
            String policyVersion,
            String previousStatus,
            boolean noteProvided,
            boolean reasonProvided) {
        Map<String, Object> metadata = new LinkedHashMap<>();
        metadata.put("scope", scope.name());
        metadata.put("purpose", purpose.name());
        metadata.put("policyVersion", policyVersion);
        if (previousStatus != null) {
            metadata.put("previousStatus", previousStatus);
        }
        if (noteProvided) {
            metadata.put("noteProvided", true);
        }
        if (reasonProvided) {
            metadata.put("reasonProvided", true);
        }
        return metadata;
    }
}
