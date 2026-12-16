package com.taxsphere.integration;

import com.taxsphere.audit.AuditLog;
import com.taxsphere.audit.AuditLogRepository;
import com.taxsphere.audit.AuditLogService;
import com.taxsphere.audit.AuditOutcome;
import com.taxsphere.consent.*;
import com.taxsphere.organization.*;
import com.taxsphere.security.AuthenticatedUser;
import com.taxsphere.user.UserAccount;
import com.taxsphere.user.UserAccountRepository;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.condition.EnabledIfEnvironmentVariable;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.transaction.support.TransactionTemplate;

import java.util.List;
import java.util.Map;
import java.util.UUID;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;

/**
 * Live PostgreSQL integration tests verifying Flyway V4 schema, JSONB audit metadata,
 * consent fail-closed gating, and transactional rollback atomicity.
 *
 * Skipped automatically unless DB_USERNAME, DB_PASSWORD, and JWT_SECRET are present in the environment.
 */
@SpringBootTest
@EnabledIfEnvironmentVariable(named = "DB_USERNAME", matches = ".+")
@EnabledIfEnvironmentVariable(named = "DB_PASSWORD", matches = ".+")
@EnabledIfEnvironmentVariable(named = "JWT_SECRET", matches = ".{32,}")
class PostgresConsentAndAuditIntegrationTest {

    @Autowired
    private UserAccountRepository userRepository;

    @Autowired
    private OrganizationService organizationService;

    @Autowired
    private ConsentService consentService;

    @Autowired
    private AuditLogService auditLogService;

    @Autowired
    private AuditLogRepository auditLogRepository;

    @Autowired
    private JdbcTemplate jdbcTemplate;

    @Autowired
    private TransactionTemplate transactionTemplate;

    @Test
    void persistsConsentsAndSanitizedJsonbAuditLogsInPostgreSQL() {
        String email = "pg-consent-test-" + UUID.randomUUID() + "@taxsphere.local";
        UserAccount user = userRepository.saveAndFlush(new UserAccount(email, "bcrypt-placeholder", "PG Test User"));
        AuthenticatedUser principal = new AuthenticatedUser(user.getId(), user.getEmail());
        UUID orgId = null;

        try {
            OrganizationResponse org = organizationService.createOrganization(
                    principal, new CreateOrganizationRequest("PG Integration Corp", null, null, null));
            orgId = org.id();

            consentService.grantUserConsent(
                    principal, new GrantConsentRequest(ConsentPurpose.PERSONAL_TAX_ADVISORY, "v1", null));
            consentService.grantOrganizationConsent(
                    principal, orgId, new GrantConsentRequest(ConsentPurpose.CORPORATE_RECONCILIATION, "v1", null));

            consentService.requireUserConsent(user.getId(), ConsentPurpose.PERSONAL_TAX_ADVISORY);
            consentService.requireOrganizationConsent(orgId, ConsentPurpose.CORPORATE_RECONCILIATION);

            consentService.revokeOrganizationConsent(
                    principal, orgId, new RevokeConsentRequest(ConsentPurpose.CORPORATE_RECONCILIATION, "Revoked"));

            final UUID finalOrgId = orgId;
            assertThatThrownBy(() -> consentService.requireOrganizationConsent(
                    finalOrgId, ConsentPurpose.CORPORATE_RECONCILIATION))
                    .isInstanceOf(ConsentRequiredException.class);

            List<AuditLog> orgLogs = auditLogRepository.findByOrganizationIdOrderByCreatedAtDesc(orgId);
            assertThat(orgLogs)
                    .extracting(AuditLog::getAction)
                    .containsExactly("CONSENT_REVOKED", "CONSENT_GRANTED", "ORGANIZATION_CREATED");
            assertThat(orgLogs.get(0).getMetadata())
                    .containsEntry("purpose", "CORPORATE_RECONCILIATION")
                    .containsEntry("scope", "ORGANIZATION");
        } finally {
            cleanupTestData(user.getId(), orgId);
        }
    }

    @Test
    void rollsBackAuditEntryWhenSurroundingTransactionAborts() {
        String email = "pg-rollback-test-" + UUID.randomUUID() + "@taxsphere.local";
        UserAccount user = userRepository.saveAndFlush(new UserAccount(email, "bcrypt-placeholder", "PG Rollback User"));

        try {
            assertThatThrownBy(() -> transactionTemplate.executeWithoutResult(status -> {
                auditLogService.record(
                        user.getId(),
                        null,
                        "TEST_TX_ROLLBACK",
                        "CONSENT",
                        UUID.randomUUID().toString(),
                        AuditOutcome.SUCCESS,
                        Map.of("purpose", "GIG_TAX_PROCESSING")
                );
                throw new IllegalStateException("Simulated failure after audit write");
            })).isInstanceOf(IllegalStateException.class);

            List<AuditLog> logs = auditLogRepository.findByActorUserIdOrderByCreatedAtDesc(user.getId());
            assertThat(logs).isEmpty();
        } finally {
            cleanupTestData(user.getId(), null);
        }
    }

    private void cleanupTestData(UUID userId, UUID orgId) {
        if (orgId != null) {
            jdbcTemplate.update("DELETE FROM audit_logs WHERE organization_id = ?", orgId);
            jdbcTemplate.update("DELETE FROM consents WHERE subject_organization_id = ?", orgId);
            jdbcTemplate.update("DELETE FROM organization_memberships WHERE organization_id = ?", orgId);
            jdbcTemplate.update("DELETE FROM organizations WHERE id = ?", orgId);
        }
        if (userId != null) {
            jdbcTemplate.update("DELETE FROM audit_logs WHERE actor_user_id = ?", userId);
            jdbcTemplate.update("DELETE FROM consents WHERE subject_user_id = ?", userId);
            jdbcTemplate.update("DELETE FROM users WHERE id = ?", userId);
        }
    }
}
