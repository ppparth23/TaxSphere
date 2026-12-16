package com.taxsphere.profile;

import com.fasterxml.jackson.annotation.JsonCreator;

import java.util.Locale;

/**
 * Indian tax residency classification matching the frontend UserProfile residency options.
 */
public enum ResidencyStatus {
    RESIDENT,
    RNOR,
    NRI;

    @JsonCreator
    public static ResidencyStatus fromString(String value) {
        if (value == null || value.isBlank()) {
            return null;
        }
        String normalized = value.trim().toUpperCase(Locale.ROOT);
        return switch (normalized) {
            case "RESIDENT" -> RESIDENT;
            case "RNOR" -> RNOR;
            case "NRI" -> NRI;
            default -> throw new IllegalArgumentException(
                    "Invalid residencyStatus '" + value + "'. Allowed values: RESIDENT, RNOR, NRI.");
        };
    }
}
