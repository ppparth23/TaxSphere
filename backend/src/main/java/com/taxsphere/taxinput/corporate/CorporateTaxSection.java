package com.taxsphere.taxinput.corporate;

import com.fasterxml.jackson.annotation.JsonCreator;
import com.taxsphere.finance.FinanceSupport;

public enum CorporateTaxSection {
    SEC_115BAA("115BAA"),
    STANDARD_25("standard25"),
    STANDARD_30("standard30");

    private final String label;

    CorporateTaxSection(String label) {
        this.label = label;
    }

    public String getLabel() {
        return label;
    }

    @JsonCreator
    public static CorporateTaxSection fromValue(String raw) {
        return FinanceSupport.parseEnum(CorporateTaxSection.class, raw, CorporateTaxSection::getLabel, "taxSection");
    }
}
