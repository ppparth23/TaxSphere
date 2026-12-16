package com.taxsphere.audit;

import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.ArgumentCaptor;
import org.mockito.InjectMocks;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;

import java.util.List;
import java.util.Map;
import java.util.UUID;

import static org.assertj.core.api.Assertions.assertThat;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;

@ExtendWith(MockitoExtension.class)
class AuditLogServiceTest {

    @Mock
    private AuditLogRepository auditLogRepository;

    @InjectMocks
    private AuditLogService auditLogService;

    @Test
    void recordSanitizesSensitiveKeysInJsonbMetadataAndNestedStructures() {
        UUID actorId = UUID.randomUUID();
        UUID orgId = UUID.randomUUID();
        when(auditLogRepository.save(any(AuditLog.class))).thenAnswer(inv -> inv.getArgument(0));

        Map<String, Object> metadata = Map.of(
                "purpose", "CORPORATE_RECONCILIATION",
                "password", "plain-pass",
                "accessToken", "jwt-abc",
                "gstin", "29ABCDE1234F1Z5",
                "nested", Map.of(
                        "panNumber", "ABCDE1234F",
                        "annualSalary", 1800000,
                        "policyVersion", "v2"
                ),
                "items", List.of(
                        Map.of("bankAccount", "123456", "safeField", "ok")
                )
        );

        AuditLog saved = auditLogService.record(
                actorId,
                orgId,
                "CONSENT_GRANTED",
                "CONSENT",
                UUID.randomUUID().toString(),
                AuditOutcome.SUCCESS,
                metadata
        );

        ArgumentCaptor<AuditLog> captor = ArgumentCaptor.forClass(AuditLog.class);
        verify(auditLogRepository).save(captor.capture());

        AuditLog recorded = captor.getValue();
        assertThat(recorded.getActorUserId()).isEqualTo(actorId);
        assertThat(recorded.getOrganizationId()).isEqualTo(orgId);
        assertThat(recorded.getAction()).isEqualTo("CONSENT_GRANTED");
        assertThat(recorded.getOutcome()).isEqualTo(AuditOutcome.SUCCESS);

        Map<String, Object> clean = saved.getMetadata();
        assertThat(clean.get("purpose")).isEqualTo("CORPORATE_RECONCILIATION");
        assertThat(clean.get("password")).isEqualTo("[REDACTED]");
        assertThat(clean.get("accessToken")).isEqualTo("[REDACTED]");
        assertThat(clean.get("gstin")).isEqualTo("[REDACTED]");

        @SuppressWarnings("unchecked")
        Map<String, Object> nested = (Map<String, Object>) clean.get("nested");
        assertThat(nested.get("panNumber")).isEqualTo("[REDACTED]");
        assertThat(nested.get("annualSalary")).isEqualTo("[REDACTED]");
        assertThat(nested.get("policyVersion")).isEqualTo("v2");

        @SuppressWarnings("unchecked")
        List<Map<String, Object>> items = (List<Map<String, Object>>) clean.get("items");
        assertThat(items.get(0).get("bankAccount")).isEqualTo("[REDACTED]");
        assertThat(items.get(0).get("safeField")).isEqualTo("ok");
    }
}
