package com.taxsphere.security;

import java.util.UUID;

/**
 * Principal stored in the Spring Security context for authenticated JWT requests.
 */
public record AuthenticatedUser(
        UUID userId,
        String email
) {
}
