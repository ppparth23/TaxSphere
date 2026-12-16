package com.taxsphere.corporate;

import com.taxsphere.platform.AccessBoundaryService;
import com.taxsphere.platform.PlatformAlert;
import com.taxsphere.platform.PlatformAlertService;
import jakarta.validation.Valid;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.PageRequest;
import org.springframework.http.HttpHeaders;
import org.springframework.http.MediaType;
import org.springframework.http.ResponseEntity;
import org.springframework.security.core.Authentication;
import org.springframework.validation.annotation.Validated;
import org.springframework.web.bind.annotation.*;
import org.springframework.web.multipart.MultipartFile;

import java.util.List;

@RestController
@Validated
@RequestMapping("/api/v1/corporate")
public class CorporateController {

    private final CorporateReconciliationService reconciliationService;
    private final ReconciliationJobService jobService;
    private final PlatformAlertService alertService;
    private final AccessBoundaryService accessBoundary;

    public CorporateController(
            CorporateReconciliationService reconciliationService,
            ReconciliationJobService jobService,
            PlatformAlertService alertService,
            AccessBoundaryService accessBoundary) {
        this.reconciliationService = reconciliationService;
        this.jobService = jobService;
        this.alertService = alertService;
        this.accessBoundary = accessBoundary;
    }

    @PostMapping("/invoices/reconcile")
    public ResponseEntity<List<InvoiceRecord>> reconcileInvoices(
            @RequestBody @Valid List<ErpInvoiceDto> invoices,
            Authentication auth) {
        for (ErpInvoiceDto dto : invoices) {
            accessBoundary.assertTenantAccess(auth, dto.companyId());
        }
        return ResponseEntity.ok(reconciliationService.reconcileBatch(invoices));
    }

    @PostMapping("/invoices/reconcile-async")
    public ResponseEntity<ReconciliationJobStatus> reconcileInvoicesAsync(
            @RequestBody @Valid List<ErpInvoiceDto> invoices,
            Authentication auth) {
        if (invoices.isEmpty()) {
            throw new IllegalArgumentException("Invoice batch cannot be empty.");
        }
        for (ErpInvoiceDto dto : invoices) {
            accessBoundary.assertTenantAccess(auth, dto.companyId());
        }
        String companyId = invoices.get(0).companyId();
        ReconciliationJobStatus job = jobService.createJob(companyId, invoices.size());
        jobService.runAsyncJob(job.jobId(), companyId, invoices);
        return ResponseEntity.accepted().body(job);
    }

    @GetMapping("/jobs/{jobId}")
    public ResponseEntity<ReconciliationJobStatus> getJobStatus(@PathVariable String jobId, Authentication auth) {
        ReconciliationJobStatus status = jobService.getJobStatus(jobId);
        accessBoundary.assertTenantAccess(auth, status.companyId());
        return ResponseEntity.ok(status);
    }

    @PostMapping(value = "/invoices/upload-csv", consumes = MediaType.MULTIPART_FORM_DATA_VALUE)
    public ResponseEntity<List<InvoiceRecord>> uploadErpCsv(
            @RequestParam("companyId") String companyId,
            @RequestParam(value = "erpSource", defaultValue = "CSV_IMPORT") String erpSource,
            @RequestParam("file") MultipartFile file,
            Authentication auth) throws Exception {
        accessBoundary.assertTenantAccess(auth, companyId);
        return ResponseEntity.ok(reconciliationService.reconcileCsvUpload(companyId, erpSource, file.getInputStream()));
    }

    @PostMapping("/erp/sync/{companyId}")
    public ResponseEntity<List<InvoiceRecord>> syncFromErp(
            @PathVariable String companyId,
            @RequestParam(defaultValue = "TALLY") String erpSource,
            Authentication auth) {
        accessBoundary.assertTenantAccess(auth, companyId);
        return ResponseEntity.ok(reconciliationService.syncFromErpConnector(companyId, erpSource));
    }

    @GetMapping("/invoices/{companyId}")
    public ResponseEntity<Page<InvoiceRecord>> getPaginatedInvoices(
            @PathVariable String companyId,
            @RequestParam(defaultValue = "0") int page,
            @RequestParam(defaultValue = "50") int size,
            Authentication auth) {
        accessBoundary.assertTenantAccess(auth, companyId);
        return ResponseEntity.ok(reconciliationService.getInvoicesPage(companyId, PageRequest.of(page, Math.min(size, 200))));
    }

    @GetMapping("/audit-report/{companyId}")
    public ResponseEntity<AuditReportResponse> getAuditReport(@PathVariable String companyId, Authentication auth) {
        accessBoundary.assertTenantAccess(auth, companyId);
        return ResponseEntity.ok(reconciliationService.generateAuditReport(companyId));
    }

    @GetMapping(value = "/audit-report/{companyId}/export", produces = "text/csv")
    public ResponseEntity<String> exportAuditCsv(@PathVariable String companyId, Authentication auth) {
        accessBoundary.assertTenantAccess(auth, companyId);
        String csv = reconciliationService.exportAuditReportCsv(companyId);
        return ResponseEntity.ok()
                .header(HttpHeaders.CONTENT_DISPOSITION, "attachment; filename=audit-report-" + companyId + ".csv")
                .body(csv);
    }

    @GetMapping("/alerts/{companyId}")
    public ResponseEntity<List<PlatformAlert>> getCompanyAlerts(@PathVariable String companyId, Authentication auth) {
        accessBoundary.assertTenantAccess(auth, companyId);
        return ResponseEntity.ok(alertService.getAlertsForModuleTenant("CORPORATE", companyId));
    }
}
