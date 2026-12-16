package com.taxsphere.auth;

import com.taxsphere.audit.AuditLogRepository;
import com.taxsphere.audit.AuditLogService;
import com.taxsphere.user.UserAccount;
import com.taxsphere.user.UserAccountRepository;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.boot.DefaultApplicationArguments;
import org.springframework.context.ConfigurableApplicationContext;
import org.springframework.mock.env.MockEnvironment;
import org.springframework.security.crypto.bcrypt.BCryptPasswordEncoder;
import org.springframework.security.crypto.password.PasswordEncoder;

import java.util.Optional;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.Mockito.*;

class DemoPasswordRecoveryRunnerTest {

    private UserAccountRepository userAccountRepository;
    private AuditLogRepository auditLogRepository;
    private PasswordEncoder passwordEncoder;
    private DemoPasswordRecoveryService recoveryService;
    private ConfigurableApplicationContext context;

    @BeforeEach
    void setUp() {
        userAccountRepository = mock(UserAccountRepository.class);
        auditLogRepository = mock(AuditLogRepository.class);
        passwordEncoder = new BCryptPasswordEncoder();
        recoveryService = new DemoPasswordRecoveryService(
                userAccountRepository,
                passwordEncoder,
                new AuditLogService(auditLogRepository)
        );
        context = mock(ConfigurableApplicationContext.class);
    }

    @Test
    void failsClosedWhenConfirmationIsMissingOrFalse() {
        MockEnvironment env = new MockEnvironment()
                .withProperty("taxsphere.demo-recovery.confirm", "false")
                .withProperty("taxsphere.demo-recovery.password", "ValidDemoPwd#1")
                .withProperty("taxsphere.demo-recovery.exit-on-complete", "false");

        DemoPasswordRecoveryRunner runner = new DemoPasswordRecoveryRunner(recoveryService, env, context);

        assertThatThrownBy(() -> runner.run(new DefaultApplicationArguments()))
                .isInstanceOf(IllegalStateException.class)
                .hasMessageContaining("TAXSPHERE_DEMO_RECOVERY_CONFIRM=true");

        verifyNoInteractions(userAccountRepository, auditLogRepository);
    }

    @Test
    void rejectsNonDemoEmailsSpecifiedInRecoveryEmailsProperty() {
        MockEnvironment env = new MockEnvironment()
                .withProperty("taxsphere.demo-recovery.confirm", "true")
                .withProperty("taxsphere.demo-recovery.emails", "aarav.demo@taxsphere.local,outside@example.com")
                .withProperty("taxsphere.demo-recovery.password", "ValidDemoPwd#1")
                .withProperty("taxsphere.demo-recovery.exit-on-complete", "false");

        DemoPasswordRecoveryRunner runner = new DemoPasswordRecoveryRunner(recoveryService, env, context);

        assertThatThrownBy(() -> runner.run(new DefaultApplicationArguments()))
                .isInstanceOf(IllegalArgumentException.class)
                .hasMessageContaining("restricted exclusively");

        verifyNoInteractions(userAccountRepository, auditLogRepository);
    }

    @Test
    void updatesAllowedDemoAccountWhenExplicitlyConfirmed() {
        UserAccount gig = new UserAccount(
                DemoPasswordRecoveryService.DEMO_GIG_EMAIL,
                passwordEncoder.encode("OldRandom#111"),
                "Kabir Demo");
        when(userAccountRepository.findByEmail(DemoPasswordRecoveryService.DEMO_GIG_EMAIL))
                .thenReturn(Optional.of(gig));
        when(userAccountRepository.saveAndFlush(any(UserAccount.class)))
                .thenAnswer(inv -> inv.getArgument(0));

        MockEnvironment env = new MockEnvironment()
                .withProperty("taxsphere.demo-recovery.confirm", "true")
                .withProperty("taxsphere.demo-recovery.emails", DemoPasswordRecoveryService.DEMO_GIG_EMAIL)
                .withProperty("taxsphere.demo-recovery.gig-password", "NewConfirmed#2026")
                .withProperty("taxsphere.demo-recovery.exit-on-complete", "false");

        DemoPasswordRecoveryRunner runner = new DemoPasswordRecoveryRunner(recoveryService, env, context);
        runner.run(new DefaultApplicationArguments());

        assertThat(passwordEncoder.matches("NewConfirmed#2026", gig.getPasswordHash())).isTrue();
    }
}
