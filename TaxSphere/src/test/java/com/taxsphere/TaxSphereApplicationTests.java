package com.taxsphere;

import com.taxsphere.advisor.RegimeComparisonResponse;
import com.taxsphere.advisor.TaxAdvisorService;
import com.taxsphere.advisor.TaxProfileRequest;
import com.taxsphere.chatbot.TaxKnowledgeRetriever;
import com.taxsphere.corporate.*;
import com.taxsphere.gig.GigAutopilotService;
import com.taxsphere.gig.HmacSignatureVerifier;
import com.taxsphere.gig.PayoutWebhookEvent;
import com.taxsphere.platform.PlatformAlertService;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.autoconfigure.web.servlet.AutoConfigureMockMvc;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.http.MediaType;
import org.springframework.test.web.servlet.MockMvc;

import java.math.BigDecimal;
import java.time.LocalDate;
import java.util.List;
import java.util.Map;

import static org.assertj.core.api.Assertions.assertThat;
import static org.springframework.security.test.web.servlet.request.SecurityMockMvcRequestPostProcessors.httpBasic;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

@SpringBootTest
@AutoConfigureMockMvc
class TaxSphereApplicationTests {

    @Autowired private CorporateReconciliationService corporateService;
    @Autowired private TaxAdvisorService advisorService;
    @Autowired private GigAutopilotService gigService;
    @Autowired private HmacSignatureVerifier hmacVerifier;
    @Autowired private PlatformAlertService alertService;
    @Autowired private TaxKnowledgeRetriever knowledgeRetriever;
    @Autowired private MockMvc mockMvc;

    @Test
    void moduleA_categorizesAndFlagsGstMismatchDuplicateAndGstr2bGap() {
        ErpInvoiceDto valid = new ErpInvoiceDto(
                "TEST-CORP", "23AABCU9603R1ZM", "INV-T1", "2026-27", LocalDate.now(),
                new BigDecimal("100000"), new BigDecimal("18"), new BigDecimal("18000"), new BigDecimal("118000"),
                "AWS Cloud Server Hosting", "998315", true, "TALLY");
        ErpInvoiceDto dupAndMismatch = new ErpInvoiceDto(
                "TEST-CORP", "23AABCU9603R1ZM", "INV-T1", "2026-27", LocalDate.now(),
                new BigDecimal("100000"), new BigDecimal("18"), new BigDecimal("12000"), new BigDecimal("112000"),
                "Duplicate Freight Logistics", "996511", false, "TALLY");

        List<InvoiceRecord> saved = corporateService.reconcileBatch(List.of(valid, dupAndMismatch));
        assertThat(saved.get(0).getStatus()).isEqualTo(InvoiceStatus.MATCHED);
        assertThat(saved.get(0).getLedgerCategory()).isEqualTo(LedgerCategory.CLOUD_AND_SAAS);
        assertThat(saved.get(1).getAllFlags()).contains("DUPLICATE", "GST_MISMATCH", "GSTR2B_GAP");
        assertThat(alertService.getAlertsForModuleTenant("CORPORATE", "TEST-CORP")).isNotEmpty();
    }

    @Test
    void moduleB_appliesSeniorSlabsAndNewRegimeMarginalReliefAndPersistsProfile() {
        TaxProfileRequest marginalReq = new TaxProfileRequest(
                new BigDecimal("1285000"), BigDecimal.ZERO, BigDecimal.ZERO, BigDecimal.ZERO,
                32, "HIGH", "Wealth Creation",
                new BigDecimal("150000"), new BigDecimal("25000"), BigDecimal.ZERO, BigDecimal.ZERO, BigDecimal.ZERO);

        RegimeComparisonResponse resp = advisorService.compareAndSaveProfile("test-advisor-user", marginalReq);
        assertThat(resp.marginalReliefApplied()).isTrue();
        assertThat(resp.newRegimeTotalTax()).isEqualByComparingTo(new BigDecimal("10400.00"));
        assertThat(advisorService.getSavedProfile("test-advisor-user")).isPresent();
    }

    @Test
    void moduleC_verifiesHmacEnforcesIdempotencyAndMergesPlatforms() {
        String sampleBody = "{\"test\":true}";
        String sig = hmacVerifier.computeHmacSha256(sampleBody);
        assertThat(hmacVerifier.isValid(sampleBody, sig)).isTrue();
        assertThat(hmacVerifier.isValid(sampleBody, "invalid-sig")).isFalse();

        PayoutWebhookEvent e1 = new PayoutWebhookEvent("TX-UNIT-1", "gig-unit-user", "Zomato", new BigDecimal("10000"), "2026-27");
        PayoutWebhookEvent e2 = new PayoutWebhookEvent("TX-UNIT-2", "gig-unit-user", "UrbanCompany", new BigDecimal("15000"), "2026-27");

        Map<String, Object> first = gigService.processPayoutWebhook(e1);
        Map<String, Object> duplicate = gigService.processPayoutWebhook(e1);
        gigService.processPayoutWebhook(e2);

        assertThat(first.get("status")).isEqualTo("PARKED");
        assertThat(duplicate.get("status")).isEqualTo("DUPLICATE_IGNORED");

        Map<String, Object> summary = gigService.getWalletSummary("gig-unit-user", "2026-27");
        assertThat((BigDecimal) summary.get("totalMergedGrossIncome")).isEqualByComparingTo(new BigDecimal("25000.00"));
    }

    @Test
    void sharedPlatform_enforcesRbacAndTenantBoundaries() throws Exception {
        mockMvc.perform(get("/api/v1/corporate/audit-report/ACME-IND").with(httpBasic("corp", "corp123")))
                .andExpect(status().isOk());
        mockMvc.perform(get("/api/v1/corporate/audit-report/OTHER-CORP").with(httpBasic("corp", "corp123")))
                .andExpect(status().isForbidden());
        mockMvc.perform(get("/api/v1/admin/health").with(httpBasic("corp", "corp123")))
                .andExpect(status().isForbidden());
        mockMvc.perform(get("/api/v1/admin/health").with(httpBasic("admin", "admin123")))
                .andExpect(status().isOk());
    }

    @Test
    void chatbot_enforcesAuthRetrievesRagDocsAndPersistsHistory() throws Exception {
        assertThat(knowledgeRetriever.getChunkCount()).isGreaterThanOrEqualTo(10);
        assertThat(knowledgeRetriever.retrieve("Section 87A marginal relief above 12 lakh", 2))
                .isNotEmpty();

        // Unauthenticated chat blocked
        mockMvc.perform(post("/api/v1/chat")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"message\":\"Explain marginal relief\"}"))
                .andExpect(status().isUnauthorized());

        // Authenticated chat works (offline RAG fallback when GEMINI_API_KEY is unset) and stores history
        mockMvc.perform(post("/api/v1/chat")
                        .with(httpBasic("salaried", "salaried123"))
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"message\":\"How does Section 87A marginal relief work?\",\"sessionId\":\"unit-sess-1\"}"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.sessionId").value("unit-sess-1"))
                .andExpect(jsonPath("$.reply").isNotEmpty())
                .andExpect(jsonPath("$.sourcesUsed").isArray());

        mockMvc.perform(get("/api/v1/chat/history/unit-sess-1").with(httpBasic("salaried", "salaried123")))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.length()").value(2));
    }
}
