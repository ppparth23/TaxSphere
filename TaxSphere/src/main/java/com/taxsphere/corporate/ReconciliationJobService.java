package com.taxsphere.corporate;

import org.springframework.scheduling.annotation.Async;
import org.springframework.stereotype.Service;

import java.time.Instant;
import java.util.List;
import java.util.Map;
import java.util.UUID;
import java.util.concurrent.ConcurrentHashMap;

/**
 * Asynchronous job runner for high-volume (~15,000/month) corporate reconciliation batches.
 */
@Service
public class ReconciliationJobService {

    private final CorporateReconciliationService reconciliationService;
    private final Map<String, ReconciliationJobStatus> jobs = new ConcurrentHashMap<>();

    public ReconciliationJobService(CorporateReconciliationService reconciliationService) {
        this.reconciliationService = reconciliationService;
    }

    public ReconciliationJobStatus createJob(String companyId, int batchSize) {
        String jobId = "JOB-" + UUID.randomUUID().toString().substring(0, 8).toUpperCase();
        ReconciliationJobStatus queued = new ReconciliationJobStatus(
                jobId, companyId, "QUEUED", batchSize, 0, 0, "Queued for background reconciliation", Instant.now()
        );
        jobs.put(jobId, queued);
        return queued;
    }

    @Async
    public void runAsyncJob(String jobId, String companyId, List<ErpInvoiceDto> batch) {
        jobs.put(jobId, new ReconciliationJobStatus(
                jobId, companyId, "RUNNING", batch.size(), 0, 0, "Reconciling batch...", Instant.now()));
        try {
            List<InvoiceRecord> processed = reconciliationService.reconcileBatch(batch);
            int flagged = (int) processed.stream().filter(r -> r.getStatus() != InvoiceStatus.MATCHED).count();
            jobs.put(jobId, new ReconciliationJobStatus(
                    jobId, companyId, "COMPLETED", batch.size(), processed.size(), flagged,
                    "Batch reconciliation completed", Instant.now()));
        } catch (Exception ex) {
            jobs.put(jobId, new ReconciliationJobStatus(
                    jobId, companyId, "FAILED", batch.size(), 0, 0, ex.getMessage(), Instant.now()));
        }
    }

    public ReconciliationJobStatus getJobStatus(String jobId) {
        ReconciliationJobStatus status = jobs.get(jobId);
        if (status == null) {
            throw new IllegalArgumentException("Reconciliation job not found: " + jobId);
        }
        return status;
    }
}
