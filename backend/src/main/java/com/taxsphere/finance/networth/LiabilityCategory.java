package com.taxsphere.finance.networth;

import com.fasterxml.jackson.annotation.JsonCreator;
import com.taxsphere.finance.FinanceSupport;

public enum LiabilityCategory {
    HOME_LOANS("Home Loans"),
    CAR_LOANS("Car Loans"),
    PERSONAL_LOANS("Personal Loans"),
    EDUCATION_LOANS("Education Loans"),
    CREDIT_CARD_DUES("Credit Card Dues");

    private final String label;

    LiabilityCategory(String label) {
        this.label = label;
    }

    public String getLabel() {
        return label;
    }

    @JsonCreator
    public static LiabilityCategory fromValue(String raw) {
        return FinanceSupport.parseEnum(LiabilityCategory.class, raw, LiabilityCategory::getLabel, "category");
    }
}
