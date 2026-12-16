package com.taxsphere.finance.investment;

import com.fasterxml.jackson.annotation.JsonCreator;
import com.taxsphere.finance.FinanceSupport;

public enum InvestmentCategory {
    MUTUAL_FUNDS("Mutual Funds"),
    SIPS("SIPs"),
    STOCKS("Stocks"),
    FIXED_DEPOSITS("Fixed Deposits"),
    PPF("PPF"),
    EPF("EPF"),
    NPS("NPS"),
    BONDS("Bonds"),
    GOLD("Gold"),
    OTHER_INVESTMENTS("Other Investments");

    private final String label;

    InvestmentCategory(String label) {
        this.label = label;
    }

    public String getLabel() {
        return label;
    }

    @JsonCreator
    public static InvestmentCategory fromValue(String raw) {
        return FinanceSupport.parseEnum(InvestmentCategory.class, raw, InvestmentCategory::getLabel, "category");
    }
}
