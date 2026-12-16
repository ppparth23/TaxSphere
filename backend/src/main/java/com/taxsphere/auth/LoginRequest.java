package com.taxsphere.auth;

import jakarta.validation.constraints.Email;
import jakarta.validation.constraints.NotBlank;

/**
 * Request body for {@code POST /api/v1/auth/login}.
 */
public record LoginRequest(
        @NotBlank(message = "Email is required.")
        @Email(message = "Email must be a valid email address.")
        String email,

        @NotBlank(message = "Password is required.")
        String password
) {
    public LoginRequest {
        email = email != null ? email.trim() : null;
    }

    @Override
    public String toString() {
        return "LoginRequest{email='" + email + "', password='[REDACTED]'}";
    }
}
