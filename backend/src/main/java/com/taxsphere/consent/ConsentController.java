package com.taxsphere.consent;

import com.taxsphere.security.AuthenticatedUser;
import jakarta.validation.Valid;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.*;

import java.util.List;
import java.util.UUID;

/**
 * Purpose-specific consent management endpoints for user-owned and organization-scoped processing.
 */
@RestController
@RequestMapping("/api/v1")
public class ConsentController {

    private final ConsentService consentService;

    public ConsentController(ConsentService consentService) {
        this.consentService = consentService;
    }

    @PostMapping("/consents/me")
    public ResponseEntity<ConsentResponse> grantMyConsent(
            @AuthenticationPrincipal AuthenticatedUser principal,
            @RequestBody @Valid GrantConsentRequest request) {
        ConsentService.GrantResult result = consentService.grantUserConsent(principal, request);
        HttpStatus status = result.changed() ? HttpStatus.CREATED : HttpStatus.OK;
        return ResponseEntity.status(status).body(result.consent());
    }

    @GetMapping("/consents/me")
    public ResponseEntity<List<ConsentResponse>> listMyConsents(
            @AuthenticationPrincipal AuthenticatedUser principal) {
        return ResponseEntity.ok(consentService.listUserConsents(principal));
    }

    @GetMapping("/consents/me/{purpose}")
    public ResponseEntity<ConsentResponse> getMyConsent(
            @AuthenticationPrincipal AuthenticatedUser principal,
            @PathVariable ConsentPurpose purpose) {
        return ResponseEntity.ok(consentService.getUserConsent(principal, purpose));
    }

    @PostMapping("/consents/me/revoke")
    public ResponseEntity<ConsentResponse> revokeMyConsent(
            @AuthenticationPrincipal AuthenticatedUser principal,
            @RequestBody @Valid RevokeConsentRequest request) {
        return ResponseEntity.ok(consentService.revokeUserConsent(principal, request));
    }

    @PostMapping("/organizations/{organizationId}/consents")
    public ResponseEntity<ConsentResponse> grantOrganizationConsent(
            @AuthenticationPrincipal AuthenticatedUser principal,
            @PathVariable UUID organizationId,
            @RequestBody @Valid GrantConsentRequest request) {
        ConsentService.GrantResult result = consentService.grantOrganizationConsent(principal, organizationId, request);
        HttpStatus status = result.changed() ? HttpStatus.CREATED : HttpStatus.OK;
        return ResponseEntity.status(status).body(result.consent());
    }

    @GetMapping("/organizations/{organizationId}/consents")
    public ResponseEntity<List<ConsentResponse>> listOrganizationConsents(
            @AuthenticationPrincipal AuthenticatedUser principal,
            @PathVariable UUID organizationId) {
        return ResponseEntity.ok(consentService.listOrganizationConsents(principal, organizationId));
    }

    @GetMapping("/organizations/{organizationId}/consents/{purpose}")
    public ResponseEntity<ConsentResponse> getOrganizationConsent(
            @AuthenticationPrincipal AuthenticatedUser principal,
            @PathVariable UUID organizationId,
            @PathVariable ConsentPurpose purpose) {
        return ResponseEntity.ok(consentService.getOrganizationConsent(principal, organizationId, purpose));
    }

    @PostMapping("/organizations/{organizationId}/consents/revoke")
    public ResponseEntity<ConsentResponse> revokeOrganizationConsent(
            @AuthenticationPrincipal AuthenticatedUser principal,
            @PathVariable UUID organizationId,
            @RequestBody @Valid RevokeConsentRequest request) {
        return ResponseEntity.ok(consentService.revokeOrganizationConsent(principal, organizationId, request));
    }
}
