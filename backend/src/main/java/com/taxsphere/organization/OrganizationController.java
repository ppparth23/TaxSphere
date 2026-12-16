package com.taxsphere.organization;

import com.taxsphere.security.AuthenticatedUser;
import jakarta.validation.Valid;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.*;

import java.util.List;
import java.util.UUID;

/**
 * Organization and membership management endpoints.
 * Authorization is enforced server-side via {@link OrganizationAuthorizationService}.
 */
@RestController
@RequestMapping("/api/v1/organizations")
public class OrganizationController {

    private final OrganizationService organizationService;

    public OrganizationController(OrganizationService organizationService) {
        this.organizationService = organizationService;
    }

    @PostMapping
    public ResponseEntity<OrganizationResponse> createOrganization(
            @AuthenticationPrincipal AuthenticatedUser principal,
            @RequestBody @Valid CreateOrganizationRequest request) {
        OrganizationResponse created = organizationService.createOrganization(principal, request);
        return ResponseEntity.status(HttpStatus.CREATED).body(created);
    }

    @GetMapping
    public ResponseEntity<List<OrganizationResponse>> listMyOrganizations(
            @AuthenticationPrincipal AuthenticatedUser principal) {
        return ResponseEntity.ok(organizationService.listMyOrganizations(principal));
    }

    @GetMapping("/{organizationId}")
    public ResponseEntity<OrganizationResponse> getOrganization(
            @AuthenticationPrincipal AuthenticatedUser principal,
            @PathVariable UUID organizationId) {
        return ResponseEntity.ok(organizationService.getOrganization(principal, organizationId));
    }

    @GetMapping("/{organizationId}/members")
    public ResponseEntity<List<MemberResponse>> listMembers(
            @AuthenticationPrincipal AuthenticatedUser principal,
            @PathVariable UUID organizationId) {
        return ResponseEntity.ok(organizationService.listMembers(principal, organizationId));
    }

    @PostMapping("/{organizationId}/members")
    public ResponseEntity<MemberResponse> addMember(
            @AuthenticationPrincipal AuthenticatedUser principal,
            @PathVariable UUID organizationId,
            @RequestBody @Valid AddMemberRequest request) {
        MemberResponse added = organizationService.addMember(principal, organizationId, request);
        return ResponseEntity.status(HttpStatus.CREATED).body(added);
    }

    @DeleteMapping("/{organizationId}/members/{userId}")
    public ResponseEntity<Void> removeMember(
            @AuthenticationPrincipal AuthenticatedUser principal,
            @PathVariable UUID organizationId,
            @PathVariable UUID userId) {
        organizationService.removeMember(principal, organizationId, userId);
        return ResponseEntity.noContent().build();
    }
}
