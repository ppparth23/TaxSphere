package com.taxsphere.advisor;

import java.math.BigDecimal;
import java.util.List;

public record RegimeComparisonResponse(
        String assessmentYear,
        String ageBracket,
        BigDecimal grossTotalIncome,
        BigDecimal oldRegimeDeductionsApplied,
        BigDecimal oldRegimeTaxableIncome,
        BigDecimal oldRegimeTotalTax,
        BigDecimal newRegimeTaxableIncome,
        BigDecimal newRegimeTotalTax,
        boolean marginalReliefApplied,
        String recommendedRegime,
        BigDecimal estimatedTaxSavings,
        List<String> eligibleTaxSavingSuggestions
) {}
