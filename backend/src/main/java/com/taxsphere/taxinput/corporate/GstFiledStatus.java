package com.taxsphere.taxinput.corporate;

import com.fasterxml.jackson.annotation.JsonCreator;
import com.taxsphere.finance.FinanceSupport;

public enum GstFiledStatus {
    FILED_GSTR_3B("Filed (GSTR-3B)"),
    DUE_NEXT_MONTH("Due Next Month"),
    RECONCILING("Reconciling");

    private final String label;

    GstFiledStatus(String label) {
        this.label = label;
    }

    public String getLabel() {
        return label;
    }

    @JsonCreator
    public static GstFiledStatus fromValue(String raw) {
        return FinanceSupport.parseEnum(GstFiledStatus.class, raw, GstFiledStatus::getLabel, "filedStatus");
    }
}
