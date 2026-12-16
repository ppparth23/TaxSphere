package com.taxsphere.finance.transaction;

import com.fasterxml.jackson.annotation.JsonCreator;
import com.taxsphere.finance.FinanceSupport;

public enum TransactionType {
    CREDIT("Credit"),
    DEBIT("Debit");

    private final String label;

    TransactionType(String label) {
        this.label = label;
    }

    public String getLabel() {
        return label;
    }

    @JsonCreator
    public static TransactionType fromValue(String raw) {
        return FinanceSupport.parseEnum(TransactionType.class, raw, TransactionType::getLabel, "type");
    }
}
