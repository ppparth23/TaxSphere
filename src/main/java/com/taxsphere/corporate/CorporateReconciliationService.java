package com.taxsphere.corporate;

import com.taxsphere.platform.AlertSeverity;
import com.taxsphere.platform.PlatformAlertService;
import com.taxsphere.platform.TaxRuleConfig;
import com.taxsphere.platform.TaxRuleRepository;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.io.BufferedReader;
import java.io.InputStream;
import java.io.InputStreamReader;
import java.math.BigDecimal;
import java.math.RoundingMode;
import java.nio.charset.StandardCharsets;
import java.security.MessageDigest;
import java.security.NoSuchAlgorithmException;
import java.time.LocalDate;
import java.util.*;
import java.util.regex.Pattern;
import java.util.stream.Collectors;

/**
 * Module A (A1-A5): Batch-optimized ERP invoice ingestion, bill categorization,
 * GST/GSTR-2B/duplicate/total reconciliation, risk alerts, and CSV audit exports.
 */
@Service
public class CorporateReconciliationService {

    private static final Pattern GSTIN_REGEX = Pattern.compile("^[0-9]{2}[A-Z]{5}[0-9]{4}[A-Z][1-9A-Z]Z[0-9A-Z]$");

    private final InvoiceRepository invoiceRepository;
    private final BillCategorizationService categorizationService;
    private final PlatformAlertService alertService;
    private final TaxRuleRepository taxRuleRepository;

    public CorporateReconciliationService(
            InvoiceRepository invoiceRepository,
            BillCategorizationService categorizationService,
            PlatformAlertService alertService,
            TaxRuleRepository taxRuleRepository) {
        this.invoiceRepository = invoiceRepository;
        this.categorizationService = categorizationService;
        this.alertService = alertService;
        this.taxRuleRepository = taxRuleRepository;
    }

    @Transactional
    public List<InvoiceRecord> reconcileBatch(List<ErpInvoiceDto> batch) {
        if (batch == null || batch.isEmpty()) {
            return List.of();
        }

        BigDecimal tolerance = taxRuleRepository.findFirstByActiveTrueOrderByAssessmentYearDesc()
                .map(TaxRuleConfig::getGstMismatchTolerance)
                .orElse(new BigDecimal("1.00"));

        // Preload existing composite keys & hashes per company in O(1) queries to support ~15,000 invoices/month
        Map<String, Set<String>> existingKeysByCompany = new HashMap<>();
        Map<String, Set<String>> existingHashesByCompany = new HashMap<>();
        for (String companyId : batch.stream().map(ErpInvoiceDto::companyId).collect(Collectors.toSet())) {
            existingKeysByCompany.put(companyId, new HashSet<>(invoiceRepository.findCompositeKeysByCompanyId(companyId)));
            existingHashesByCompany.put(companyId, new HashSet<>(invoiceRepository.findPayloadHashesByCompanyId(companyId)));
        }

        List<InvoiceRecord> toSave = new ArrayList<>(batch.size());

        for (ErpInvoiceDto dto : batch) {
            InvoiceRecord record = new InvoiceRecord();
            record.setCompanyId(dto.companyId());
            record.setVendorGstin(dto.vendorGstin() != null ? dto.vendorGstin().trim().toUpperCase() : null);
            record.setInvoiceNumber(dto.invoiceNumber().trim());
            record.setFinancialYear(dto.financialYear().trim());
            record.setInvoiceDate(dto.invoiceDate());
            record.setDescription(dto.description());
            record.setHsnSacCode(dto.hsnSacCode());
            record.setLedgerCategory(categorizationService.categorize(dto.description(), dto.hsnSacCode()));
            record.setErpSource(dto.erpSource() != null && !dto.erpSource().isBlank() ? dto.erpSource() : "API_PUSH");
            boolean filedIn2B = dto.gstr2bFiled() == null || dto.gstr2bFiled();
            record.setGstr2bFiled(filedIn2B);

            BigDecimal taxable = dto.taxableAmount().setScale(2, RoundingMode.HALF_UP);
            BigDecimal rate = dto.gstRatePercent().setScale(2, RoundingMode.HALF_UP);
            BigDecimal billedGst = dto.billedGstAmount().setScale(2, RoundingMode.HALF_UP);
            BigDecimal total = dto.totalAmount().setScale(2, RoundingMode.HALF_UP);

            record.setTaxableAmount(taxable);
            record.setGstRatePercent(rate);
            record.setBilledGstAmount(billedGst);
            record.setTotalAmount(total);

            String hash = computeHash(dto);
            record.setPayloadHash(hash);

            String compositeKey = String.join("|",
                    record.getCompanyId(),
                    record.getVendorGstin() != null ? record.getVendorGstin() : "",
                    record.getInvoiceNumber(),
                    record.getFinancialYear());

            List<InvoiceStatus> flags = new ArrayList<>();
            List<String> reasons = new ArrayList<>();

            // Check 1: Missing or malformed 15-char Indian GSTIN
            if (record.getVendorGstin() == null || record.getVendorGstin().isBlank()
                    || !GSTIN_REGEX.matcher(record.getVendorGstin()).matches()) {
                flags.add(InvoiceStatus.MISSING_OR_INVALID_GSTIN);
                reasons.add("Vendor GSTIN is missing or invalid 15-char format (ITC ineligible).");
            }

            // Check 2: Duplicate detection (both existing DB & intra-batch via composite key or payload hash)
            Set<String> companyKeys = existingKeysByCompany.get(record.getCompanyId());
            Set<String> companyHashes = existingHashesByCompany.get(record.getCompanyId());
            boolean isDuplicate = companyKeys.contains(compositeKey) || companyHashes.contains(hash);
            if (isDuplicate) {
                flags.add(InvoiceStatus.DUPLICATE);
                reasons.add("Duplicate invoice detected for vendor/invoice/FY " + record.getFinancialYear() + ".");
            } else {
                companyKeys.add(compositeKey);
                companyHashes.add(hash);
            }

            // Check 3: GST calculation mismatch
            BigDecimal expectedGst = taxable.multiply(rate).divide(new BigDecimal("100"), 2, RoundingMode.HALF_UP);
            if (expectedGst.subtract(billedGst).abs().compareTo(tolerance) > 0) {
                flags.add(InvoiceStatus.GST_MISMATCH);
                reasons.add("Expected GST " + expectedGst + " vs billed GST " + billedGst + ".");
            }

            // Check 4: Invoice total arithmetic mismatch
            BigDecimal expectedTotal = taxable.add(billedGst);
            if (expectedTotal.subtract(total).abs().compareTo(tolerance) > 0) {
                flags.add(InvoiceStatus.TOTAL_MISMATCH);
                reasons.add("Total " + total + " does not equal taxable + GST (" + expectedTotal + ").");
            }

            // Check 5: GSTR-2B filing gap
            if (!filedIn2B) {
                flags.add(InvoiceStatus.GSTR2B_GAP);
                reasons.add("Invoice not reflected in vendor GSTR-2B filing (ITC claim blocked).");
            }

            if (flags.isEmpty()) {
                record.setStatus(InvoiceStatus.MATCHED);
                record.setAllFlags("MATCHED");
                record.setFlagReason("Reconciled cleanly");
            } else {
                record.setStatus(flags.get(0));
                record.setAllFlags(flags.stream().map(Enum::name).collect(Collectors.joining(",")));
                record.setFlagReason(String.join(" ", reasons));

                AlertSeverity severity = (flags.contains(InvoiceStatus.DUPLICATE) || flags.contains(InvoiceStatus.GST_MISMATCH))
                        ? AlertSeverity.HIGH
                        : AlertSeverity.WARNING;
                alertService.raiseAlert(
                        "CORPORATE",
                        record.getCompanyId(),
                        severity,
                        record.getStatus().name(),
                        "Invoice " + record.getInvoiceNumber() + " (" + record.getLedgerCategory() + "): " + record.getFlagReason(),
                        record.getInvoiceNumber()
                );
            }

            toSave.add(record);
        }

        return invoiceRepository.saveAll(toSave);
    }

    /**
     * Module A1: Parses ERP CSV exports (Tally/Zoho/SAP) into ErpInvoiceDto and reconciles in batch.
     * Expected columns:
     * vendorGstin,invoiceNumber,financialYear,invoiceDate,taxableAmount,gstRatePercent,billedGstAmount,totalAmount,description,hsnSacCode,gstr2bFiled
     */
    @Transactional
    public List<InvoiceRecord> reconcileCsvUpload(String companyId, String erpSource, InputStream csvStream) {
        List<ErpInvoiceDto> dtos = new ArrayList<>();
        try (BufferedReader reader = new BufferedReader(new InputStreamReader(csvStream, StandardCharsets.UTF_8))) {
            String header = reader.readLine();
            if (header == null) {
                throw new IllegalArgumentException("Uploaded CSV file is empty.");
            }
            String line;
            int lineNo = 1;
            while ((line = reader.readLine()) != null) {
                lineNo++;
                if (line.isBlank()) continue;
                String[] cols = line.split(",", -1);
                if (cols.length < 8) {
                    throw new IllegalArgumentException("Malformed CSV at line " + lineNo + ": expected at least 8 columns.");
                }
                dtos.add(new ErpInvoiceDto(
                        companyId,
                        cols[0].trim(),
                        cols[1].trim(),
                        cols[2].trim(),
                        cols[3].isBlank() ? LocalDate.now() : LocalDate.parse(cols[3].trim()),
                        new BigDecimal(cols[4].trim()),
                        new BigDecimal(cols[5].trim()),
                        new BigDecimal(cols[6].trim()),
                        new BigDecimal(cols[7].trim()),
                        cols.length > 8 ? cols[8].trim() : "",
                        cols.length > 9 ? cols[9].trim() : "",
                        cols.length > 10 && !cols[10].isBlank() ? Boolean.parseBoolean(cols[10].trim()) : Boolean.TRUE,
                        erpSource
                ));
            }
        } catch (IllegalArgumentException e) {
            throw e;
        } catch (Exception e) {
            throw new IllegalArgumentException("Failed to parse ERP CSV upload: " + e.getMessage(), e);
        }
        return reconcileBatch(dtos);
    }

    /**
     * Module A1: Simulated pull-connector for ERP systems (TALLY, ZOHO_BOOKS, SAP) for demo walkthroughs.
     */
    @Transactional
    public List<InvoiceRecord> syncFromErpConnector(String companyId, String erpSource) {
        String source = erpSource.toUpperCase();
        String suffix = String.valueOf(System.currentTimeMillis() % 10000);
        List<ErpInvoiceDto> pulled = List.of(
                new ErpInvoiceDto(companyId, "23AABCU9603R1ZM", source + "-" + suffix + "-01", "2026-27",
                        LocalDate.now(), new BigDecimal("120000.00"), new BigDecimal("18.00"),
                        new BigDecimal("21600.00"), new BigDecimal("141600.00"),
                        "AWS Cloud Hosting Annual Subscription", "998315", true, source),
                new ErpInvoiceDto(companyId, "27AAECS1234F1Z5", source + "-" + suffix + "-02", "2026-27",
                        LocalDate.now(), new BigDecimal("60000.00"), new BigDecimal("18.00"),
                        new BigDecimal("7200.00"), new BigDecimal("67200.00"),
                        "Regional Freight Forwarding Logistics", "996511", false, source)
        );
        return reconcileBatch(pulled);
    }

    @Transactional(readOnly = true)
    public Page<InvoiceRecord> getInvoicesPage(String companyId, Pageable pageable) {
        return invoiceRepository.findByCompanyId(companyId, pageable);
    }

    @Transactional(readOnly = true)
    public AuditReportResponse generateAuditReport(String companyId) {
        List<InvoiceRecord> all = invoiceRepository.findByCompanyId(companyId);

        long matched = all.stream().filter(r -> r.getStatus() == InvoiceStatus.MATCHED).count();
        long duplicates = all.stream().filter(r -> hasFlag(r, InvoiceStatus.DUPLICATE)).count();
        long gstMismatches = all.stream().filter(r -> hasFlag(r, InvoiceStatus.GST_MISMATCH)).count();
        long totalMismatches = all.stream().filter(r -> hasFlag(r, InvoiceStatus.TOTAL_MISMATCH)).count();
        long invalidGstin = all.stream().filter(r -> hasFlag(r, InvoiceStatus.MISSING_OR_INVALID_GSTIN)).count();
        long gstr2bGaps = all.stream().filter(r -> hasFlag(r, InvoiceStatus.GSTR2B_GAP)).count();

        List<InvoiceRecord> flagged = all.stream()
                .filter(r -> r.getStatus() != InvoiceStatus.MATCHED)
                .toList();

        // Sum billed GST at risk across non-duplicate flagged invoices + duplicate amounts once per flagged row
        BigDecimal gstAtRisk = flagged.stream()
                .map(InvoiceRecord::getBilledGstAmount)
                .reduce(BigDecimal.ZERO, BigDecimal::add);

        Map<String, Long> categoryBreakdown = all.stream()
                .collect(Collectors.groupingBy(r -> r.getLedgerCategory().name(), Collectors.counting()));

        return new AuditReportResponse(
                companyId,
                all.size(),
                matched,
                duplicates,
                gstMismatches,
                totalMismatches,
                invalidGstin,
                gstr2bGaps,
                gstAtRisk,
                categoryBreakdown,
                flagged
        );
    }

    @Transactional(readOnly = true)
    public String exportAuditReportCsv(String companyId) {
        List<InvoiceRecord> records = invoiceRepository.findByCompanyId(companyId);
        StringBuilder sb = new StringBuilder();
        sb.append("InvoiceNumber,VendorGSTIN,FY,Category,ERPSource,TaxableAmount,GSTRate,BilledGST,TotalAmount,GSTR2BFiled,Status,AllFlags,Reason\n");
        for (InvoiceRecord r : records) {
            sb.append(escapeCsv(r.getInvoiceNumber())).append(',')
              .append(escapeCsv(r.getVendorGstin())).append(',')
              .append(escapeCsv(r.getFinancialYear())).append(',')
              .append(r.getLedgerCategory()).append(',')
              .append(escapeCsv(r.getErpSource())).append(',')
              .append(r.getTaxableAmount()).append(',')
              .append(r.getGstRatePercent()).append(',')
              .append(r.getBilledGstAmount()).append(',')
              .append(r.getTotalAmount()).append(',')
              .append(r.isGstr2bFiled()).append(',')
              .append(r.getStatus()).append(',')
              .append(escapeCsv(r.getAllFlags())).append(',')
              .append(escapeCsv(r.getFlagReason())).append('\n');
        }
        return sb.toString();
    }

    private boolean hasFlag(InvoiceRecord r, InvoiceStatus flag) {
        return r.getStatus() == flag || (r.getAllFlags() != null && r.getAllFlags().contains(flag.name()));
    }

    private String escapeCsv(String val) {
        if (val == null) return "";
        String cleaned = val.replace("\"", "\"\"");
        return cleaned.contains(",") || cleaned.contains("\n") ? "\"" + cleaned + "\"" : cleaned;
    }

    private String computeHash(ErpInvoiceDto dto) {
        try {
            MessageDigest digest = MessageDigest.getInstance("SHA-256");
            String raw = String.join("|",
                    dto.companyId(),
                    String.valueOf(dto.vendorGstin()),
                    dto.invoiceNumber(),
                    dto.financialYear(),
                    dto.totalAmount().setScale(2, RoundingMode.HALF_UP).toPlainString());
            return HexFormat.of().formatHex(digest.digest(raw.getBytes(StandardCharsets.UTF_8)));
        } catch (NoSuchAlgorithmException e) {
            throw new IllegalStateException("SHA-256 unavailable", e);
        }
    }
}
