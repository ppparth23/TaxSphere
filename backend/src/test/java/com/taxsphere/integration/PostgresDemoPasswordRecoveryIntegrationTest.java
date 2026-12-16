package com.taxsphere.integration;

import com.taxsphere.TaxSphereBackendApplication;
import com.taxsphere.audit.AuditLog;
import com.taxsphere.audit.AuditLogRepository;
import com.taxsphere.auth.AuthService;
import com.taxsphere.auth.DemoPasswordRecoveryService;
import com.taxsphere.auth.LoginRequest;
import com.taxsphere.auth.LoginResponse;
import com.taxsphere.consent.ConsentPurpose;
import com.taxsphere.consent.ConsentRecord;
import com.taxsphere.consent.ConsentRepository;
import com.taxsphere.profile.ResidencyStatus;
import com.taxsphere.profile.TaxRegime;
import com.taxsphere.profile.UserProfile;
import com.taxsphere.profile.UserProfileRepository;
import com.taxsphere.user.UserAccount;
import com.taxsphere.user.UserAccountRepository;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.condition.EnabledIfEnvironmentVariable;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.test.context.DynamicPropertyRegistry;
import org.springframework.test.context.DynamicPropertySource;

import java.time.Instant;
import java.util.List;
import java.util.Map;
import java.util.Optional;
import java.util.UUID;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;

/**
 * Non-destructive PostgreSQL test for {@link DemoPasswordRecoveryService} against the isolated
 * {@code taxsphere_test} database. Never targets the {@code /taxsphere} development database.
 */
@SpringBootTest(
        classes = TaxSphereBackendApplication.class,
        webEnvironment = SpringBootTest.WebEnvironment.NONE,
        properties = {
                "spring.main.web-application-type=none"
        }
)
@EnabledIfEnvironmentVariable(named = "TAXSPHERE_TEST_DB_URL", matches = "jdbc:postgresql://.+")
@EnabledIfEnvironmentVariable(named = "DB_USERNAME", matches = ".+")
@EnabledIfEnvironmentVariable(named = "DB_PASSWORD", matches = ".+")
@EnabledIfEnvironmentVariable(named = "JWT_SECRET", matches = ".{32,}")
class PostgresDemoPasswordRecoveryIntegrationTest {

    @DynamicPropertySource
    static void registerIsolatedTestDatabase(DynamicPropertyRegistry registry) {
        String testDbUrl = System.getenv("TAXSPHERE_TEST_DB_URL");
        if (testDbUrl != null && testDbUrl.matches(".*/taxsphere(\\?.*)?$")) {
            throw new IllegalStateException(
                    "Refusing to run integration tests against the /taxsphere development database.");
        }
        registry.add("spring.datasource.url", () -> testDbUrl);
    }

    @Autowired
    private DemoPasswordRecoveryService recoveryService;

    @Autowired
    private AuthService authService;

    @Autowired
    private PasswordEncoder passwordEncoder;

    @Autowired
    private UserAccountRepository userAccountRepository;

    @Autowired
    private UserProfileRepository userProfileRepository;

    @Autowired
    private ConsentRepository consentRepository;

    @Autowired
    private AuditLogRepository auditLogRepository;

    @Autowired
    private JdbcTemplate jdbcTemplate;

    @Test
    void recoversDemoPasswordWithoutModifyingFinancialRecordsOrNonDemoUsers() {
        String demoEmail = DemoPasswordRecoveryService.DEMO_INDIVIDUAL_EMAIL;
        Optional<UserAccount> preexistingDemo = userAccountRepository.findByEmail(demoEmail);
        boolean createdDemoForTest = preexistingDemo.isEmpty();
        String originalDemoHash = preexistingDemo.map(UserAccount::getPasswordHash).orElse(null);

        UserAccount demoUser = preexistingDemo.orElseGet(() -> userAccountRepository.saveAndFlush(
                new UserAccount(demoEmail, passwordEncoder.encode("InitialDemo#1"), "Aarav Demo")));

        if (createdDemoForTest) {
            UserProfile profile = new UserProfile(demoUser.getId(), "Aarav Demo");
            profile.setCity("Bengaluru");
            profile.setMetroCity(true);
            profile.setResidencyStatus(ResidencyStatus.RESIDENT);
            profile.setPreferredRegime(TaxRegime.NEW);
            userProfileRepository.saveAndFlush(profile);

            consentRepository.saveAndFlush(ConsentRecord.forUser(
                    demoUser.getId(), ConsentPurpose.PERSONAL_TAX_ADVISORY, "v1", demoUser.getId(), Instant.now()));
        }

        String nonDemoEmail = "pg-nondemo-" + UUID.randomUUID() + "@example.com";
        String nonDemoSecret = "RealUserKeepIntact#1";
        UserAccount nonDemoUser = userAccountRepository.saveAndFlush(
                new UserAccount(nonDemoEmail, passwordEncoder.encode(nonDemoSecret), "Non Demo User"));

        String newDemoSecret = "RecoveredIsolated#2026";
        Instant testStart = Instant.now();

        try {
            List<DemoPasswordRecoveryService.RecoveryOutcome> outcomes =
                    recoveryService.recoverConfiguredAccounts(true, Map.of(demoEmail, newDemoSecret));

            assertThat(outcomes).containsExactly(new DemoPasswordRecoveryService.RecoveryOutcome(
                    demoEmail, DemoPasswordRecoveryService.RecoveryStatus.UPDATED));

            LoginResponse login = authService.login(new LoginRequest(demoEmail, newDemoSecret));
            assertThat(login.accessToken()).isNotBlank();
            assertThat(login.user().id()).isEqualTo(demoUser.getId());

            // Non-demo accounts remain strictly off-limits and unmodified
            assertThatThrownBy(() -> recoveryService.recoverConfiguredAccounts(
                    true, Map.of(nonDemoEmail, "ShouldFail#123")))
                    .isInstanceOf(IllegalArgumentException.class);
            UserAccount reloadedNonDemo = userAccountRepository.findById(nonDemoUser.getId()).orElseThrow();
            assertThat(passwordEncoder.matches(nonDemoSecret, reloadedNonDemo.getPasswordHash())).isTrue();

            if (createdDemoForTest) {
                UserProfile reloadedProfile = userProfileRepository.findByUserId(demoUser.getId()).orElseThrow();
                assertThat(reloadedProfile.getFullName()).isEqualTo("Aarav Demo");
                assertThat(reloadedProfile.getCity()).isEqualTo("Bengaluru");
            }

            List<AuditLog> recoveryAudits = auditLogRepository.findByActorUserIdOrderByCreatedAtDesc(demoUser.getId())
                    .stream()
                    .filter(a -> "DEMO_PASSWORD_RECOVERED".equals(a.getAction()) && !a.getCreatedAt().isBefore(testStart))
                    .toList();
            assertThat(recoveryAudits).isNotEmpty();
            for (AuditLog audit : recoveryAudits) {
                assertThat(audit.getMetadata().values().toString()).doesNotContain(newDemoSecret);
            }
        } finally {
            jdbcTemplate.update(
                    "DELETE FROM audit_logs WHERE actor_user_id = ? AND action = 'DEMO_PASSWORD_RECOVERED' AND created_at >= ?",
                    demoUser.getId(), java.sql.Timestamp.from(testStart));
            if (createdDemoForTest) {
                jdbcTemplate.update("DELETE FROM consents WHERE subject_user_id = ?", demoUser.getId());
                jdbcTemplate.update("DELETE FROM user_profiles WHERE user_id = ?", demoUser.getId());
                jdbcTemplate.update("DELETE FROM users WHERE id = ?", demoUser.getId());
            } else if (originalDemoHash != null) {
                UserAccount toRestore = userAccountRepository.findById(demoUser.getId()).orElseThrow();
                toRestore.updatePasswordHash(originalDemoHash);
                userAccountRepository.saveAndFlush(toRestore);
            }
            jdbcTemplate.update("DELETE FROM users WHERE id = ?", nonDemoUser.getId());
        }
    }
}
