package com.taxsphere.finance.networth;

import com.fasterxml.jackson.annotation.JsonCreator;
import com.taxsphere.finance.FinanceSupport;

public enum ValuationMethod {
    MARKET_VALUE_APPRECIATION("Market Value Appreciation"),
    MARKET_RESALE_VALUATION("Market Resale Valuation"),
    FIXED_DEPOSIT_PRINCIPAL("Fixed Deposit / Principal");

    private final String label;

    ValuationMethod(String label) {
        this.label = label;
    }

    public String getLabel() {
        return label;
    }

    @JsonCreator
    public static ValuationMethod fromValue(String raw) {
        return FinanceSupport.parseEnum(ValuationMethod.class, raw, ValuationMethod::getLabel, "valuationMethod");
    }
}
