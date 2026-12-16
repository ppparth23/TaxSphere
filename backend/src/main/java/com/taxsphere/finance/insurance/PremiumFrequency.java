package com.taxsphere.finance.insurance;

import com.fasterxml.jackson.annotation.JsonCreator;
import com.taxsphere.finance.FinanceSupport;

public enum PremiumFrequency {
    ANNUAL("Annual"),
    SEMI_ANNUAL("Semi-Annual"),
    QUARTERLY("Quarterly"),
    MONTHLY("Monthly");

    private final String label;

    PremiumFrequency(String label) {
        this.label = label;
    }

    public String getLabel() {
        return label;
    }

    @JsonCreator
    public static PremiumFrequency fromValue(String raw) {
        return FinanceSupport.parseEnum(PremiumFrequency.class, raw, PremiumFrequency::getLabel, "paymentFrequency");
    }
}
