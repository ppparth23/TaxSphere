package com.taxsphere.taxinput.corporate;

import com.fasterxml.jackson.annotation.JsonCreator;

import java.util.Locale;

public enum GstQuarterCode {
    Q1("Q1 (Apr\u2013Jun)"),
    Q2("Q2 (Jul\u2013Sep)"),
    Q3("Q3 (Oct\u2013Dec)"),
    Q4("Q4 (Jan\u2013Mar Est.)");

    private final String displayLabel;

    GstQuarterCode(String displayLabel) {
        this.displayLabel = displayLabel;
    }

    public String getDisplayLabel() {
        return displayLabel;
    }

    @JsonCreator
    public static GstQuarterCode fromValue(String raw) {
        if (raw == null || raw.isBlank()) {
            return null;
        }
        String candidate = raw.trim().toUpperCase(Locale.ROOT);
        if (candidate.startsWith("Q1")) return Q1;
        if (candidate.startsWith("Q2")) return Q2;
        if (candidate.startsWith("Q3")) return Q3;
        if (candidate.startsWith("Q4")) return Q4;
        throw new IllegalArgumentException(
                "Invalid quarter '" + raw + "'. Allowed values: Q1, Q2, Q3, Q4.");
    }
}
