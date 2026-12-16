package com.taxsphere.finance.networth;

import com.fasterxml.jackson.annotation.JsonCreator;
import com.taxsphere.finance.FinanceSupport;

public enum AssetCategory {
    RESIDENTIAL_PROPERTY("Residential Property"),
    LAND("Land"),
    VEHICLES("Vehicles"),
    GOLD("Gold"),
    BANK_DEPOSITS("Bank Deposits"),
    INVESTMENTS("Investments"),
    OTHER_VALUABLES("Other Valuables");

    private final String label;

    AssetCategory(String label) {
        this.label = label;
    }

    public String getLabel() {
        return label;
    }

    @JsonCreator
    public static AssetCategory fromValue(String raw) {
        return FinanceSupport.parseEnum(AssetCategory.class, raw, AssetCategory::getLabel, "category");
    }
}
