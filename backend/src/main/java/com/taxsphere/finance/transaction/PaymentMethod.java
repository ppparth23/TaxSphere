package com.taxsphere.finance.transaction;

import com.fasterxml.jackson.annotation.JsonCreator;
import com.taxsphere.finance.FinanceSupport;

public enum PaymentMethod {
    BANK_TRANSFER_NEFT("Bank Transfer (NEFT)"),
    UPI("UPI"),
    AUTO_DEBIT_ECS("Auto-Debit (ECS)"),
    CREDIT_CARD("Credit Card"),
    NET_BANKING("NetBanking"),
    DIRECT_PAYROLL("Direct Payroll");

    private final String label;

    PaymentMethod(String label) {
        this.label = label;
    }

    public String getLabel() {
        return label;
    }

    @JsonCreator
    public static PaymentMethod fromValue(String raw) {
        return FinanceSupport.parseEnum(PaymentMethod.class, raw, PaymentMethod::getLabel, "paymentMethod");
    }
}
