package com.taxsphere.rulesengine;

public record CalculationEnvelope<T>(
        RuleMetadata metadata,
        T calculation
) {
}
