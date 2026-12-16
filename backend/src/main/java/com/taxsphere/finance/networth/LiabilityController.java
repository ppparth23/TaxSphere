package com.taxsphere.finance.networth;

import com.taxsphere.finance.PagedResponse;
import com.taxsphere.security.AuthenticatedUser;
import jakarta.validation.Valid;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.*;

import java.util.UUID;

@RestController
@RequestMapping("/api/v1/liabilities")
public class LiabilityController {

    private final NetWorthService service;

    public LiabilityController(NetWorthService service) {
        this.service = service;
    }

    @GetMapping
    public ResponseEntity<PagedResponse<LiabilityResponse>> list(
            @AuthenticationPrincipal AuthenticatedUser principal,
            @RequestParam(defaultValue = "0") int page,
            @RequestParam(defaultValue = "20") int size) {
        return ResponseEntity.ok(service.listLiabilities(principal, page, size));
    }

    @GetMapping("/{id}")
    public ResponseEntity<LiabilityResponse> get(
            @AuthenticationPrincipal AuthenticatedUser principal,
            @PathVariable UUID id) {
        return ResponseEntity.ok(service.getLiability(principal, id));
    }

    @PostMapping
    public ResponseEntity<LiabilityResponse> create(
            @AuthenticationPrincipal AuthenticatedUser principal,
            @RequestBody @Valid LiabilityRequest request) {
        return ResponseEntity.status(HttpStatus.CREATED).body(service.createLiability(principal, request));
    }

    @PutMapping("/{id}")
    public ResponseEntity<LiabilityResponse> update(
            @AuthenticationPrincipal AuthenticatedUser principal,
            @PathVariable UUID id,
            @RequestBody @Valid LiabilityRequest request) {
        return ResponseEntity.ok(service.updateLiability(principal, id, request));
    }

    @DeleteMapping("/{id}")
    public ResponseEntity<Void> delete(
            @AuthenticationPrincipal AuthenticatedUser principal,
            @PathVariable UUID id) {
        service.deleteLiability(principal, id);
        return ResponseEntity.noContent().build();
    }
}
