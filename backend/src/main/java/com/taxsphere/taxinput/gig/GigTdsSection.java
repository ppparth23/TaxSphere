package com.taxsphere.taxinput.gig;

import com.fasterxml.jackson.annotation.JsonCreator;
import com.taxsphere.finance.FinanceSupport;

public enum GigTdsSection {
    SEC_194J("194J"),
    SEC_194C("194C"),
    SEC_194O("194O"),
    NONE_OR_EXPORT("None / Export");

    private final String label;

    GigTdsSection(String label) {
        this.label = label;
    }

    public String getLabel() {
        return label;
    }

    @JsonCreator
    public static GigTdsSection fromValue(String raw) {
        return FinanceSupport.parseEnum(GigTdsSection.class, raw, GigTdsSection::getLabel, "tdsSection");
    }
}
