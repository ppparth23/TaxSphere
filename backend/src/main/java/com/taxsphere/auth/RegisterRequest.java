package com.taxsphere.auth;

import jakarta.validation.constraints.Email;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Size;

/**
 * Request body for {@code POST /api/v1/auth/register}.
 */
public record RegisterRequest(
        @NotBlank(message = "Email is required.")
        @Email(message = "Email must be a valid email address.")
        @Size(max = 255, message = "Email must not exceed 255 characters.")
        String email,

        @NotBlank(message = "Password is required.")
        @Size(min = 8, max = 128, message = "Password must be between 8 and 128 characters.")
        String password,

        @NotBlank(message = "Display name is required.")
        @Size(min = 2, max = 120, message = "Display name must be between 2 and 120 characters.")
        String displayName
) {
    public RegisterRequest {
        email = email != null ? email.trim() : null;
        displayName = displayName != null ? displayName.trim() : null;
    }

    @Override
    public String toString() {
        return "RegisterRequest{email='" + email + "', password='[REDACTED]', displayName='" + displayName + "'}";
    }
}
