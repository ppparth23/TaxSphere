package com.taxsphere.corporate;

import jakarta.validation.constraints.DecimalMin;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import java.math.BigDecimal;
import java.time.LocalDate;

public record ErpInvoiceDto(
        @NotBlank String companyId,
        String vendorGstin,
        @NotBlank String invoiceNumber,
        @NotBlank String financialYear,
        LocalDate invoiceDate,
        @NotNull @DecimalMin("0.00") BigDecimal taxableAmount,
        @NotNull @DecimalMin("0.00") BigDecimal gstRatePercent,
        @NotNull @DecimalMin("0.00") BigDecimal billedGstAmount,
        @NotNull @DecimalMin("0.00") BigDecimal totalAmount,
        String description,
        String hsnSacCode,
        Boolean gstr2bFiled,
        String erpSource
) {}
