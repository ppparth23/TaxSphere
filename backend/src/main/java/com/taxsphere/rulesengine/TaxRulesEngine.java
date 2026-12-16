package com.taxsphere.rulesengine;

/**
 * Deterministic tax calculation contract isolating rule-engine execution from controllers and persistence.
 */
public interface TaxRulesEngine {

    CalculationEnvelope<EngineModels.IndividualEngineOutput> calculateIndividual(
            String financialYear,
            EngineModels.IndividualEngineInput input
    );

    CalculationEnvelope<EngineModels.GigEngineOutput> calculateGig(
            String financialYear,
            EngineModels.GigEngineInput input
    );

    CalculationEnvelope<EngineModels.CorporateEngineOutput> calculateCorporate(
            String financialYear,
            EngineModels.CorporateEngineInput input
    );
}
