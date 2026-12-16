package com.taxsphere.chatbot;

import com.fasterxml.jackson.databind.ObjectMapper;
import com.taxsphere.advisor.RegimeComparisonResponse;
import com.taxsphere.advisor.TaxAdvisorService;
import com.taxsphere.advisor.TaxProfile;
import com.taxsphere.advisor.TaxProfileRequest;
import com.taxsphere.corporate.AuditReportResponse;
import com.taxsphere.corporate.CorporateReconciliationService;
import com.taxsphere.gig.GigAutopilotService;
import com.taxsphere.platform.PlatformAlert;
import com.taxsphere.platform.PlatformAlertService;
import com.taxsphere.platform.TaxRuleConfig;
import com.taxsphere.platform.TaxRuleRepository;
import org.springframework.ai.tool.annotation.Tool;
import org.springframework.ai.tool.annotation.ToolParam;

import java.math.BigDecimal;
import java.util.List;
import java.util.Map;
import java.util.Optional;

/**
 * Per-request Spring AI @Tool provider bound strictly to the authenticated user's tenantId and role.
 * Binding identity in Java prevents prompt-injection attempts from querying another tenant's data.
 */
public class TaxSphereUserTools {

    private final String tenantId;
    private final String role;
    private final TaxAdvisorService advisorService;
    private final GigAutopilotService gigService;
    private final CorporateReconciliationService corporateService;
    private final PlatformAlertService alertService;
    private final TaxRuleRepository taxRuleRepository;
    private final ObjectMapper objectMapper;

    public TaxSphereUserTools(
            String tenantId,
            String role,
            TaxAdvisorService advisorService,
            GigAutopilotService gigService,
            CorporateReconciliationService corporateService,
            PlatformAlertService alertService,
            TaxRuleRepository taxRuleRepository,
            ObjectMapper objectMapper) {
        this.tenantId = tenantId;
        this.role = role;
        this.advisorService = advisorService;
        this.gigService = gigService;
        this.corporateService = corporateService;
        this.alertService = alertService;
        this.taxRuleRepository = taxRuleRepository;
        this.objectMapper = objectMapper;
    }

    @Tool(description = "Fetch the currently logged-in user's saved personal tax profile (salary, age, risk comfort, investments, last recommended regime).")
    public String getMySavedTaxProfile() {
        Optional<TaxProfile> profile = advisorService.getSavedProfile(tenantId);
        if (profile.isEmpty()) {
            return "No saved tax profile found yet for user " + tenantId + ". Ask the user for their salary, age, and deductions to simulate a comparison.";
        }
        return toJson(profile.get());
    }

    @Tool(description = "Run an exact deterministic BigDecimal Old vs New Tax Regime calculation for AY 2026-27 (including senior slabs, Section 87A rebate, marginal relief, and 4% cess). Always use this tool for tax math instead of computing manually.")
    public String calculateTaxRegimeComparison(
            @ToolParam(description = "Annual salary income in INR, e.g. 1450000") BigDecimal annualSalary,
            @ToolParam(description = "Secondary non-salary income in INR (dividends, interest, consulting). Use 0 if none.") BigDecimal secondaryIncome,
            @ToolParam(description = "Taxpayer age in years, e.g. 29 or 65") int age,
            @ToolParam(description = "Section 80C investments in INR (max 150000). Use 0 if none.") BigDecimal section80C,
            @ToolParam(description = "Section 80D health insurance in INR. Use 0 if none.") BigDecimal section80D,
            @ToolParam(description = "Section 80CCD(1B) NPS contribution in INR (max 50000). Use 0 if none.") BigDecimal nps80CCD1B,
            @ToolParam(description = "HRA exemption amount in INR. Use 0 if none.") BigDecimal hraExemption) {
        TaxProfileRequest req = new TaxProfileRequest(
                annualSalary != null ? annualSalary : BigDecimal.ZERO,
                secondaryIncome != null ? secondaryIncome : BigDecimal.ZERO,
                BigDecimal.ZERO,
                BigDecimal.ZERO,
                Math.max(age, 18),
                "MODERATE",
                "Tax Optimization",
                section80C != null ? section80C : BigDecimal.ZERO,
                section80D != null ? section80D : BigDecimal.ZERO,
                nps80CCD1B != null ? nps80CCD1B : BigDecimal.ZERO,
                BigDecimal.ZERO,
                hraExemption != null ? hraExemption : BigDecimal.ZERO
        );
        RegimeComparisonResponse resp = advisorService.previewRegimeComparison(req);
        return toJson(resp);
    }

    @Tool(description = "Fetch the currently logged-in gig worker's Tax Wallet balance, merged cross-platform income, platform breakdown, and quarterly advance-tax deadlines.")
    public String getMyGigTaxWallet() {
        if (!"GIG".equalsIgnoreCase(role) && !"ADMIN".equalsIgnoreCase(role)) {
            return "Access restricted: Tax Wallet lookup is available for GIG or ADMIN roles. Current role is " + role + ".";
        }
        String targetUser = "ADMIN".equalsIgnoreCase(role) ? "gig-user-01" : tenantId;
        Map<String, Object> summary = gigService.getWalletSummary(targetUser, null);
        return toJson(summary);
    }

    @Tool(description = "Fetch the currently logged-in corporate finance user's GST audit report summary, flagged invoices, category breakdown, and open risk alerts.")
    public String getMyCorporateAuditSummary() {
        if (!"CORPORATE".equalsIgnoreCase(role) && !"ADMIN".equalsIgnoreCase(role)) {
            return "Access restricted: Corporate audit report is available for CORPORATE or ADMIN roles. Current role is " + role + ".";
        }
        String companyId = "ADMIN".equalsIgnoreCase(role) ? "ACME-IND" : tenantId;
        AuditReportResponse report = corporateService.generateAuditReport(companyId);
        List<PlatformAlert> alerts = alertService.getAlertsForModuleTenant("CORPORATE", companyId);
        return toJson(Map.of("auditReport", report, "openAlertsCount", alerts.size(), "recentAlerts", alerts.stream().limit(5).toList()));
    }

    @Tool(description = "Fetch the currently active annual TaxSphere tax rule configuration (standard deductions, 80C/80D/NPS/24b caps, rebate limits, cess rate, and GST tolerance).")
    public String getActiveAnnualTaxRules() {
        TaxRuleConfig rules = taxRuleRepository.findFirstByActiveTrueOrderByAssessmentYearDesc()
                .orElseGet(TaxRuleConfig::defaultRules);
        return toJson(rules);
    }

    private String toJson(Object obj) {
        try {
            return objectMapper.writeValueAsString(obj);
        } catch (Exception e) {
            return String.valueOf(obj);
        }
    }
}
