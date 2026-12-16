package com.taxsphere.auth;

import com.taxsphere.audit.AuditLog;
import com.taxsphere.audit.AuditLogRepository;
import com.taxsphere.audit.AuditLogService;
import com.taxsphere.audit.AuditOutcome;
import com.taxsphere.user.UserAccount;
import com.taxsphere.user.UserAccountRepository;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.security.crypto.bcrypt.BCryptPasswordEncoder;
import org.springframework.security.crypto.password.PasswordEncoder;

import java.util.*;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.Mockito.*;

class DemoPasswordRecoveryServiceTest {

    private UserAccountRepository userAccountRepository;
    private AuditLogRepository auditLogRepository;
    private PasswordEncoder passwordEncoder;
    private DemoPasswordRecoveryService recoveryService;
    private List<AuditLog> savedAudits;

    @BeforeEach
    void setUp() {
        userAccountRepository = mock(UserAccountRepository.class);
        auditLogRepository = mock(AuditLogRepository.class);
        passwordEncoder = new BCryptPasswordEncoder();
        savedAudits = new ArrayList<>();
        when(auditLogRepository.save(any(AuditLog.class))).thenAnswer(inv -> {
            AuditLog l = inv.getArgument(0);
            savedAudits.add(l);
            return l;
        });
        AuditLogService auditLogService = new AuditLogService(auditLogRepository);
        recoveryService = new DemoPasswordRecoveryService(userAccountRepository, passwordEncoder, auditLogService);
    }

    @Test
    void rejectsRecoveryWithoutExplicitConfirmationAndNeverTouchesUsers() {
        assertThatThrownBy(() -> recoveryService.recoverConfiguredAccounts(
                false,
                Map.of(DemoPasswordRecoveryService.DEMO_INDIVIDUAL_EMAIL, "RecoveredPwd#1")))
                .isInstanceOf(IllegalStateException.class)
                .hasMessageContaining("TAXSPHERE_DEMO_RECOVERY_CONFIRM=true");

        verifyNoInteractions(userAccountRepository, auditLogRepository);
    }

    @Test
    void rejectsNonDemoEmailsAndLeavesOtherAccountsUntouched() {
        UserAccount realUser = new UserAccount(
                "real.user@example.com",
                passwordEncoder.encode("OriginalUser#1"),
                "Real User");
        when(userAccountRepository.findByEmail("real.user@example.com"))
                .thenReturn(Optional.of(realUser));

        assertThatThrownBy(() -> recoveryService.recoverConfiguredAccounts(
                true,
                Map.of(
                        DemoPasswordRecoveryService.DEMO_INDIVIDUAL_EMAIL, "RecoveredPwd#1",
                        "real.user@example.com", "HijackAttempt#1")))
                .isInstanceOf(IllegalArgumentException.class)
                .hasMessageContaining("restricted exclusively");

        verify(userAccountRepository, never()).saveAndFlush(any());
        verify(userAccountRepository, never()).delete(any());
        verifyNoInteractions(auditLogRepository);
        assertThat(passwordEncoder.matches("OriginalUser#1", realUser.getPasswordHash())).isTrue();
    }

    @Test
    void rejectsWeakOrBlankPasswordsBeforeUpdatingAnyAccount() {
        assertThatThrownBy(() -> recoveryService.recoverConfiguredAccounts(
                true,
                Map.of(DemoPasswordRecoveryService.DEMO_GIG_EMAIL, "short")))
                .isInstanceOf(IllegalArgumentException.class)
                .hasMessageContaining("between 8 and 128");

        verifyNoInteractions(userAccountRepository, auditLogRepository);
    }

    @Test
    void updatesOnlyExistingAllowedDemoAccountsWithoutDeletingOrLoggingSecrets() {
        UserAccount ind = new UserAccount(
                DemoPasswordRecoveryService.DEMO_INDIVIDUAL_EMAIL,
                passwordEncoder.encode("OldRandom#111"),
                "Aarav Demo");
        UserAccount gig = new UserAccount(
                DemoPasswordRecoveryService.DEMO_GIG_EMAIL,
                passwordEncoder.encode("OldRandom#222"),
                "Kabir Demo");
        String originalUserId = gig.getId().toString();
        String newSecret = "FreshLocalDemo#2026";

        when(userAccountRepository.findByEmail(DemoPasswordRecoveryService.DEMO_INDIVIDUAL_EMAIL))
                .thenReturn(Optional.of(ind));
        when(userAccountRepository.findByEmail(DemoPasswordRecoveryService.DEMO_GIG_EMAIL))
                .thenReturn(Optional.of(gig));
        when(userAccountRepository.findByEmail(DemoPasswordRecoveryService.DEMO_CORPORATE_EMAIL))
                .thenReturn(Optional.empty());
        when(userAccountRepository.saveAndFlush(any(UserAccount.class)))
                .thenAnswer(inv -> inv.getArgument(0));

        Map<String, String> targets = new LinkedHashMap<>();
        targets.put(" AARAV.DEMO@taxsphere.local ", newSecret);
        targets.put(DemoPasswordRecoveryService.DEMO_GIG_EMAIL, newSecret);
        targets.put(DemoPasswordRecoveryService.DEMO_CORPORATE_EMAIL, newSecret);

        List<DemoPasswordRecoveryService.RecoveryOutcome> outcomes =
                recoveryService.recoverConfiguredAccounts(true, targets);

        assertThat(outcomes).containsExactly(
                new DemoPasswordRecoveryService.RecoveryOutcome(
                        DemoPasswordRecoveryService.DEMO_INDIVIDUAL_EMAIL,
                        DemoPasswordRecoveryService.RecoveryStatus.UPDATED),
                new DemoPasswordRecoveryService.RecoveryOutcome(
                        DemoPasswordRecoveryService.DEMO_GIG_EMAIL,
                        DemoPasswordRecoveryService.RecoveryStatus.UPDATED),
                new DemoPasswordRecoveryService.RecoveryOutcome(
                        DemoPasswordRecoveryService.DEMO_CORPORATE_EMAIL,
                        DemoPasswordRecoveryService.RecoveryStatus.NOT_FOUND_SKIPPED)
        );

        assertThat(gig.getId().toString()).isEqualTo(originalUserId);
        assertThat(passwordEncoder.matches(newSecret, ind.getPasswordHash())).isTrue();
        assertThat(passwordEncoder.matches(newSecret, gig.getPasswordHash())).isTrue();
        verify(userAccountRepository, never()).delete(any());
        verify(userAccountRepository, never()).deleteById(any());

        assertThat(savedAudits).hasSize(2);
        for (AuditLog audit : savedAudits) {
            assertThat(audit.getAction()).isEqualTo("DEMO_PASSWORD_RECOVERED");
            assertThat(audit.getOutcome()).isEqualTo(AuditOutcome.SUCCESS);
            assertThat(audit.getMetadata().values().toString()).doesNotContain(newSecret);
            assertThat(audit.getMetadata()).doesNotContainKey("password").doesNotContainKey("passwordHash");
        }
    }
}
