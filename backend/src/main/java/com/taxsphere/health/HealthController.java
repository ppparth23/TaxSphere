package com.taxsphere.health;

import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

import java.time.Instant;

/**
 * Public Phase 1 health probe endpoint.
 */
@RestController
@RequestMapping("/api/v1/health")
public class HealthController {

    private static final String SERVICE_NAME = "taxsphere-backend";

    private final DatabaseHealthService databaseHealthService;

    public HealthController(DatabaseHealthService databaseHealthService) {
        this.databaseHealthService = databaseHealthService;
    }

    @GetMapping
    public ResponseEntity<HealthResponse> health() {
        boolean dbUp = databaseHealthService.isDatabaseReachable();
        HealthResponse body = new HealthResponse(
                dbUp ? "UP" : "DEGRADED",
                SERVICE_NAME,
                dbUp ? "UP" : "DOWN",
                Instant.now()
        );
        return ResponseEntity.status(dbUp ? HttpStatus.OK : HttpStatus.SERVICE_UNAVAILABLE).body(body);
    }
}
