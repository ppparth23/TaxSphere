package com.taxsphere.corporate;

import java.math.BigDecimal;
import java.util.List;
import java.util.Map;

public record AuditReportResponse(
        String companyId,
        int totalInvoicesProcessed,
        long matchedCount,
        long duplicateCount,
        long gstMismatchCount,
        long totalMismatchCount,
        long invalidOrMissingGstinCount,
        long gstr2bGapCount,
        BigDecimal totalGstAtRisk,
        Map<String, Long> categoryBreakdown,
        List<InvoiceRecord> flaggedRecords
) {}
