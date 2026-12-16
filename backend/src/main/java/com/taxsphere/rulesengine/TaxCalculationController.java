package com.taxsphere.rulesengine;

import com.taxsphere.security.AuthenticatedUser;
import jakarta.validation.Valid;
import org.springframework.http.ResponseEntity;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.*;

import java.util.UUID;

/**
 * Authenticated deterministic tax calculation endpoints backed by {@link TaxRulesEngine}.
 */
@RestController
@RequestMapping("/api/v1")
public class TaxCalculationController {

    private final TaxCalculationService calculationService;

    public TaxCalculationController(TaxCalculationService calculationService) {
        this.calculationService = calculationService;
    }

    @PostMapping("/calculations/individual")
    public ResponseEntity<CalculationEnvelope<EngineModels.IndividualEngineOutput>> calculateIndividual(
            @AuthenticationPrincipal AuthenticatedUser principal,
            @RequestBody @Valid CalculationRequest request) {
        return ResponseEntity.ok(calculationService.calculateIndividual(principal, request.financialYear()));
    }

    @PostMapping("/calculations/gig")
    public ResponseEntity<CalculationEnvelope<EngineModels.GigEngineOutput>> calculateGig(
            @AuthenticationPrincipal AuthenticatedUser principal,
            @RequestBody @Valid CalculationRequest request) {
        return ResponseEntity.ok(calculationService.calculateGig(principal, request.financialYear()));
    }

    @PostMapping("/organizations/{organizationId}/calculations/corporate")
    public ResponseEntity<CalculationEnvelope<EngineModels.CorporateEngineOutput>> calculateCorporate(
            @AuthenticationPrincipal AuthenticatedUser principal,
            @PathVariable UUID organizationId,
            @RequestBody @Valid CalculationRequest request) {
        return ResponseEntity.ok(
                calculationService.calculateCorporate(principal, organizationId, request.financialYear()));
    }
}
