package com.taxsphere.audit;

import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Propagation;
import org.springframework.transaction.annotation.Transactional;

import java.util.*;

/**
 * Transactional audit logging service that participates in the caller's transaction
 * and redacts sensitive keys from JSONB metadata.
 */
@Service
public class AuditLogService {

    private static final Set<String> SENSITIVE_KEY_FRAGMENTS = Set.of(
            "password",
            "token",
            "secret",
            "authorization",
            "hash",
            "pan",
            "salary",
            "income",
            "amount",
            "gstin",
            "bank"
    );

    private final AuditLogRepository auditLogRepository;

    public AuditLogService(AuditLogRepository auditLogRepository) {
        this.auditLogRepository = auditLogRepository;
    }

    @Transactional(propagation = Propagation.REQUIRED)
    public AuditLog record(
            UUID actorUserId,
            UUID organizationId,
            String action,
            String targetType,
            String targetId,
            AuditOutcome outcome,
            Map<String, Object> metadata) {
        Map<String, Object> sanitized = sanitizeMap(metadata);
        AuditLog entry = new AuditLog(
                actorUserId,
                organizationId,
                action,
                targetType,
                targetId,
                outcome,
                sanitized
        );
        return auditLogRepository.save(entry);
    }

    static Map<String, Object> sanitizeMap(Map<String, Object> source) {
        if (source == null || source.isEmpty()) {
            return new LinkedHashMap<>();
        }
        Map<String, Object> clean = new LinkedHashMap<>();
        for (Map.Entry<String, Object> entry : source.entrySet()) {
            String key = entry.getKey();
            if (key == null) {
                continue;
            }
            if (isSensitiveKey(key)) {
                clean.put(key, "[REDACTED]");
            } else {
                clean.put(key, sanitizeValue(entry.getValue()));
            }
        }
        return clean;
    }

    @SuppressWarnings("unchecked")
    private static Object sanitizeValue(Object value) {
        if (value instanceof Map<?, ?> nestedMap) {
            Map<String, Object> typed = new LinkedHashMap<>();
            for (Map.Entry<?, ?> e : nestedMap.entrySet()) {
                if (e.getKey() != null) {
                    typed.put(String.valueOf(e.getKey()), e.getValue());
                }
            }
            return sanitizeMap(typed);
        }
        if (value instanceof Collection<?> list) {
            return list.stream().map(AuditLogService::sanitizeValue).toList();
        }
        return value;
    }

    private static boolean isSensitiveKey(String key) {
        String lower = key.toLowerCase(Locale.ROOT);
        for (String fragment : SENSITIVE_KEY_FRAGMENTS) {
            if (lower.contains(fragment)) {
                return true;
            }
        }
        return false;
    }
}
