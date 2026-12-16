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
@RequestMapping("/api/v1/assets")
public class AssetController {

    private final NetWorthService service;

    public AssetController(NetWorthService service) {
        this.service = service;
    }

    @GetMapping
    public ResponseEntity<PagedResponse<AssetResponse>> list(
            @AuthenticationPrincipal AuthenticatedUser principal,
            @RequestParam(defaultValue = "0") int page,
            @RequestParam(defaultValue = "20") int size) {
        return ResponseEntity.ok(service.listAssets(principal, page, size));
    }

    @GetMapping("/{id}")
    public ResponseEntity<AssetResponse> get(
            @AuthenticationPrincipal AuthenticatedUser principal,
            @PathVariable UUID id) {
        return ResponseEntity.ok(service.getAsset(principal, id));
    }

    @PostMapping
    public ResponseEntity<AssetResponse> create(
            @AuthenticationPrincipal AuthenticatedUser principal,
            @RequestBody @Valid AssetRequest request) {
        return ResponseEntity.status(HttpStatus.CREATED).body(service.createAsset(principal, request));
    }

    @PutMapping("/{id}")
    public ResponseEntity<AssetResponse> update(
            @AuthenticationPrincipal AuthenticatedUser principal,
            @PathVariable UUID id,
            @RequestBody @Valid AssetRequest request) {
        return ResponseEntity.ok(service.updateAsset(principal, id, request));
    }

    @DeleteMapping("/{id}")
    public ResponseEntity<Void> delete(
            @AuthenticationPrincipal AuthenticatedUser principal,
            @PathVariable UUID id) {
        service.deleteAsset(principal, id);
        return ResponseEntity.noContent().build();
    }
}
