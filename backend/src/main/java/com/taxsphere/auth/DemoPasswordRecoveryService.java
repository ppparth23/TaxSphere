package com.taxsphere.auth;

import com.taxsphere.audit.AuditLogService;
import com.taxsphere.audit.AuditOutcome;
import com.taxsphere.user.UserAccount;
import com.taxsphere.user.UserAccountRepository;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.util.*;

/**
 * Local, opt-in password recovery strictly restricted to the known synthetic demo accounts.
 * Never creates or deletes users, never touches financial records or non-demo accounts,
 * and never logs passwords, hashes, or tokens.
 */
@Service
public class DemoPasswordRecoveryService {

    private static final Logger log = LoggerFactory.getLogger(DemoPasswordRecoveryService.class);

    public static final String DEMO_INDIVIDUAL_EMAIL = "aarav.demo@taxsphere.local";
    public static final String DEMO_GIG_EMAIL = "kabir.demo@taxsphere.local";
    public static final String DEMO_CORPORATE_EMAIL = "cfo.demo@synthetic-corp.local";

    public static final List<String> ALLOWED_DEMO_EMAILS = List.of(
            DEMO_INDIVIDUAL_EMAIL,
            DEMO_GIG_EMAIL,
            DEMO_CORPORATE_EMAIL
    );

    private static final Set<String> ALLOWED_SET = Set.copyOf(ALLOWED_DEMO_EMAILS);

    public enum RecoveryStatus {
        UPDATED,
        NOT_FOUND_SKIPPED
    }

    public record RecoveryOutcome(String email, RecoveryStatus status) {
    }

    private final UserAccountRepository userAccountRepository;
    private final PasswordEncoder passwordEncoder;
    private final AuditLogService auditLogService;

    public DemoPasswordRecoveryService(
            UserAccountRepository userAccountRepository,
            PasswordEncoder passwordEncoder,
            AuditLogService auditLogService) {
        this.userAccountRepository = userAccountRepository;
        this.passwordEncoder = passwordEncoder;
        this.auditLogService = auditLogService;
    }

    public static boolean isAllowedDemoEmail(String rawEmail) {
        String normalized = UserAccount.normalizeEmail(rawEmail);
        return normalized != null && ALLOWED_SET.contains(normalized);
    }

    @Transactional
    public List<RecoveryOutcome> recoverConfiguredAccounts(
            boolean confirmed,
            Map<String, String> newPasswordsByEmail) {
        if (!confirmed) {
            throw new IllegalStateException(
                    "Explicit opt-in required: set TAXSPHERE_DEMO_RECOVERY_CONFIRM=true.");
        }
        if (newPasswordsByEmail == null || newPasswordsByEmail.isEmpty()) {
            throw new IllegalArgumentException(
                    "At least one demo account replacement password must be supplied via environment variables.");
        }

        // Validate every target email & password strength before writing any database changes
        Map<String, String> validatedTargets = new LinkedHashMap<>();
        for (Map.Entry<String, String> entry : newPasswordsByEmail.entrySet()) {
            String normalized = UserAccount.normalizeEmail(entry.getKey());
            if (normalized == null || !ALLOWED_SET.contains(normalized)) {
                throw new IllegalArgumentException(
                        "Password recovery is restricted exclusively to the known synthetic demo accounts.");
            }
            validatePassword(entry.getValue());
            validatedTargets.put(normalized, entry.getValue());
        }

        List<RecoveryOutcome> outcomes = new ArrayList<>();
        for (Map.Entry<String, String> target : validatedTargets.entrySet()) {
            outcomes.add(recoverSingleValidatedAccount(target.getKey(), target.getValue()));
        }
        return outcomes;
    }

    @Transactional
    public RecoveryOutcome recoverDemoPassword(String rawEmail, String rawNewPassword) {
        String normalized = UserAccount.normalizeEmail(rawEmail);
        if (normalized == null || !ALLOWED_SET.contains(normalized)) {
            throw new IllegalArgumentException(
                    "Password recovery is restricted exclusively to the known synthetic demo accounts.");
        }
        validatePassword(rawNewPassword);
        return recoverSingleValidatedAccount(normalized, rawNewPassword);
    }

    private RecoveryOutcome recoverSingleValidatedAccount(String normalizedEmail, String rawNewPassword) {
        Optional<UserAccount> existing = userAccountRepository.findByEmail(normalizedEmail);
        if (existing.isEmpty()) {
            log.info("Demo password recovery skipped missing demo account email={}", normalizedEmail);
            return new RecoveryOutcome(normalizedEmail, RecoveryStatus.NOT_FOUND_SKIPPED);
        }

        UserAccount account = existing.get();
        account.updatePasswordHash(passwordEncoder.encode(rawNewPassword));
        userAccountRepository.saveAndFlush(account);

        auditLogService.record(
                account.getId(),
                null,
                "DEMO_PASSWORD_RECOVERED",
                "USER_ACCOUNT",
                account.getId().toString(),
                AuditOutcome.SUCCESS,
                Map.of(
                        "email", normalizedEmail,
                        "channel", "local-demo-recovery"
                )
        );
        log.info("Demo password recovered for synthetic demo account email={} userId={}",
                normalizedEmail, account.getId());
        return new RecoveryOutcome(normalizedEmail, RecoveryStatus.UPDATED);
    }

    private static void validatePassword(String rawPassword) {
        if (rawPassword == null || rawPassword.length() < 8 || rawPassword.length() > 128) {
            throw new IllegalArgumentException(
                    "Replacement demo password must be between 8 and 128 characters.");
        }
    }
}
