package com.taxsphere.consent;

import com.taxsphere.audit.AuditLog;
import com.taxsphere.audit.AuditLogRepository;
import com.taxsphere.audit.AuditLogService;
import com.taxsphere.audit.AuditOutcome;
import com.taxsphere.organization.*;
import com.taxsphere.security.AuthenticatedUser;
import com.taxsphere.user.UserAccount;
import com.taxsphere.user.UserAccountRepository;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;
import org.springframework.test.util.ReflectionTestUtils;

import java.time.Instant;
import java.util.*;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.Mockito.*;

@ExtendWith(MockitoExtension.class)
class ConsentServiceTest {

    @Mock
    private ConsentRepository consentRepository;
    @Mock
    private UserAccountRepository userRepository;
    @Mock
    private OrganizationRepository organizationRepository;
    @Mock
    private OrganizationAuthorizationService authorizationService;
    @Mock
    private AuditLogRepository auditLogRepository;

    private AuditLogService auditLogService;
    private ConsentService consentService;

    private UserAccount activeUser;
    private AuthenticatedUser principal;
    private UUID userId;
    private UUID orgId;

    @BeforeEach
    void setUp() {
        auditLogService = new AuditLogService(auditLogRepository);
        consentService = new ConsentService(
                consentRepository,
                userRepository,
                organizationRepository,
                authorizationService,
                auditLogService
        );

        userId = UUID.randomUUID();
        orgId = UUID.randomUUID();
        activeUser = new UserAccount("user@taxsphere.in", "hashed", "Test User");
        ReflectionTestUtils.setField(activeUser, "id", userId);
        principal = new AuthenticatedUser(userId, "user@taxsphere.in");

        lenient().when(userRepository.findById(userId)).thenReturn(Optional.of(activeUser));
        lenient().when(auditLogRepository.save(any(AuditLog.class))).thenAnswer(inv -> inv.getArgument(0));
    }

    @Test
    void failClosedEnforcementRejectsMissingRevokedOrWrongScopeConsent() {
        when(consentRepository.findByScopeAndSubjectUserIdAndPurpose(
                ConsentScope.USER, userId, ConsentPurpose.PERSONAL_TAX_ADVISORY))
                .thenReturn(Optional.empty());

        assertThat(consentService.hasActiveUserConsent(userId, ConsentPurpose.PERSONAL_TAX_ADVISORY)).isFalse();
        assertThatThrownBy(() -> consentService.requireUserConsent(userId, ConsentPurpose.PERSONAL_TAX_ADVISORY))
                .isInstanceOf(ConsentRequiredException.class)
                .hasMessageContaining("PERSONAL_TAX_ADVISORY");

        ConsentRecord revoked = ConsentRecord.forUser(
                userId, ConsentPurpose.GIG_TAX_PROCESSING, "v1", userId, Instant.now());
        revoked.markRevoked(userId, Instant.now());
        when(consentRepository.findByScopeAndSubjectUserIdAndPurpose(
                ConsentScope.USER, userId, ConsentPurpose.GIG_TAX_PROCESSING))
                .thenReturn(Optional.of(revoked));

        assertThatThrownBy(() -> consentService.requireUserConsent(userId, ConsentPurpose.GIG_TAX_PROCESSING))
                .isInstanceOf(ConsentRequiredException.class)
                .hasMessageContaining("GIG_TAX_PROCESSING");

        assertThatThrownBy(() -> consentService.requireUserConsent(userId, ConsentPurpose.CORPORATE_RECONCILIATION))
                .isInstanceOf(IllegalArgumentException.class);
        assertThatThrownBy(() -> consentService.requireOrganizationConsent(orgId, ConsentPurpose.PERSONAL_TAX_ADVISORY))
                .isInstanceOf(IllegalArgumentException.class);
    }

    @Test
    void grantThenIdempotentRepeatThenRevokeThenRegrantUserConsentTransitionsCleanly() {
        Map<ConsentPurpose, ConsentRecord> store = new EnumMap<>(ConsentPurpose.class);
        when(consentRepository.findByScopeAndSubjectUserIdAndPurpose(
                eq(ConsentScope.USER), eq(userId), any(ConsentPurpose.class)))
                .thenAnswer(inv -> Optional.ofNullable(store.get(inv.getArgument(2))));
        when(consentRepository.saveAndFlush(any(ConsentRecord.class))).thenAnswer(inv -> {
            ConsentRecord rec = inv.getArgument(0);
            store.put(rec.getPurpose(), rec);
            return rec;
        });

        // Initial grant
        ConsentService.GrantResult first = consentService.grantUserConsent(
                principal, new GrantConsentRequest(ConsentPurpose.PERSONAL_TAX_ADVISORY, "v1", "accepted"));
        assertThat(first.changed()).isTrue();
        assertThat(first.consent().status()).isEqualTo(ConsentStatus.GRANTED);
        assertThat(consentService.hasActiveUserConsent(userId, ConsentPurpose.PERSONAL_TAX_ADVISORY)).isTrue();
        consentService.requireUserConsent(userId, ConsentPurpose.PERSONAL_TAX_ADVISORY);

        // Repeat grant with same policy version is idempotent and does not write extra audit entries
        ConsentService.GrantResult repeat = consentService.grantUserConsent(
                principal, new GrantConsentRequest(ConsentPurpose.PERSONAL_TAX_ADVISORY, "v1", null));
        assertThat(repeat.changed()).isFalse();
        verify(auditLogRepository, times(1)).save(argThat(a -> "CONSENT_GRANTED".equals(a.getAction())));

        // Revoke consent -> transitions to REVOKED, audit recorded, gate fails closed
        ConsentResponse revoked = consentService.revokeUserConsent(
                principal, new RevokeConsentRequest(ConsentPurpose.PERSONAL_TAX_ADVISORY, "No longer needed"));
        assertThat(revoked.status()).isEqualTo(ConsentStatus.REVOKED);
        assertThat(consentService.hasActiveUserConsent(userId, ConsentPurpose.PERSONAL_TAX_ADVISORY)).isFalse();
        assertThatThrownBy(() -> consentService.requireUserConsent(userId, ConsentPurpose.PERSONAL_TAX_ADVISORY))
                .isInstanceOf(ConsentRequiredException.class);

        // Repeat revoke is idempotent and writes no second revocation audit entry
        ConsentResponse repeatRevoke = consentService.revokeUserConsent(
                principal, new RevokeConsentRequest(ConsentPurpose.PERSONAL_TAX_ADVISORY, null));
        assertThat(repeatRevoke.status()).isEqualTo(ConsentStatus.REVOKED);
        verify(auditLogRepository, times(1)).save(argThat(a -> "CONSENT_REVOKED".equals(a.getAction())));

        // Re-grant after revocation restores active status and records second CONSENT_GRANTED entry
        ConsentService.GrantResult regrant = consentService.grantUserConsent(
                principal, new GrantConsentRequest(ConsentPurpose.PERSONAL_TAX_ADVISORY, "v2", null));
        assertThat(regrant.changed()).isTrue();
        assertThat(regrant.consent().status()).isEqualTo(ConsentStatus.GRANTED);
        assertThat(regrant.consent().policyVersion()).isEqualTo("v2");
        assertThat(regrant.consent().revokedAt()).isNull();
        verify(auditLogRepository, times(2)).save(argThat(a ->
                "CONSENT_GRANTED".equals(a.getAction()) && a.getOutcome() == AuditOutcome.SUCCESS));
    }

    @Test
    void orgConsentCheckSucceedsWhenGrantedAndFailsAfterRevocation() {
        Organization org = new Organization("Acme India Pvt Ltd", "29AABCA1234B1Z5", null, null, userId);
        ReflectionTestUtils.setField(org, "id", orgId);

        when(authorizationService.requireRole(principal, orgId, OrganizationRole.OWNER))
                .thenReturn(new OrganizationMembership(orgId, userId, OrganizationRole.OWNER, userId));
        when(organizationRepository.findByIdForUpdate(orgId)).thenReturn(Optional.of(org));

        Map<ConsentPurpose, ConsentRecord> orgStore = new EnumMap<>(ConsentPurpose.class);
        when(consentRepository.findByScopeAndSubjectOrganizationIdAndPurpose(
                eq(ConsentScope.ORGANIZATION), eq(orgId), any(ConsentPurpose.class)))
                .thenAnswer(inv -> Optional.ofNullable(orgStore.get(inv.getArgument(2))));
        when(consentRepository.saveAndFlush(any(ConsentRecord.class))).thenAnswer(inv -> {
            ConsentRecord rec = inv.getArgument(0);
            orgStore.put(rec.getPurpose(), rec);
            return rec;
        });

        consentService.grantOrganizationConsent(
                principal, orgId, new GrantConsentRequest(ConsentPurpose.CORPORATE_RECONCILIATION, "v1", null));
        consentService.requireOrganizationConsent(orgId, ConsentPurpose.CORPORATE_RECONCILIATION);

        consentService.revokeOrganizationConsent(
                principal, orgId, new RevokeConsentRequest(ConsentPurpose.CORPORATE_RECONCILIATION, "Audit stop"));
        assertThatThrownBy(() -> consentService.requireOrganizationConsent(orgId, ConsentPurpose.CORPORATE_RECONCILIATION))
                .isInstanceOf(ConsentRequiredException.class);
    }
}
