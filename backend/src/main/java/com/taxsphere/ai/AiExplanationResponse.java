package com.taxsphere.ai;

import com.taxsphere.rulesengine.CalculationEnvelope;

/**
 * Response separating authoritative deterministic tax calculations from narrative LLM text.
 */
public record AiExplanationResponse<T>(
        String workflow,
        String engine,
        String model,
        boolean fallbackUsed,
        String fallbackReason,
        boolean financialContextIncluded,
        String explanation,
        String advisoryDisclaimer,
        CalculationEnvelope<T> deterministicResult
) {
}
