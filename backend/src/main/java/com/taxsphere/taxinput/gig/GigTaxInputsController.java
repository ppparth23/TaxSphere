package com.taxsphere.taxinput.gig;

import com.taxsphere.finance.PagedResponse;
import com.taxsphere.security.AuthenticatedUser;
import jakarta.validation.Valid;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.*;

import java.util.UUID;

@RestController
@RequestMapping("/api/v1/tax-inputs/gig")
public class GigTaxInputsController {

    private final GigTaxInputsService service;

    public GigTaxInputsController(GigTaxInputsService service) {
        this.service = service;
    }

    @GetMapping("/profile")
    public ResponseEntity<GigProfileResponse> getProfile(
            @AuthenticationPrincipal AuthenticatedUser principal,
            @RequestParam String financialYear) {
        return ResponseEntity.ok(service.getProfile(principal, financialYear));
    }

    @PutMapping("/profile")
    public ResponseEntity<GigProfileResponse> upsertProfile(
            @AuthenticationPrincipal AuthenticatedUser principal,
            @RequestBody @Valid GigProfileRequest request) {
        return ResponseEntity.ok(service.upsertProfile(principal, request));
    }

    @GetMapping("/streams")
    public ResponseEntity<PagedResponse<GigIncomeStreamResponse>> listStreams(
            @AuthenticationPrincipal AuthenticatedUser principal,
            @RequestParam String financialYear,
            @RequestParam(defaultValue = "0") int page,
            @RequestParam(defaultValue = "20") int size) {
        return ResponseEntity.ok(service.listStreams(principal, financialYear, page, size));
    }

    @PostMapping("/streams")
    public ResponseEntity<GigIncomeStreamResponse> createStream(
            @AuthenticationPrincipal AuthenticatedUser principal,
            @RequestBody @Valid GigIncomeStreamRequest request) {
        return ResponseEntity.status(HttpStatus.CREATED).body(service.createStream(principal, request));
    }

    @PutMapping("/streams/{id}")
    public ResponseEntity<GigIncomeStreamResponse> updateStream(
            @AuthenticationPrincipal AuthenticatedUser principal,
            @PathVariable UUID id,
            @RequestBody @Valid GigIncomeStreamRequest request) {
        return ResponseEntity.ok(service.updateStream(principal, id, request));
    }

    @DeleteMapping("/streams/{id}")
    public ResponseEntity<Void> deleteStream(
            @AuthenticationPrincipal AuthenticatedUser principal,
            @PathVariable UUID id) {
        service.deleteStream(principal, id);
        return ResponseEntity.noContent().build();
    }

    @GetMapping("/expenses")
    public ResponseEntity<PagedResponse<GigExpenseResponse>> listExpenses(
            @AuthenticationPrincipal AuthenticatedUser principal,
            @RequestParam String financialYear,
            @RequestParam(defaultValue = "0") int page,
            @RequestParam(defaultValue = "20") int size) {
        return ResponseEntity.ok(service.listExpenses(principal, financialYear, page, size));
    }

    @PostMapping("/expenses")
    public ResponseEntity<GigExpenseResponse> createExpense(
            @AuthenticationPrincipal AuthenticatedUser principal,
            @RequestBody @Valid GigExpenseRequest request) {
        return ResponseEntity.status(HttpStatus.CREATED).body(service.createExpense(principal, request));
    }

    @PutMapping("/expenses/{id}")
    public ResponseEntity<GigExpenseResponse> updateExpense(
            @AuthenticationPrincipal AuthenticatedUser principal,
            @PathVariable UUID id,
            @RequestBody @Valid GigExpenseRequest request) {
        return ResponseEntity.ok(service.updateExpense(principal, id, request));
    }

    @DeleteMapping("/expenses/{id}")
    public ResponseEntity<Void> deleteExpense(
            @AuthenticationPrincipal AuthenticatedUser principal,
            @PathVariable UUID id) {
        service.deleteExpense(principal, id);
        return ResponseEntity.noContent().build();
    }
}
