package com.taxsphere.ai;

import com.taxsphere.rulesengine.EngineModels;
import com.taxsphere.security.AuthenticatedUser;
import jakarta.validation.Valid;
import org.springframework.http.ResponseEntity;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.*;

import java.util.UUID;

/**
 * Authenticated local-Ollama explanation endpoints layered strictly on top of deterministic
 * {@link com.taxsphere.rulesengine.TaxCalculationService} outputs and {@code AI_FINANCIAL_CONTEXT} consent.
 */
@RestController
@RequestMapping("/api/v1")
public class TaxExplanationController {

    private final TaxExplanationService service;

    public TaxExplanationController(TaxExplanationService service) {
        this.service = service;
    }

    @GetMapping("/ai/status")
    public ResponseEntity<AiStatusResponse> status(
            @AuthenticationPrincipal AuthenticatedUser principal) {
        return ResponseEntity.ok(service.getStatus(principal));
    }

    @PostMapping("/ai/explanations/individual")
    public ResponseEntity<AiExplanationResponse<EngineModels.IndividualEngineOutput>> explainIndividual(
            @AuthenticationPrincipal AuthenticatedUser principal,
            @RequestBody @Valid AiExplanationRequest request) {
        return ResponseEntity.ok(service.explainIndividual(principal, request));
    }

    @PostMapping("/ai/explanations/gig")
    public ResponseEntity<AiExplanationResponse<EngineModels.GigEngineOutput>> explainGig(
            @AuthenticationPrincipal AuthenticatedUser principal,
            @RequestBody @Valid AiExplanationRequest request) {
        return ResponseEntity.ok(service.explainGig(principal, request));
    }

    @PostMapping("/organizations/{organizationId}/ai/explanations/corporate")
    public ResponseEntity<AiExplanationResponse<EngineModels.CorporateEngineOutput>> explainCorporate(
            @AuthenticationPrincipal AuthenticatedUser principal,
            @PathVariable UUID organizationId,
            @RequestBody @Valid AiExplanationRequest request) {
        return ResponseEntity.ok(service.explainCorporate(principal, organizationId, request));
    }
}
