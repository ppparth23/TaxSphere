package com.taxsphere.finance.investment;

import com.fasterxml.jackson.annotation.JsonCreator;
import com.taxsphere.finance.FinanceSupport;

public enum InvestmentTaxSection {
    SECTION_80C("80C"),
    SECTION_80CCD_1B("80CCD(1B)"),
    NONE("None");

    private final String label;

    InvestmentTaxSection(String label) {
        this.label = label;
    }

    public String getLabel() {
        return label;
    }

    @JsonCreator
    public static InvestmentTaxSection fromValue(String raw) {
        return FinanceSupport.parseEnum(InvestmentTaxSection.class, raw, InvestmentTaxSection::getLabel, "taxSection");
    }
}
