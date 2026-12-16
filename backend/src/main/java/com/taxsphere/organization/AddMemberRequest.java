package com.taxsphere.organization;

import jakarta.validation.constraints.Email;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;

/**
 * Request body for {@code POST /api/v1/organizations/{organizationId}/members}.
 */
public record AddMemberRequest(
        @NotBlank(message = "User email is required.")
        @Email(message = "Email must be a valid email address.")
        String email,

        @NotNull(message = "Organization role is required.")
        OrganizationRole role
) {
    public AddMemberRequest {
        email = email != null ? email.trim() : null;
    }
}
