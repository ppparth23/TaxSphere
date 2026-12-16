package com.taxsphere.finance.investment;

import com.taxsphere.finance.PagedResponse;
import com.taxsphere.security.AuthenticatedUser;
import jakarta.validation.Valid;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.*;

import java.util.UUID;

@RestController
@RequestMapping("/api/v1/investments")
public class InvestmentController {

    private final InvestmentService service;

    public InvestmentController(InvestmentService service) {
        this.service = service;
    }

    @GetMapping
    public ResponseEntity<PagedResponse<InvestmentResponse>> list(
            @AuthenticationPrincipal AuthenticatedUser principal,
            @RequestParam(required = false) String category,
            @RequestParam(defaultValue = "0") int page,
            @RequestParam(defaultValue = "20") int size) {
        return ResponseEntity.ok(service.list(principal, category, page, size));
    }

    @GetMapping("/{id}")
    public ResponseEntity<InvestmentResponse> get(
            @AuthenticationPrincipal AuthenticatedUser principal,
            @PathVariable UUID id) {
        return ResponseEntity.ok(service.get(principal, id));
    }

    @PostMapping
    public ResponseEntity<InvestmentResponse> create(
            @AuthenticationPrincipal AuthenticatedUser principal,
            @RequestBody @Valid InvestmentRequest request) {
        return ResponseEntity.status(HttpStatus.CREATED).body(service.create(principal, request));
    }

    @PutMapping("/{id}")
    public ResponseEntity<InvestmentResponse> update(
            @AuthenticationPrincipal AuthenticatedUser principal,
            @PathVariable UUID id,
            @RequestBody @Valid InvestmentRequest request) {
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
