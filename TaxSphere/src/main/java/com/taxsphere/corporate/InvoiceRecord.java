package com.taxsphere.corporate;

import jakarta.persistence.*;
import java.math.BigDecimal;
import java.time.Instant;
import java.time.LocalDate;

@Entity
@Table(
    name = "corporate_invoices",
    indexes = {
        @Index(name = "idx_invoice_lookup", columnList = "company_id, vendor_gstin, invoice_number, financial_year"),
        @Index(name = "idx_payload_hash", columnList = "company_id, payload_hash"),
        @Index(name = "idx_company_status", columnList = "company_id, status")
    }
)
public class InvoiceRecord {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @Column(nullable = false)
    private String companyId;

    private String vendorGstin;

    @Column(nullable = false)
    private String invoiceNumber;

    @Column(nullable = false)
    private String financialYear;

    private LocalDate invoiceDate;

    @Column(length = 255)
    private String description;

    @Column(length = 20)
    private String hsnSacCode;

    @Enumerated(EnumType.STRING)
    @Column(nullable = false, length = 40)
    private LedgerCategory ledgerCategory = LedgerCategory.GENERAL_EXPENSE;

    @Column(length = 40)
    private String erpSource = "API_PUSH";

    @Column(nullable = false)
    private boolean gstr2bFiled = true;

    @Column(precision = 18, scale = 2, nullable = false)
    private BigDecimal taxableAmount;

    @Column(precision = 5, scale = 2, nullable = false)
    private BigDecimal gstRatePercent;

    @Column(precision = 18, scale = 2, nullable = false)
    private BigDecimal billedGstAmount;

    @Column(precision = 18, scale = 2, nullable = false)
    private BigDecimal totalAmount;

    @Enumerated(EnumType.STRING)
    @Column(nullable = false, length = 35)
    private InvoiceStatus status;

    @Column(length = 255)
    private String allFlags; // Comma-separated fault codes when multiple issues exist

    @Column(length = 500)
    private String flagReason;

    @Column(nullable = false, length = 64)
    private String payloadHash;

    @Column(nullable = false)
    private Instant processedAt = Instant.now();

    public Long getId() { return id; }
    public String getCompanyId() { return companyId; }
    public void setCompanyId(String companyId) { this.companyId = companyId; }
    public String getVendorGstin() { return vendorGstin; }
    public void setVendorGstin(String vendorGstin) { this.vendorGstin = vendorGstin; }
    public String getInvoiceNumber() { return invoiceNumber; }
    public void setInvoiceNumber(String invoiceNumber) { this.invoiceNumber = invoiceNumber; }
    public String getFinancialYear() { return financialYear; }
    public void setFinancialYear(String financialYear) { this.financialYear = financialYear; }
    public LocalDate getInvoiceDate() { return invoiceDate; }
    public void setInvoiceDate(LocalDate invoiceDate) { this.invoiceDate = invoiceDate; }
    public String getDescription() { return description; }
    public void setDescription(String description) { this.description = description; }
    public String getHsnSacCode() { return hsnSacCode; }
    public void setHsnSacCode(String hsnSacCode) { this.hsnSacCode = hsnSacCode; }
    public LedgerCategory getLedgerCategory() { return ledgerCategory; }
    public void setLedgerCategory(LedgerCategory ledgerCategory) { this.ledgerCategory = ledgerCategory; }
    public String getErpSource() { return erpSource; }
    public void setErpSource(String erpSource) { this.erpSource = erpSource; }
    public boolean isGstr2bFiled() { return gstr2bFiled; }
    public void setGstr2bFiled(boolean gstr2bFiled) { this.gstr2bFiled = gstr2bFiled; }
    public BigDecimal getTaxableAmount() { return taxableAmount; }
    public void setTaxableAmount(BigDecimal taxableAmount) { this.taxableAmount = taxableAmount; }
    public BigDecimal getGstRatePercent() { return gstRatePercent; }
    public void setGstRatePercent(BigDecimal gstRatePercent) { this.gstRatePercent = gstRatePercent; }
    public BigDecimal getBilledGstAmount() { return billedGstAmount; }
    public void setBilledGstAmount(BigDecimal billedGstAmount) { this.billedGstAmount = billedGstAmount; }
    public BigDecimal getTotalAmount() { return totalAmount; }
    public void setTotalAmount(BigDecimal totalAmount) { this.totalAmount = totalAmount; }
    public InvoiceStatus getStatus() { return status; }
    public void setStatus(InvoiceStatus status) { this.status = status; }
    public String getAllFlags() { return allFlags; }
    public void setAllFlags(String allFlags) { this.allFlags = allFlags; }
    public String getFlagReason() { return flagReason; }
    public void setFlagReason(String flagReason) { this.flagReason = flagReason; }
    public String getPayloadHash() { return payloadHash; }
    public void setPayloadHash(String payloadHash) { this.payloadHash = payloadHash; }
    public Instant getProcessedAt() { return processedAt; }
}
