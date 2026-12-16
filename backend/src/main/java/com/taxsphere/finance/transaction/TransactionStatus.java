package com.taxsphere.finance.transaction;

import com.fasterxml.jackson.annotation.JsonCreator;
import com.taxsphere.finance.FinanceSupport;

public enum TransactionStatus {
    COMPLETED("Completed"),
    PENDING("Pending"),
    SCHEDULED("Scheduled");

    private final String label;

    TransactionStatus(String label) {
        this.label = label;
    }

    public String getLabel() {
        return label;
    }

    @JsonCreator
    public static TransactionStatus fromValue(String raw) {
        return FinanceSupport.parseEnum(TransactionStatus.class, raw, TransactionStatus::getLabel, "status");
    }
}
