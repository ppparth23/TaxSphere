package com.taxsphere.finance.insurance;

import com.fasterxml.jackson.annotation.JsonCreator;
import com.taxsphere.finance.FinanceSupport;

public enum InsuranceCategory {
    HEALTH_INSURANCE("Health Insurance"),
    LIFE_INSURANCE("Life Insurance"),
    TERM_INSURANCE("Term Insurance"),
    VEHICLE_INSURANCE("Vehicle Insurance"),
    HOME_INSURANCE("Home Insurance"),
    OTHER_INSURANCE("Other Insurance");

    private final String label;

    InsuranceCategory(String label) {
        this.label = label;
    }

    public String getLabel() {
        return label;
    }

    @JsonCreator
    public static InsuranceCategory fromValue(String raw) {
        return FinanceSupport.parseEnum(InsuranceCategory.class, raw, InsuranceCategory::getLabel, "category");
    }
}
