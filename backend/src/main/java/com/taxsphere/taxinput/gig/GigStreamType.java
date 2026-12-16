package com.taxsphere.taxinput.gig;

import com.fasterxml.jackson.annotation.JsonCreator;
import com.taxsphere.finance.FinanceSupport;

public enum GigStreamType {
    FREELANCE_RETAINER("Freelance Retainer"),
    GIG_PLATFORM("Gig Platform"),
    CONSULTING_PROJECT("Consulting Project"),
    CREATOR_ROYALTY("Creator / Royalty");

    private final String label;

    GigStreamType(String label) {
        this.label = label;
    }

    public String getLabel() {
        return label;
    }

    @JsonCreator
    public static GigStreamType fromValue(String raw) {
        return FinanceSupport.parseEnum(GigStreamType.class, raw, GigStreamType::getLabel, "streamType");
    }
}
