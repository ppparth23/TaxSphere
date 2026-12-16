package com.taxsphere.taxinput.gig;

import com.fasterxml.jackson.annotation.JsonCreator;
import com.taxsphere.finance.FinanceSupport;

public enum PresumptiveScheme {
    SEC_44ADA("44ADA"),
    SEC_44AD("44AD"),
    REGULAR("regular");

    private final String label;

    PresumptiveScheme(String label) {
        this.label = label;
    }

    public String getLabel() {
        return label;
    }

    @JsonCreator
    public static PresumptiveScheme fromValue(String raw) {
        return FinanceSupport.parseEnum(PresumptiveScheme.class, raw, PresumptiveScheme::getLabel, "presumptiveScheme");
    }
}
