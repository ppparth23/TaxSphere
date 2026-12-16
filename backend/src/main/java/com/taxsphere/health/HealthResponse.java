package com.taxsphere.health;

import java.time.Instant;

/**
 * Payload returned by {@code GET /api/v1/health}.
 */
public record HealthResponse(
        String status,
        String service,
        String database,
        Instant timestamp
) {
}
