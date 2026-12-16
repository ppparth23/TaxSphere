package com.taxsphere.corporate;

public enum InvoiceStatus {
    MATCHED,
    DUPLICATE,
    GST_MISMATCH,
    TOTAL_MISMATCH,
    MISSING_OR_INVALID_GSTIN,
    GSTR2B_GAP
}
