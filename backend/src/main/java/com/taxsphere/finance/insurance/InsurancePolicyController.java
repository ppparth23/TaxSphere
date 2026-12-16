package com.taxsphere.finance.insurance;

import com.taxsphere.finance.PagedResponse;
import com.taxsphere.security.AuthenticatedUser;
import jakarta.validation.Valid;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.*;

import java.util.UUID;

@RestController
@RequestMapping("/api/v1/insurance")
public class InsurancePolicyController {

    private final InsurancePolicyService service;

    public InsurancePolicyController(InsurancePolicyService service) {
        this.service = service;
    }

    @GetMapping
    public ResponseEntity<PagedResponse<InsurancePolicyResponse>> list(
            @AuthenticationPrincipal AuthenticatedUser principal,
            @RequestParam(required = false) String category,
            @RequestParam(defaultValue = "0") int page,
            @RequestParam(defaultValue = "20") int size) {
        return ResponseEntity.ok(service.list(principal, category, page, size));
    }

    @GetMapping("/{id}")
    public ResponseEntity<InsurancePolicyResponse> get(
            @AuthenticationPrincipal AuthenticatedUser principal,
            @PathVariable UUID id) {
        return ResponseEntity.ok(service.get(principal, id));
    }

    @PostMapping
    public ResponseEntity<InsurancePolicyResponse> create(
            @AuthenticationPrincipal AuthenticatedUser principal,
            @RequestBody @Valid InsurancePolicyRequest request) {
        return ResponseEntity.status(HttpStatus.CREATED).body(service.create(principal, request));
    }

    @PutMapping("/{id}")
    public ResponseEntity<InsurancePolicyResponse> update(
            @AuthenticationPrincipal AuthenticatedUser principal,
            @PathVariable UUID id,
            @RequestBody @Valid InsurancePolicyRequest request) {
        return ResponseEntity.ok(service.update(principal, id, request));
    }

    @DeleteMapping("/{id}")
    public ResponseEntity<Void> delete(
            @AuthenticationPrincipal AuthenticatedUser principal,
            @PathVariable UUID id) {
        service.delete(principal, id);
        return ResponseEntity.noContent().build();
    }
}
