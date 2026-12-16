package com.taxsphere.corporate;

import java.time.Instant;

public record ReconciliationJobStatus(
        String jobId,
        String companyId,
        String status, // QUEUED, RUNNING, COMPLETED, FAILED
        int totalSubmitted,
        int processedCount,
        int flaggedCount,
        String message,
        Instant updatedAt
) {}
