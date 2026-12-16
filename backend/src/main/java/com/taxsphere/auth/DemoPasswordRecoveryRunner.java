package com.taxsphere.auth;

import com.taxsphere.user.UserAccount;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.boot.ApplicationArguments;
import org.springframework.boot.ApplicationRunner;
import org.springframework.boot.SpringApplication;
import org.springframework.context.ConfigurableApplicationContext;
import org.springframework.context.annotation.Profile;
import org.springframework.core.env.Environment;
import org.springframework.stereotype.Component;

import java.util.*;

/**
 * Explicit opt-in CLI runner (activated ONLY under Spring profile {@code demo-password-reset})
 * to reset passwords for existing synthetic demo accounts without deleting users or financial data.
 */
@Component
@Profile("demo-password-reset")
public class DemoPasswordRecoveryRunner implements ApplicationRunner {

    private static final Logger log = LoggerFactory.getLogger(DemoPasswordRecoveryRunner.class);

    private final DemoPasswordRecoveryService recoveryService;
    private final Environment environment;
    private final ConfigurableApplicationContext context;

    public DemoPasswordRecoveryRunner(
            DemoPasswordRecoveryService recoveryService,
            Environment environment,
            ConfigurableApplicationContext context) {
        this.recoveryService = recoveryService;
        this.environment = environment;
        this.context = context;
    }

    @Override
    public void run(ApplicationArguments args) {
        boolean confirmed = Boolean.parseBoolean(
                environment.getProperty("taxsphere.demo-recovery.confirm",
                        System.getenv().getOrDefault("TAXSPHERE_DEMO_RECOVERY_CONFIRM", "false")));

        List<String> requestedEmails = resolveTargetEmails();
        Map<String, String> passwordsByEmail = resolvePasswordsForEmails(requestedEmails);

        List<DemoPasswordRecoveryService.RecoveryOutcome> outcomes =
                recoveryService.recoverConfiguredAccounts(confirmed, passwordsByEmail);

        for (DemoPasswordRecoveryService.RecoveryOutcome outcome : outcomes) {
            log.info("Demo recovery result email={} status={}", outcome.email(), outcome.status());
        }

        boolean exitOnComplete = Boolean.parseBoolean(
                environment.getProperty("taxsphere.demo-recovery.exit-on-complete", "true"));
        if (exitOnComplete) {
            SpringApplication.exit(context, () -> 0);
        }
    }

    private List<String> resolveTargetEmails() {
        String rawList = environment.getProperty(
                "taxsphere.demo-recovery.emails",
                System.getenv().getOrDefault("TAXSPHERE_DEMO_RECOVERY_EMAILS", ""));
        if (rawList == null || rawList.isBlank()) {
            return DemoPasswordRecoveryService.ALLOWED_DEMO_EMAILS;
        }
        List<String> targets = new ArrayList<>();
        for (String token : rawList.split(",")) {
            String normalized = UserAccount.normalizeEmail(token);
            if (normalized != null && !normalized.isEmpty()) {
                targets.add(normalized);
            }
        }
        return targets;
    }

    private Map<String, String> resolvePasswordsForEmails(List<String> targetEmails) {
        String shared = readSecretPropOrEnv("taxsphere.demo-recovery.password", "TAXSPHERE_DEMO_PASSWORD");
        Map<String, String> resolved = new LinkedHashMap<>();
        for (String email : targetEmails) {
            String specific = switch (email) {
                case DemoPasswordRecoveryService.DEMO_INDIVIDUAL_EMAIL ->
                        readSecretPropOrEnv("taxsphere.demo-recovery.individual-password", "TAXSPHERE_DEMO_INDIVIDUAL_PASSWORD");
                case DemoPasswordRecoveryService.DEMO_GIG_EMAIL ->
                        readSecretPropOrEnv("taxsphere.demo-recovery.gig-password", "TAXSPHERE_DEMO_GIG_PASSWORD");
                case DemoPasswordRecoveryService.DEMO_CORPORATE_EMAIL ->
                        readSecretPropOrEnv("taxsphere.demo-recovery.corporate-password", "TAXSPHERE_DEMO_CORP_PASSWORD");
                default -> null;
            };
            String password = specific != null && !specific.isBlank() ? specific : shared;
            if (password != null && !password.isBlank()) {
                resolved.put(email, password);
            } else if (!DemoPasswordRecoveryService.isAllowedDemoEmail(email)) {
                // Pass invalid non-demo target through so service rejects cleanly before touching DB
                resolved.put(email, "placeholder-for-allowlist-rejection");
            }
        }
        return resolved;
    }

    private String readSecretPropOrEnv(String propKey, String envKey) {
        String prop = environment.getProperty(propKey);
        if (prop != null && !prop.isBlank()) {
            return prop;
        }
        return System.getenv(envKey);
    }
}
