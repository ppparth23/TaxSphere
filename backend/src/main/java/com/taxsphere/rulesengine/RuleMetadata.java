package com.taxsphere.rulesengine;

public record RuleMetadata(
        String engine,
        String ruleVersion,
        String financialYear,
        String assessmentYear,
        String engineSource,
        String advisoryDisclaimer
) {
}
