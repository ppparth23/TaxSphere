package com.taxsphere.integration;

import com.taxsphere.audit.AuditLog;
import com.taxsphere.audit.AuditLogRepository;
import com.taxsphere.profile.*;
import com.taxsphere.security.AuthenticatedUser;
import com.taxsphere.user.UserAccount;
import com.taxsphere.user.UserAccountRepository;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.condition.EnabledIfEnvironmentVariable;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.dao.DataIntegrityViolationException;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.test.context.DynamicPropertyRegistry;
import org.springframework.test.context.DynamicPropertySource;

import java.time.LocalDate;
import java.util.List;
import java.util.UUID;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;

/**
 * PostgreSQL persistence tests for Flyway V5 ({@code user_profiles}) and Hibernate schema validation.
 *
 * Strictly isolated: only runs when {@code TAXSPHERE_TEST_DB_URL}, {@code DB_USERNAME}, {@code DB_PASSWORD},
 * and {@code JWT_SECRET} are configured, and refuses to target the {@code /taxsphere} development database.
 */
@SpringBootTest
@EnabledIfEnvironmentVariable(named = "TAXSPHERE_TEST_DB_URL", matches = "jdbc:postgresql://.+")
@EnabledIfEnvironmentVariable(named = "DB_USERNAME", matches = ".+")
@EnabledIfEnvironmentVariable(named = "DB_PASSWORD", matches = ".+")
@EnabledIfEnvironmentVariable(named = "JWT_SECRET", matches = ".{32,}")
class PostgresUserProfileIntegrationTest {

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
    private UserAccountRepository userAccountRepository;

    @Autowired
    private UserProfileService userProfileService;

    @Autowired
    private UserProfileRepository userProfileRepository;

    @Autowired
    private AuditLogRepository auditLogRepository;

    @Autowired
    private JdbcTemplate jdbcTemplate;

    @Test
    void persistsProfileSeparatelyFromCredentialsAndEnforcesDbConstraints() {
        String email = "pg-profile-" + UUID.randomUUID() + "@taxsphere.local";
        UserAccount user = userAccountRepository.saveAndFlush(
                new UserAccount(email, "$2a$10$fixedTestHashValueOnly", "Profile Test User"));
        AuthenticatedUser principal = new AuthenticatedUser(user.getId(), user.getEmail());

        try {
            UserProfileResponse initial = userProfileService.getMyProfile(principal);
            assertThat(initial.profileInitialized()).isFalse();
            assertThat(initial.email()).isEqualTo(email);

            UpdateUserProfileRequest update = new UpdateUserProfileRequest(
                    "Aarav Sharma",
                    "+91 98204 51729",
                    "abcps4821k",
                    LocalDate.of(1993, 7, 14),
                    "Bengaluru",
                    true,
                    ResidencyStatus.RESIDENT,
                    TaxRegime.OLD,
                    "TechVista Cloud Systems Pvt. Ltd.",
                    "Senior Staff Software Engineer",
                    "TV-ENG-2841",
                    "101429873412",
                    "blrt10492f",
                    LocalDate.of(2021, 6, 1)
            );

            UserProfileResponse saved = userProfileService.updateMyProfile(principal, update);
            assertThat(saved.profileInitialized()).isTrue();
            assertThat(saved.pan()).isEqualTo("ABCPS4821K");
            assertThat(saved.employerTan()).isEqualTo("BLRT10492F");
            assertThat(saved.preferredRegime()).isEqualTo(TaxRegime.OLD);

            UserProfileResponse reloaded = userProfileService.getMyProfile(principal);
            assertThat(reloaded.fullName()).isEqualTo("Aarav Sharma");
            assertThat(reloaded.employeeId()).isEqualTo("TV-ENG-2841");

            // Credentials remain unchanged in users
            UserAccount reloadedUser = userAccountRepository.findById(user.getId()).orElseThrow();
            assertThat(reloadedUser.getEmail()).isEqualTo(email);
            assertThat(reloadedUser.getPasswordHash()).isEqualTo("$2a$10$fixedTestHashValueOnly");

            // Database CHECK constraint enforces PAN format at SQL layer too
            UserProfile invalidPanProfile = userProfileRepository.findByUserId(user.getId()).orElseThrow();
            invalidPanProfile.setPan("INVALID");
            assertThatThrownBy(() -> userProfileRepository.saveAndFlush(invalidPanProfile))
                    .isInstanceOf(DataIntegrityViolationException.class);

            List<AuditLog> logs = auditLogRepository.findByActorUserIdOrderByCreatedAtDesc(user.getId());
            assertThat(logs)
                    .extracting(AuditLog::getAction)
                    .containsExactly("USER_PROFILE_UPDATED");
            assertThat(logs.get(0).getMetadata()).doesNotContainKey("pan");
        } finally {
            jdbcTemplate.update("DELETE FROM audit_logs WHERE actor_user_id = ?", user.getId());
            jdbcTemplate.update("DELETE FROM user_profiles WHERE user_id = ?", user.getId());
            jdbcTemplate.update("DELETE FROM users WHERE id = ?", user.getId());
        }
    }
}
