package com.taxsphere.rulesengine;

import com.fasterxml.jackson.databind.ObjectMapper;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.io.TempDir;

import java.math.BigDecimal;
import java.nio.file.Files;
import java.nio.file.Path;
import java.util.List;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;

class NodeTaxRulesEngineAdapterTest {

    private final ObjectMapper objectMapper = new ObjectMapper();

    private NodeTaxRulesEngineAdapter realAdapter(long timeoutMs) {
        RulesEngineProperties props = new RulesEngineProperties();
        props.setExecutable("node");
        props.setAdapterScript("node-adapter/tax-engine-adapter.mjs");
        props.setEngineScript("../TaxSphere/src/utils/indianTaxEngine.ts");
        props.setTimeoutMs(timeoutMs);
        return new NodeTaxRulesEngineAdapter(props, objectMapper);
    }

    private EngineModels.SalaryPayload sampleSalary() {
        return new EngineModels.SalaryPayload(
                new BigDecimal("95000"), new BigDecimal("47500"), new BigDecimal("52500"),
                new BigDecimal("5000"), new BigDecimal("260000"), new BigDecimal("68000"),
                new BigDecimal("11400"), new BigDecimal("11400"), new BigDecimal("200"),
                new BigDecimal("24500"), new BigDecimal("36000"), new BigDecimal("45000"),
                new BigDecimal("2480000"), new BigDecimal("161200")
        );
    }

    private EngineModels.DeductionsPayload sampleDeductions() {
        return new EngineModels.DeductionsPayload(
                new BigDecimal("150000"), new BigDecimal("25000"), new BigDecimal("25000"),
                false, new BigDecimal("50000"), BigDecimal.ZERO, new BigDecimal("10000"),
                BigDecimal.ZERO, BigDecimal.ZERO
        );
    }

    @Test
    void executesIndividualGigAndCorporateParityAcrossSupportedFinancialYears() {
        NodeTaxRulesEngineAdapter adapter = realAdapter(5000);

        // 1. Individual FY 2025-26 -> AY 2026-27
        CalculationEnvelope<EngineModels.IndividualEngineOutput> ind25 = adapter.calculateIndividual(
                "FY 2025-26",
                new EngineModels.IndividualEngineInput(sampleSalary(), sampleDeductions(), true, "new")
        );
        assertThat(ind25.metadata().financialYear()).isEqualTo("FY 2025-26");
        assertThat(ind25.metadata().assessmentYear()).isEqualTo("AY 2026-27");
        assertThat(ind25.metadata().ruleVersion()).isEqualTo("indianTaxEngine.ts@frontend-v1");
        assertThat(ind25.calculation().salarySummary().grossAnnualIncome()).isEqualByComparingTo("2728000");
        assertThat(ind25.calculation().comparison().hraExemption()).isEqualByComparingTo("318000");
        assertThat(ind25.calculation().comparison().newRegime().standardDeduction()).isEqualByComparingTo("75000");
        assertThat(ind25.calculation().comparison().newRegime().totalTaxLiability()).isEqualByComparingTo("390936");

        // 2. Individual FY 2023-24 -> AY 2024-25 (different new-regime standard deduction 50000 and slabs)
        CalculationEnvelope<EngineModels.IndividualEngineOutput> ind23 = adapter.calculateIndividual(
                "FY 2023-24",
                new EngineModels.IndividualEngineInput(sampleSalary(), sampleDeductions(), true, "new")
        );
        assertThat(ind23.metadata().assessmentYear()).isEqualTo("AY 2024-25");
        assertThat(ind23.calculation().comparison().newRegime().standardDeduction()).isEqualByComparingTo("50000");
        assertThat(ind23.calculation().comparison().newRegime().totalTaxLiability())
                .isGreaterThan(ind25.calculation().comparison().newRegime().totalTaxLiability());

        // 3. Gig FY 2025-26 (44ADA 50% presumptive)
        CalculationEnvelope<EngineModels.GigEngineOutput> gig = adapter.calculateGig(
                "FY 2025-26",
                new EngineModels.GigEngineInput(
                        new EngineModels.GigProfilePayload(
                                "Product Designer",
                                "44ADA",
                                false,
                                new BigDecimal("2000000"),
                                new EngineModels.QuarterlyAdvancePaidPayload(
                                        new BigDecimal("15000"), new BigDecimal("20000"),
                                        new BigDecimal("15000"), BigDecimal.ZERO),
                                List.of(new EngineModels.GigStreamPayload(
                                        "gig-1", "FinStack", "Freelance Retainer",
                                        new BigDecimal("88000"), new BigDecimal("704000"),
                                        new BigDecimal("10"), "194J", true)),
                                List.of(new EngineModels.GigExpensePayload(
                                        "exp-1", "SaaS", "Cloud", new BigDecimal("76400"), new BigDecimal("100")))
                        ),
                        sampleDeductions(),
                        "new"
                )
        );
        assertThat(gig.metadata().financialYear()).isEqualTo("FY 2025-26");
        assertThat(gig.calculation().annualGrossReceipts()).isEqualByComparingTo("1056000");
        assertThat(gig.calculation().presumptive44ADATaxable()).isEqualByComparingTo("528000");
        assertThat(gig.calculation().tds194Credit()).isEqualByComparingTo("105600");
        assertThat(gig.calculation().advanceSchedule()).hasSize(1);

        // 4. Corporate FY 2025-26 (115BAA 25.168% vs standard 25%)
        CalculationEnvelope<EngineModels.CorporateEngineOutput> corp = adapter.calculateCorporate(
                "FY 2025-26",
                new EngineModels.CorporateEngineInput(
                        new EngineModels.CorporateProfilePayload(
                                "TechVista Cloud Systems Pvt. Ltd.",
                                "U72900KA2020PTC138412",
                                "29AABCT8492K1Z4",
                                "BLRT10492F",
                                "2020-04-16",
                                "115BAA",
                                new BigDecimal("68500000"),
                                new BigDecimal("19400000"),
                                new BigDecimal("2850000"),
                                new BigDecimal("1420000"),
                                new BigDecimal("54200000"),
                                new BigDecimal("3600000"),
                                new BigDecimal("1480000"),
                                List.of(new EngineModels.CorporateDepartmentPayload(
                                        "d1", "Engineering", 18,
                                        new BigDecimal("1640000"), new BigDecimal("238000"), new BigDecimal("108000"))),
                                List.of(new EngineModels.CorporateGstQuarterPayload(
                                        "Q1 (Apr–Jun)", new BigDecimal("2840000"),
                                        new BigDecimal("1120000"), "Filed (GSTR-3B)"))
                        )
                )
        );
        assertThat(corp.metadata().assessmentYear()).isEqualTo("AY 2026-27");
        assertThat(corp.calculation().ebitda()).isEqualByComparingTo("29420000");
        assertThat(corp.calculation().taxableCorporateProfit()).isEqualByComparingTo("25150000");
        assertThat(corp.calculation().sec115BAA().totalTax()).isEqualByComparingTo("6329752");
        assertThat(corp.calculation().standardRegime().totalTax()).isEqualByComparingTo("6996730");
        assertThat(corp.calculation().gstSummary().netGstPayable()).isEqualByComparingTo("1720000");
    }

    @Test
    void rejectsUnsupportedOrAmbiguousFinancialYearsFailClosed() {
        NodeTaxRulesEngineAdapter adapter = realAdapter(5000);
        EngineModels.IndividualEngineInput input = new EngineModels.IndividualEngineInput(
                sampleSalary(), sampleDeductions(), true, "new");

        for (String badYear : new String[]{"2026-27", "FY 2026-27", "AY 2026-27", "", "  "}) {
            assertThatThrownBy(() -> adapter.calculateIndividual(badYear, input))
                    .isInstanceOf(UnsupportedTaxYearException.class);
        }
    }

    @Test
    void failsSafelyWhenExecutableMissingOrEnginePathMissing() {
        RulesEngineProperties badExec = new RulesEngineProperties();
        badExec.setExecutable("nonexistent-node-binary-xyz");
        badExec.setAdapterScript("node-adapter/tax-engine-adapter.mjs");
        badExec.setEngineScript("../TaxSphere/src/utils/indianTaxEngine.ts");
        NodeTaxRulesEngineAdapter execAdapter = new NodeTaxRulesEngineAdapter(badExec, objectMapper);

        EngineModels.IndividualEngineInput input = new EngineModels.IndividualEngineInput(
                sampleSalary(), sampleDeductions(), true, "new");

        assertThatThrownBy(() -> execAdapter.calculateIndividual("FY 2025-26", input))
                .isInstanceOf(RulesEngineUnavailableException.class)
                .hasMessageContaining("Unable to launch");

        RulesEngineProperties badEngine = new RulesEngineProperties();
        badEngine.setExecutable("node");
        badEngine.setAdapterScript("node-adapter/tax-engine-adapter.mjs");
        badEngine.setEngineScript("nonexistent/indianTaxEngine.ts");
        NodeTaxRulesEngineAdapter missingEngineAdapter = new NodeTaxRulesEngineAdapter(badEngine, objectMapper);

        assertThatThrownBy(() -> missingEngineAdapter.calculateIndividual("FY 2025-26", input))
                .isInstanceOf(RulesEngineUnavailableException.class);
    }

    @Test
    void enforcesBoundedExecutionTimeoutAndHandlesMalformedOutput(@TempDir Path tempDir) throws Exception {
        Path slowScript = tempDir.resolve("slow-adapter.mjs");
        Files.writeString(slowScript, "setTimeout(() => {}, 5000);\n");

        RulesEngineProperties slowProps = new RulesEngineProperties();
        slowProps.setExecutable("node");
        slowProps.setAdapterScript(slowScript.toString());
        slowProps.setEngineScript("../TaxSphere/src/utils/indianTaxEngine.ts");
        slowProps.setTimeoutMs(150);
        NodeTaxRulesEngineAdapter slowAdapter = new NodeTaxRulesEngineAdapter(slowProps, objectMapper);

        EngineModels.IndividualEngineInput input = new EngineModels.IndividualEngineInput(
                sampleSalary(), sampleDeductions(), true, "new");

        assertThatThrownBy(() -> slowAdapter.calculateIndividual("FY 2025-26", input))
                .isInstanceOf(RulesEngineUnavailableException.class)
                .hasMessageContaining("timed out");

        Path brokenScript = tempDir.resolve("broken-adapter.mjs");
        Files.writeString(brokenScript, "process.stdout.write('not-json'); process.exit(0);\n");

        RulesEngineProperties brokenProps = new RulesEngineProperties();
        brokenProps.setExecutable("node");
        brokenProps.setAdapterScript(brokenScript.toString());
        brokenProps.setEngineScript("../TaxSphere/src/utils/indianTaxEngine.ts");
        brokenProps.setTimeoutMs(2000);
        NodeTaxRulesEngineAdapter brokenAdapter = new NodeTaxRulesEngineAdapter(brokenProps, objectMapper);

        assertThatThrownBy(() -> brokenAdapter.calculateIndividual("FY 2025-26", input))
                .isInstanceOf(RulesEngineUnavailableException.class);
    }
}
