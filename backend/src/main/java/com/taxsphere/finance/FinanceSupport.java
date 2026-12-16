package com.taxsphere.finance;

import com.taxsphere.auth.AccountInactiveException;
import com.taxsphere.security.AuthenticatedUser;
import com.taxsphere.user.AccountStatus;
import com.taxsphere.user.UserAccount;
import com.taxsphere.user.UserAccountRepository;
import org.springframework.data.domain.PageRequest;
import org.springframework.data.domain.Pageable;
import org.springframework.data.domain.Sort;
import org.springframework.security.access.AccessDeniedException;
import org.springframework.stereotype.Component;

import java.util.Arrays;
import java.util.Locale;
import java.util.UUID;
import java.util.function.Function;

/**
 * Shared authentication, bounded pagination, and string/enum normalization helpers
 * for personal finance services.
 */
@Component
public class FinanceSupport {

    public static final int DEFAULT_PAGE_SIZE = 20;
    public static final int MAX_PAGE_SIZE = 100;

    private final UserAccountRepository userAccountRepository;

    public FinanceSupport(UserAccountRepository userAccountRepository) {
        this.userAccountRepository = userAccountRepository;
    }

    public UserAccount requireActiveUser(AuthenticatedUser principal) {
        if (principal == null || principal.userId() == null) {
            throw new AccessDeniedException("Authentication is required.");
        }
        UserAccount user = userAccountRepository.findById(principal.userId())
                .orElseThrow(() -> new AccessDeniedException("Authenticated user account was not found."));
        if (user.getStatus() != AccountStatus.ACTIVE) {
            throw new AccountInactiveException("User account is not active.");
        }
        return user;
    }

    public UserAccount requireActiveUserForUpdate(AuthenticatedUser principal) {
        if (principal == null || principal.userId() == null) {
            throw new AccessDeniedException("Authentication is required.");
        }
        UserAccount user = userAccountRepository.findByIdForUpdate(principal.userId())
                .orElseThrow(() -> new AccessDeniedException("Authenticated user account was not found."));
        if (user.getStatus() != AccountStatus.ACTIVE) {
            throw new AccountInactiveException("User account is not active.");
        }
        return user;
    }

    public static String requireValidFinancialYear(String raw) {
        String normalized = normalizeText(raw);
        if (normalized == null || !normalized.matches("^FY [0-9]{4}-[0-9]{2}$")) {
            throw new IllegalArgumentException(
                    "Financial year must be explicit in format 'FY YYYY-YY' (for example, 'FY 2025-26').");
        }
        int startYear = Integer.parseInt(normalized.substring(3, 7));
        int endSuffix = Integer.parseInt(normalized.substring(8, 10));
        if ((startYear + 1) % 100 != endSuffix) {
            throw new IllegalArgumentException(
                    "Invalid financial year range '" + normalized + "'. Expected consecutive years such as 'FY 2025-26'.");
        }
        return normalized;
    }

    public Pageable pageRequest(int page, int size, Sort sort) {
        if (page < 0) {
            throw new IllegalArgumentException("Page index must be 0 or greater.");
        }
        int effectiveSize = size <= 0 ? DEFAULT_PAGE_SIZE : Math.min(size, MAX_PAGE_SIZE);
        return PageRequest.of(page, effectiveSize, sort);
    }

    public static String normalizeText(String raw) {
        if (raw == null) {
            return null;
        }
        String trimmed = raw.trim();
        return trimmed.isEmpty() ? null : trimmed;
    }

    /**
     * Parses either canonical enum name or frontend display label (case-insensitive).
     */
    public static <E extends Enum<E>> E parseEnum(
            Class<E> enumType,
            String raw,
            Function<E, String> labelFn,
            String fieldName) {
        if (raw == null || raw.isBlank()) {
            return null;
        }
        String candidate = raw.trim();
        for (E constant : enumType.getEnumConstants()) {
            if (constant.name().equalsIgnoreCase(candidate)
                    || labelFn.apply(constant).equalsIgnoreCase(candidate)) {
                return constant;
            }
        }
        String allowed = Arrays.stream(enumType.getEnumConstants())
                .map(Enum::name)
                .reduce((a, b) -> a + ", " + b)
                .orElse("");
        throw new IllegalArgumentException(
                "Invalid " + fieldName + " '" + raw + "'. Allowed values: " + allowed + ".");
    }

    public static String normalizeKey(UUID userId, String actionTarget) {
        return userId.toString().toLowerCase(Locale.ROOT) + ":" + actionTarget;
    }
}
