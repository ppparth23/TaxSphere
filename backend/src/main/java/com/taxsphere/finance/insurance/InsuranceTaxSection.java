package com.taxsphere.finance.insurance;

import com.fasterxml.jackson.annotation.JsonCreator;
import com.taxsphere.finance.FinanceSupport;

public enum InsuranceTaxSection {
    SECTION_80D_SELF("80D (Self)"),
    SECTION_80D_PARENTS("80D (Parents)"),
    SECTION_80C("80C"),
    NONE("None");

    private final String label;

    InsuranceTaxSection(String label) {
        this.label = label;
    }

    public String getLabel() {
        return label;
    }

    @JsonCreator
    public static InsuranceTaxSection fromValue(String raw) {
        return FinanceSupport.parseEnum(InsuranceTaxSection.class, raw, InsuranceTaxSection::getLabel, "taxSection");
    }
}
