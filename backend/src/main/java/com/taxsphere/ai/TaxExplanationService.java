package com.taxsphere.ai;

import com.taxsphere.audit.AuditLogService;
import com.taxsphere.audit.AuditOutcome;
import com.taxsphere.consent.ConsentPurpose;
import com.taxsphere.consent.ConsentService;
import com.taxsphere.finance.FinanceSupport;
import com.taxsphere.organization.OrganizationAuthorizationService;
import com.taxsphere.rulesengine.*;
import com.taxsphere.security.AuthenticatedUser;
import com.taxsphere.user.UserAccount;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.util.LinkedHashMap;
import java.util.Map;
import java.util.UUID;

/**
 * Explains deterministic tax calculations via local Ollama while preserving calculation authority
 * strictly inside {@link TaxCalculationService} and gating financial context behind {@link ConsentPurpose#AI_FINANCIAL_CONTEXT}.
 */
@Service
public class TaxExplanationService {

    private static final String DISCLAIMER =
            "Informational explanation only; deterministic figures come strictly from the TaxSphere rules engine and are not legal or filing advice.";

    private final OllamaClient ollamaClient;
    private final OllamaProperties properties;
    private final TaxCalculationService taxCalculationService;
    private final ConsentService consentService;
    private final OrganizationAuthorizationService organizationAuthorizationService;
    private final FinanceSupport financeSupport;
    private final AuditLogService auditLogService;

    public TaxExplanationService(
            OllamaClient ollamaClient,
            OllamaProperties properties,
            TaxCalculationService taxCalculationService,
            ConsentService consentService,
            OrganizationAuthorizationService organizationAuthorizationService,
            FinanceSupport financeSupport,
            AuditLogService auditLogService) {
        this.ollamaClient = ollamaClient;
        this.properties = properties;
        this.taxCalculationService = taxCalculationService;
        this.consentService = consentService;
        this.organizationAuthorizationService = organizationAuthorizationService;
        this.financeSupport = financeSupport;
        this.auditLogService = auditLogService;
    }

    @Transactional(readOnly = true)
    public AiStatusResponse getStatus(AuthenticatedUser principal) {
        financeSupport.requireActiveUser(principal);
        OllamaClient.ProbeResult probe = ollamaClient.probe();
        String mode = (probe.reachable() && probe.modelInstalled()) ? "LIVE_OLLAMA" : "FALLBACK_ONLY";
        return new AiStatusResponse(
                properties.isEnabled(),
                mode,
                "OLLAMA_LOCAL",
                properties.getBaseUrl(),
                properties.getModel(),
                probe.reachable(),
                probe.modelInstalled(),
                probe.installedModels(),
                probe.reason()
        );
    }

    @Transactional
    public AiExplanationResponse<EngineModels.IndividualEngineOutput> explainIndividual(
            AuthenticatedUser principal,
            AiExplanationRequest request) {
        UserAccount user = financeSupport.requireActiveUser(principal);
        boolean includeContext = request.shouldIncludeFinancialContext();

        if (!includeContext) {
            return explainWithoutFinancialContext(user.getId(), null, "INDIVIDUAL", request);
        }

        String fy = requireExplicitSupportedYear(request.financialYear());
        consentService.requireUserConsent(user.getId(), ConsentPurpose.AI_FINANCIAL_CONTEXT);

        CalculationEnvelope<EngineModels.IndividualEngineOutput> calc =
                taxCalculationService.calculateIndividual(principal, fy);
        String summaryContext = summarizeIndividual(calc);
        String fallbackText = buildIndividualFallback(calc);

        return executeAndWrap(
                user.getId(),
                null,
                "INDIVIDUAL",
                fy,
                request.question(),
                summaryContext,
                fallbackText,
                calc
        );
    }

    @Transactional
    public AiExplanationResponse<EngineModels.GigEngineOutput> explainGig(
            AuthenticatedUser principal,
            AiExplanationRequest request) {
        UserAccount user = financeSupport.requireActiveUser(principal);
        boolean includeContext = request.shouldIncludeFinancialContext();

        if (!includeContext) {
            return explainWithoutFinancialContext(user.getId(), null, "GIG", request);
        }

        String fy = requireExplicitSupportedYear(request.financialYear());
        consentService.requireUserConsent(user.getId(), ConsentPurpose.AI_FINANCIAL_CONTEXT);

        CalculationEnvelope<EngineModels.GigEngineOutput> calc =
                taxCalculationService.calculateGig(principal, fy);
        String summaryContext = summarizeGig(calc);
        String fallbackText = buildGigFallback(calc);

        return executeAndWrap(
                user.getId(),
                null,
                "GIG",
                fy,
                request.question(),
                summaryContext,
                fallbackText,
                calc
        );
    }

    @Transactional
    public AiExplanationResponse<EngineModels.CorporateEngineOutput> explainCorporate(
            AuthenticatedUser principal,
            UUID organizationId,
            AiExplanationRequest request) {
        organizationAuthorizationService.requireActiveMember(principal, organizationId);
        boolean includeContext = request.shouldIncludeFinancialContext();

        if (!includeContext) {
            return explainWithoutFinancialContext(principal.userId(), organizationId, "CORPORATE", request);
        }

        String fy = requireExplicitSupportedYear(request.financialYear());
        consentService.requireOrganizationConsent(organizationId, ConsentPurpose.AI_FINANCIAL_CONTEXT);

        CalculationEnvelope<EngineModels.CorporateEngineOutput> calc =
                taxCalculationService.calculateCorporate(principal, organizationId, fy);
        String summaryContext = summarizeCorporate(calc);
        String fallbackText = buildCorporateFallback(calc);

        return executeAndWrap(
                principal.userId(),
                organizationId,
                "CORPORATE",
                fy,
                request.question(),
                summaryContext,
                fallbackText,
                calc
        );
    }

    private <T> AiExplanationResponse<T> explainWithoutFinancialContext(
            UUID actorUserId,
            UUID organizationId,
            String workflow,
            AiExplanationRequest request) {
        String systemPrompt = """
                You are TaxSphere AI for Indian tax workflows (%s).
                The user chose NOT to attach personal or organization financial records.
                Rules:
                1. Provide high-level educational explanations only; do not invent personal numbers or tax liability amounts.
                2. Clearly state that no account financial figures were included and remind users to consult a Chartered Accountant for filing decisions.
                """.formatted(workflow);

        OllamaClient.ChatCompletionResult chatResult = ollamaClient.chat(systemPrompt, request.question());
        boolean fallbackUsed = !chatResult.succeeded();
        String engine = fallbackUsed ? "DETERMINISTIC_FALLBACK" : "LOCAL_OLLAMA";
        String model = fallbackUsed ? "none" : properties.getModel();
        String explanation = fallbackUsed
                ? "Local Ollama is currently unavailable (" + chatResult.failureReason()
                + "), and no financial context was attached. Grant AI_FINANCIAL_CONTEXT consent and set includeFinancialContext=true to explain deterministic calculations."
                : chatResult.content();

        recordAudit(actorUserId, organizationId, workflow, request.financialYear(), false, engine, fallbackUsed);
        return new AiExplanationResponse<>(
                workflow,
                engine,
                model,
                fallbackUsed,
                chatResult.failureReason(),
                false,
                explanation,
                DISCLAIMER,
                null
        );
    }

    private <T> AiExplanationResponse<T> executeAndWrap(
            UUID actorUserId,
            UUID organizationId,
            String workflow,
            String financialYear,
            String question,
            String summaryContext,
            String fallbackText,
            CalculationEnvelope<T> deterministicResult) {
        String systemPrompt = """
                You are TaxSphere AI, an educational Indian tax explanation assistant (%s).
                Rules:
                1. Explain the verified deterministic figures supplied below concisely.
                2. NEVER alter, recompute, or contradict the deterministic INR amounts, recommended regime, or financial/assessment year labels.
                3. Do not claim legal certainty or direct e-filing authority; advise verifying with a Chartered Accountant.

                === VERIFIED DETERMINISTIC RESULTS ===
                %s
                """.formatted(workflow, summaryContext);

        OllamaClient.ChatCompletionResult chatResult = ollamaClient.chat(systemPrompt, question);
        boolean fallbackUsed = !chatResult.succeeded();
        String engine = fallbackUsed ? "DETERMINISTIC_FALLBACK" : "LOCAL_OLLAMA";
        String model = fallbackUsed ? "none" : properties.getModel();
        String explanation = fallbackUsed
                ? "[Fallback Notice: " + chatResult.failureReason() + "]\n" + fallbackText
                : chatResult.content();

        recordAudit(actorUserId, organizationId, workflow, financialYear, true, engine, fallbackUsed);
        return new AiExplanationResponse<>(
                workflow,
                engine,
                model,
                fallbackUsed,
                chatResult.failureReason(),
                true,
                explanation,
                DISCLAIMER,
                deterministicResult
        );
    }

    private void recordAudit(
            UUID actorUserId,
            UUID organizationId,
            String workflow,
            String financialYear,
            boolean includeContext,
            String engine,
            boolean fallbackUsed) {
        Map<String, Object> metadata = new LinkedHashMap<>();
        metadata.put("workflow", workflow);
        if (financialYear != null) {
            metadata.put("financialYear", financialYear);
        }
        metadata.put("financialContextIncluded", includeContext);
        metadata.put("engine", engine);
        metadata.put("fallbackUsed", fallbackUsed);
        auditLogService.record(
                actorUserId,
                organizationId,
                "AI_EXPLANATION_GENERATED",
                "AI_EXPLANATION",
                workflow,
                AuditOutcome.SUCCESS,
                metadata
        );
    }

    private String requireExplicitSupportedYear(String rawYear) {
        String trimmed = FinanceSupport.normalizeText(rawYear);
        if (trimmed == null || !NodeTaxRulesEngineAdapter.SUPPORTED_FINANCIAL_YEARS.containsKey(trimmed)) {
            throw new UnsupportedTaxYearException(
                    "Unsupported financialYear '" + rawYear
                            + "'. Supported values: FY 2023-24, FY 2024-25, FY 2025-26.");
        }
        return trimmed;
    }

    private String summarizeIndividual(CalculationEnvelope<EngineModels.IndividualEngineOutput> calc) {
        EngineModels.TaxComparisonOutput c = calc.calculation().comparison();
        return """
                FinancialYear: %s, AssessmentYear: %s, RuleVersion: %s
                GrossAnnualIncome: Rs.%s
                HraExemption: Rs.%s, LtaExemption: Rs.%s, ProfessionalTaxDeduction: Rs.%s
                OldRegimeTaxableIncome: Rs.%s, OldRegimeTotalTax: Rs.%s
                NewRegimeTaxableIncome: Rs.%s, NewRegimeTotalTax: Rs.%s
                RecommendedRegime: %s, SavingsAmount: Rs.%s
                TotalTaxPaidSoFar: Rs.%s, NetTaxPayableOrRefund: Rs.%s
                """.formatted(
                calc.metadata().financialYear(), calc.metadata().assessmentYear(), calc.metadata().ruleVersion(),
                c.newRegime().grossAnnualIncome(), c.hraExemption(), c.ltaExemption(), c.professionalTaxDeduction(),
                c.oldRegime().taxableIncome(), c.oldRegime().totalTaxLiability(),
                c.newRegime().taxableIncome(), c.newRegime().totalTaxLiability(),
                c.recommendedRegime(), c.savingsAmount(),
                c.totalTaxPaidSoFar(), c.netTaxPayableOrRefund()
        );
    }

    private String buildIndividualFallback(CalculationEnvelope<EngineModels.IndividualEngineOutput> calc) {
        EngineModels.TaxComparisonOutput c = calc.calculation().comparison();
        return "Deterministic summary for %s (%s): Gross Annual Income Rs.%s. Old Regime tax is Rs.%s vs New Regime tax Rs.%s (Recommended: %s, savings Rs.%s). Credits paid so far: Rs.%s; net payable/refund: Rs.%s."
                .formatted(
                        calc.metadata().financialYear(), calc.metadata().assessmentYear(),
                        c.newRegime().grossAnnualIncome(), c.oldRegime().totalTaxLiability(),
                        c.newRegime().totalTaxLiability(), c.recommendedRegime(), c.savingsAmount(),
                        c.totalTaxPaidSoFar(), c.netTaxPayableOrRefund()
                );
    }

    private String summarizeGig(CalculationEnvelope<EngineModels.GigEngineOutput> calc) {
        EngineModels.GigEngineOutput g = calc.calculation();
        return """
                FinancialYear: %s, AssessmentYear: %s, RuleVersion: %s
                AnnualGrossReceipts: Rs.%s, ActiveTaxableProfit: Rs.%s
                OldRegimeTax: Rs.%s, NewRegimeTax: Rs.%s, RecommendedRegime: %s, Savings: Rs.%s
                Tds194Credit: Rs.%s, AdvanceTaxPaidTotal: Rs.%s, NetPayableOrRefund: Rs.%s
                GstUtilizationPct: %s%%, GstThresholdCrossed: %s
                """.formatted(
                calc.metadata().financialYear(), calc.metadata().assessmentYear(), calc.metadata().ruleVersion(),
                g.annualGrossReceipts(), g.activeTaxableProfit(),
                g.oldRegimeTax(), g.newRegimeTax(), g.recommendedRegime(), g.savingsAmount(),
                g.tds194Credit(), g.advanceTaxPaidTotal(), g.netPayableOrRefund(),
                g.gstUtilizationPct(), g.gstThresholdCrossed()
        );
    }

    private String buildGigFallback(CalculationEnvelope<EngineModels.GigEngineOutput> calc) {
        EngineModels.GigEngineOutput g = calc.calculation();
        return "Deterministic Gig summary for %s (%s): Annualized Gross Receipts Rs.%s, Active Taxable Profit Rs.%s. New Regime tax Rs.%s vs Old Regime tax Rs.%s (Recommended: %s). TDS credit Rs.%s + Advance tax Rs.%s; net payable/refund Rs.%s."
                .formatted(
                        calc.metadata().financialYear(), calc.metadata().assessmentYear(),
                        g.annualGrossReceipts(), g.activeTaxableProfit(),
                        g.newRegimeTax(), g.oldRegimeTax(), g.recommendedRegime(),
                        g.tds194Credit(), g.advanceTaxPaidTotal(), g.netPayableOrRefund()
                );
    }

    private String summarizeCorporate(CalculationEnvelope<EngineModels.CorporateEngineOutput> calc) {
        EngineModels.CorporateEngineOutput c = calc.calculation();
        return """
                FinancialYear: %s, AssessmentYear: %s, RuleVersion: %s
                AnnualRevenue: Rs.%s, Ebitda: Rs.%s, TaxableCorporateProfit: Rs.%s
                Sec115BAATotalTax: Rs.%s, StandardRegimeTotalTax: Rs.%s
                RecommendedSection: %s, RegimeSavings: Rs.%s
                TotalCreditsAndAdvance: Rs.%s, NetCorporateTaxPayable: Rs.%s
                TotalOutputGst: Rs.%s, TotalInputCredit: Rs.%s, NetGstPayable: Rs.%s
                """.formatted(
                calc.metadata().financialYear(), calc.metadata().assessmentYear(), calc.metadata().ruleVersion(),
                c.annualRevenue(), c.ebitda(), c.taxableCorporateProfit(),
                c.sec115BAA().totalTax(), c.standardRegime().totalTax(),
                c.recommendedSection(), c.regimeSavings(),
                c.totalCreditsAndAdvance(), c.netCorporateTaxPayable(),
                c.gstSummary().totalOutputGst(), c.gstSummary().totalInputCredit(), c.gstSummary().netGstPayable()
        );
    }

    private String buildCorporateFallback(CalculationEnvelope<EngineModels.CorporateEngineOutput> calc) {
        EngineModels.CorporateEngineOutput c = calc.calculation();
        return "Deterministic Corporate summary for %s (%s): Annual Revenue Rs.%s, Taxable Profit Rs.%s. Sec 115BAA tax Rs.%s vs Standard Regime Rs.%s (Recommended: %s, savings Rs.%s). Net Corporate Tax Payable Rs.%s; Net GST Payable Rs.%s."
                .formatted(
                        calc.metadata().financialYear(), calc.metadata().assessmentYear(),
                        c.annualRevenue(), c.taxableCorporateProfit(),
                        c.sec115BAA().totalTax(), c.standardRegime().totalTax(),
                        c.recommendedSection(), c.regimeSavings(),
                        c.netCorporateTaxPayable(), c.gstSummary().netGstPayable()
                );
    }
}
