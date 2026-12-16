package com.taxsphere.gig;

import com.fasterxml.jackson.databind.ObjectMapper;
import com.taxsphere.platform.AccessBoundaryService;
import com.taxsphere.platform.AlertSeverity;
import com.taxsphere.platform.PlatformAlertService;
import jakarta.validation.ConstraintViolation;
import jakarta.validation.Valid;
import jakarta.validation.Validator;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.security.core.Authentication;
import org.springframework.web.bind.annotation.*;

import java.util.List;
import java.util.Map;
import java.util.Set;

@RestController
@RequestMapping("/api/v1/gig")
public class GigAutopilotController {

    private final GigAutopilotService gigAutopilotService;
    private final HmacSignatureVerifier hmacVerifier;
    private final ObjectMapper objectMapper;
    private final Validator validator;
    private final PlatformAlertService alertService;
    private final AccessBoundaryService accessBoundary;

    public GigAutopilotController(
            GigAutopilotService gigAutopilotService,
            HmacSignatureVerifier hmacVerifier,
            ObjectMapper objectMapper,
            Validator validator,
            PlatformAlertService alertService,
            AccessBoundaryService accessBoundary) {
        this.gigAutopilotService = gigAutopilotService;
        this.hmacVerifier = hmacVerifier;
        this.objectMapper = objectMapper;
        this.validator = validator;
        this.alertService = alertService;
        this.accessBoundary = accessBoundary;
    }

    /**
     * C1-C3: Production payout webhook endpoint with HMAC-SHA256 verification,
     * optional timestamp replay guard, and explicit Jakarta Bean Validation.
     */
    @PostMapping("/webhooks/payout")
    public ResponseEntity<?> handleSignedPayoutWebhook(
            @RequestHeader(value = "X-TaxSphere-Signature", required = false) String signature,
            @RequestHeader(value = "X-TaxSphere-Timestamp", required = false) String timestamp,
            @RequestBody String rawPayload) throws Exception {

        if (!hmacVerifier.isTimestampFresh(timestamp)) {
            alertService.raiseAlert("GIG", "WEBHOOK_GATEWAY", AlertSeverity.HIGH, "WEBHOOK_REPLAY_REJECTED",
                    "Rejected stale webhook timestamp: " + timestamp, timestamp);
            return ResponseEntity.status(HttpStatus.UNAUTHORIZED)
                    .body(Map.of("error", "Stale or invalid X-TaxSphere-Timestamp header"));
        }
        if (!hmacVerifier.isValid(rawPayload, signature)) {
            alertService.raiseAlert("GIG", "WEBHOOK_GATEWAY", AlertSeverity.HIGH, "WEBHOOK_HMAC_INVALID",
                    "Rejected payout webhook with invalid HMAC-SHA256 signature.", null);
            return ResponseEntity.status(HttpStatus.UNAUTHORIZED)
                    .body(Map.of("error", "Invalid or missing X-TaxSphere-Signature HMAC header"));
        }

        PayoutWebhookEvent event = objectMapper.readValue(rawPayload, PayoutWebhookEvent.class);
        Set<ConstraintViolation<PayoutWebhookEvent>> violations = validator.validate(event);
        if (!violations.isEmpty()) {
            List<String> errors = violations.stream()
                    .map(v -> v.getPropertyPath() + ": " + v.getMessage())
                    .toList();
            return ResponseEntity.badRequest().body(Map.of("error", "VALIDATION_FAILED", "details", errors));
        }
        return ResponseEntity.ok(gigAutopilotService.processPayoutWebhook(event));
    }

    @PostMapping("/webhooks/payout/simulate")
    public ResponseEntity<Map<String, Object>> simulatePayoutWebhook(
            @RequestBody @Valid PayoutWebhookEvent event,
            Authentication auth) {
        accessBoundary.assertTenantAccess(auth, event.userId());
        return ResponseEntity.ok(gigAutopilotService.processPayoutWebhook(event));
    }

    @GetMapping("/wallet/{userId}")
    public ResponseEntity<Map<String, Object>> getWallet(
            @PathVariable String userId,
            @RequestParam(required = false) String financialYear,
            Authentication auth) {
        accessBoundary.assertTenantAccess(auth, userId);
        return ResponseEntity.ok(gigAutopilotService.getWalletSummary(userId, financialYear));
    }

    @PostMapping("/wallet/{userId}/pay-advance-tax")
    public ResponseEntity<Map<String, Object>> payAdvanceTax(
            @PathVariable String userId,
            @RequestBody @Valid AdvanceTaxPaymentRequest request,
            Authentication auth) {
        accessBoundary.assertTenantAccess(auth, userId);
        return ResponseEntity.ok(gigAutopilotService.remitAdvanceTax(userId, request));
    }

    @GetMapping("/deadlines")
    public ResponseEntity<List<Map<String, Object>>> getDeadlines() {
        return ResponseEntity.ok(gigAutopilotService.getDynamicQuarterlyDeadlines(null));
    }
}
