package com.taxsphere.platform;

import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Pattern;

public record CreateUserRequest(
        @NotBlank String username,
        @NotBlank String password,
        @NotBlank @Pattern(regexp = "ADMIN|CORPORATE|ADVISOR|GIG", message = "Role must be ADMIN, CORPORATE, ADVISOR, or GIG") String role,
        @NotBlank String tenantId
) {}
