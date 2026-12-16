package com.taxsphere.auth;

import com.taxsphere.user.AccountStatus;
import com.taxsphere.user.UserAccount;

import java.time.Instant;
import java.util.UUID;

/**
 * Public user representation returned by registration, login, and {@code /api/v1/auth/me}.
 * Never includes password hashes or tokens.
 */
public record UserResponse(
        UUID id,
        String email,
        String displayName,
        AccountStatus status,
        Instant createdAt
) {
    public static UserResponse from(UserAccount user) {
        return new UserResponse(
                user.getId(),
                user.getEmail(),
                user.getDisplayName(),
                user.getStatus(),
                user.getCreatedAt()
        );
    }
}
