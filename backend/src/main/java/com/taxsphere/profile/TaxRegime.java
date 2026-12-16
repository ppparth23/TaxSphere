package com.taxsphere.profile;

import com.fasterxml.jackson.annotation.JsonCreator;

import java.util.Locale;

/**
 * Indian income tax regime preference supported by the frontend profile settings.
 */
public enum TaxRegime {
    NEW,
    OLD;

    @JsonCreator
    public static TaxRegime fromString(String value) {
        if (value == null || value.isBlank()) {
            return null;
        }
        String normalized = value.trim().toUpperCase(Locale.ROOT);
        return switch (normalized) {
            case "NEW" -> NEW;
            case "OLD" -> OLD;
            default -> throw new IllegalArgumentException(
                    "Invalid preferredRegime '" + value + "'. Allowed values: NEW, OLD.");
        };
    }
}
