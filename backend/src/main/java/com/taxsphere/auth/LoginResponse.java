package com.taxsphere.auth;

import java.time.Instant;

/**
 * Response body returned only by {@code POST /api/v1/auth/login}.
 */
public record LoginResponse(
        String accessToken,
        String tokenType,
        long expiresInSeconds,
        Instant expiresAt,
        UserResponse user
) {
    @Override
    public String toString() {
        return "LoginResponse{accessToken='[REDACTED]', tokenType='" + tokenType
                + "', expiresInSeconds=" + expiresInSeconds + ", expiresAt=" + expiresAt
                + ", user=" + user + "}";
    }
}
