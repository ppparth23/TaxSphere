package com.taxsphere.ai;

import com.sun.net.httpserver.HttpServer;
import com.taxsphere.audit.AuditLog;
import com.taxsphere.audit.AuditLogRepository;
import com.taxsphere.audit.AuditLogService;
import com.taxsphere.config.CorsConfig;
import com.taxsphere.consent.*;
import com.taxsphere.error.GlobalExceptionHandler;
import com.taxsphere.finance.FinanceSupport;
import com.taxsphere.organization.*;
import com.taxsphere.profile.ResidencyStatus;
import com.taxsphere.profile.TaxRegime;
import com.taxsphere.profile.UserProfile;
import com.taxsphere.profile.UserProfileRepository;
import com.taxsphere.rulesengine.NodeTaxRulesEngineAdapter;
import com.taxsphere.rulesengine.TaxCalculationService;
import com.taxsphere.security.JwtAuthenticationFilter;
import com.taxsphere.security.JwtService;
import com.taxsphere.security.SecurityConfig;
import com.taxsphere.security.SecurityProblemHandlers;
import com.taxsphere.taxinput.corporate.*;
import com.taxsphere.taxinput.gig.*;
import com.taxsphere.taxinput.individual.*;
import com.taxsphere.user.UserAccount;
import com.taxsphere.user.UserAccountRepository;
import org.junit.jupiter.api.AfterAll;
import org.junit.jupiter.api.BeforeAll;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.autoconfigure.web.servlet.WebMvcTest;
import org.springframework.context.annotation.Import;
import org.springframework.http.HttpHeaders;
import org.springframework.http.MediaType;
import org.springframework.test.context.DynamicPropertyRegistry;
import org.springframework.test.context.DynamicPropertySource;
import org.springframework.test.context.TestPropertySource;
import org.springframework.test.context.bean.override.mockito.MockitoBean;
import org.springframework.test.util.ReflectionTestUtils;
import org.springframework.test.web.servlet.MockMvc;

import java.io.IOException;
import java.io.OutputStream;
import java.math.BigDecimal;
import java.net.InetSocketAddress;
import java.nio.charset.StandardCharsets;
import java.time.Instant;
import java.time.LocalDate;
import java.util.*;
import java.util.concurrent.ConcurrentHashMap;
import java.util.concurrent.atomic.AtomicBoolean;
import java.util.concurrent.atomic.AtomicReference;

import static org.assertj.core.api.Assertions.assertThat;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.Mockito.when;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

@WebMvcTest(controllers = TaxExplanationController.class)
@Import({
        TaxExplanationService.class,
        OllamaClient.class,
        TaxCalculationService.class,
        NodeTaxRulesEngineAdapter.class,
        ConsentService.class,
        OrganizationAuthorizationService.class,
        FinanceSupport.class,
        AuditLogService.class,
        GlobalExceptionHandler.class,
        CorsConfig.class,
        SecurityConfig.class,
        JwtAuthenticationFilter.class,
        SecurityProblemHandlers.class,
        JwtService.class
})
@TestPropertySource(properties = {
        "taxsphere.security.jwt.secret=test-only-hmac-sha256-key-with-sufficient-length-and-entropy-0123456789",
        "taxsphere.security.jwt.expiration-seconds=900",
        "taxsphere.security.jwt.issuer=taxsphere-backend",
        "taxsphere.rules-engine.node.executable=node",
        "taxsphere.rules-engine.node.adapter-script=node-adapter/tax-engine-adapter.mjs",
        "taxsphere.rules-engine.node.engine-script=../TaxSphere/src/utils/indianTaxEngine.ts",
        "taxsphere.rules-engine.node.timeout-ms=5000",
        "taxsphere.ai.ollama.model=llama3.2:1b",
        "taxsphere.ai.ollama.connect-timeout-ms=500",
        "taxsphere.ai.ollama.read-timeout-ms=1000"
})
class TaxExplanationControllerTest {

    private static HttpServer mockOllamaServer;
    private static final AtomicBoolean simulateOllamaDown = new AtomicBoolean(false);
    private static final AtomicReference<String> lastCapturedChatPayload = new AtomicReference<>("");

    @BeforeAll
    static void startMockOllama() throws IOException {
        mockOllamaServer = HttpServer.create(new InetSocketAddress("127.0.0.1", 0), 0);
        mockOllamaServer.createContext("/api/tags", exchange -> {
            if (simulateOllamaDown.get()) {
                respondJson(exchange, 503, "{\"error\":\"unavailable\"}");
                return;
            }
            respondJson(exchange, 200, "{\"models\":[{\"name\":\"llama3.2:1b\"}]}");
        });
        mockOllamaServer.createContext("/api/chat", exchange -> {
            String reqBody = new String(exchange.getRequestBody().readAllBytes(), StandardCharsets.UTF_8);
            lastCapturedChatPayload.set(reqBody);
            if (simulateOllamaDown.get()) {
                respondJson(exchange, 503, "{\"error\":\"unavailable\"}");
                return;
            }
            respondJson(exchange, 200,
                    "{\"message\":{\"role\":\"assistant\",\"content\":\"Advisory narrative: New Regime saves Rs. 60,000 compared to Old Regime.\"}}");
        });
        mockOllamaServer.start();
    }

    @AfterAll
    static void stopMockOllama() {
        if (mockOllamaServer != null) {
            mockOllamaServer.stop(0);
        }
    }

    @DynamicPropertySource
    static void configureOllamaUrl(DynamicPropertyRegistry registry) {
        registry.add("taxsphere.ai.ollama.base-url",
                () -> "http://127.0.0.1:" + mockOllamaServer.getAddress().getPort());
    }

    private static void respondJson(com.sun.net.httpserver.HttpExchange exchange, int status, String json) throws IOException {
        byte[] bytes = json.getBytes(StandardCharsets.UTF_8);
        exchange.getResponseHeaders().set("Content-Type", "application/json");
        exchange.sendResponseHeaders(status, bytes.length);
        try (OutputStream os = exchange.getResponseBody()) {
            os.write(bytes);
        }
    }

    @Autowired private MockMvc mockMvc;
    @Autowired private JwtService jwtService;

    @MockitoBean private UserAccountRepository userAccountRepository;
    @MockitoBean private OrganizationRepository organizationRepository;
    @MockitoBean private OrganizationMembershipRepository membershipRepository;
    @MockitoBean private ConsentRepository consentRepository;
    @MockitoBean private AuditLogRepository auditLogRepository;
    @MockitoBean private UserProfileRepository userProfileRepository;
    @MockitoBean private SalaryStructureRepository salaryRepository;
    @MockitoBean private TaxDeductionsRepository deductionsRepository;
    @MockitoBean private GigTaxProfileRepository gigProfileRepository;
    @MockitoBean private GigIncomeStreamRepository gigStreamRepository;
    @MockitoBean private GigExpenseRepository gigExpenseRepository;
    @MockitoBean private CorporateTaxSummaryRepository corporateSummaryRepository;
    @MockitoBean private CorporatePayrollDepartmentRepository corporateDeptRepository;
    @MockitoBean private CorporateGstQuarterRepository corporateGstRepository;

    private UserAccount memberUser;
    private UserAccount outsiderUser;
    private Organization corpOrg;
    private Map<String, ConsentRecord> consents;
    private List<AuditLog> auditLogs;

    @BeforeEach
    void setUp() {
        simulateOllamaDown.set(false);
        lastCapturedChatPayload.set("");
        consents = new ConcurrentHashMap<>();
        auditLogs = Collections.synchronizedList(new ArrayList<>());

        memberUser = new UserAccount("member@taxsphere.in", "$2a$10$hash", "Member User");
        ReflectionTestUtils.setField(memberUser, "id", UUID.randomUUID());
        outsiderUser = new UserAccount("outsider@taxsphere.in", "$2a$10$hash", "Outsider User");
        ReflectionTestUtils.setField(outsiderUser, "id", UUID.randomUUID());

        corpOrg = new Organization("TechVista Cloud Systems Pvt. Ltd.", null, null, null, memberUser.getId());
        ReflectionTestUtils.setField(corpOrg, "id", UUID.randomUUID());
        OrganizationMembership mem = new OrganizationMembership(
                corpOrg.getId(), memberUser.getId(), OrganizationRole.MEMBER, memberUser.getId());

        when(userAccountRepository.findById(memberUser.getId())).thenReturn(Optional.of(memberUser));
        when(userAccountRepository.findById(outsiderUser.getId())).thenReturn(Optional.of(outsiderUser));
        when(organizationRepository.findById(corpOrg.getId())).thenReturn(Optional.of(corpOrg));
        when(membershipRepository.findByOrganizationIdAndUserIdAndStatus(
                corpOrg.getId(), memberUser.getId(), MembershipStatus.ACTIVE)).thenReturn(Optional.of(mem));
        when(membershipRepository.findByOrganizationIdAndUserIdAndStatus(
                corpOrg.getId(), outsiderUser.getId(), MembershipStatus.ACTIVE)).thenReturn(Optional.empty());

        when(consentRepository.findByScopeAndSubjectUserIdAndPurpose(any(), any(), any()))
                .thenAnswer(inv -> Optional.ofNullable(consents.get(
                        inv.getArgument(0) + ":" + inv.getArgument(1) + ":" + inv.getArgument(2))));
        when(consentRepository.findByScopeAndSubjectOrganizationIdAndPurpose(any(), any(), any()))
                .thenAnswer(inv -> Optional.ofNullable(consents.get(
                        inv.getArgument(0) + ":" + inv.getArgument(1) + ":" + inv.getArgument(2))));
        when(auditLogRepository.save(any(AuditLog.class))).thenAnswer(inv -> {
            AuditLog log = inv.getArgument(0);
            auditLogs.add(log);
            return log;
        });

        stubSavedInputs();
    }

    private void stubSavedInputs() {
        UserProfile profile = new UserProfile(memberUser.getId(), "Aarav Sharma");
        profile.setPan("ABCPS4821K");
        profile.setMetroCity(true);
        profile.setResidencyStatus(ResidencyStatus.RESIDENT);
        profile.setPreferredRegime(TaxRegime.NEW);
        when(userProfileRepository.findByUserId(memberUser.getId())).thenReturn(Optional.of(profile));

        SalaryStructureEntity salary = new SalaryStructureEntity(memberUser.getId(), "FY 2025-26");
        salary.setBasicMonthly(new BigDecimal("95000"));
        salary.setHraMonthly(new BigDecimal("47500"));
        salary.setSpecialAllowanceMonthly(new BigDecimal("52500"));
        salary.setLtaMonthly(new BigDecimal("5000"));
        salary.setAnnualBonus(new BigDecimal("260000"));
        salary.setOtherAnnualIncome(new BigDecimal("68000"));
        salary.setEmployeePfMonthly(new BigDecimal("11400"));
        salary.setEmployerPfMonthly(new BigDecimal("11400"));
        salary.setProfessionalTaxMonthly(new BigDecimal("200"));
        salary.setMonthlyTds(new BigDecimal("24500"));
        salary.setMonthlyRentPaid(new BigDecimal("36000"));
        salary.setLtaClaimedAnnual(new BigDecimal("45000"));
        salary.setPreviousYearCtc(new BigDecimal("2480000"));
        salary.setPreviousMonthNetSalary(new BigDecimal("161200"));
        when(salaryRepository.findByUserIdAndFinancialYear(memberUser.getId(), "FY 2025-26"))
                .thenReturn(Optional.of(salary));

        TaxDeductionsEntity ded = new TaxDeductionsEntity(memberUser.getId(), "FY 2025-26");
        ded.setSection80C(new BigDecimal("150000"));
        ded.setSection80DSelf(new BigDecimal("25000"));
        ded.setSection80DParents(new BigDecimal("25000"));
        ded.setParentsAreSeniorCitizens(false);
        ded.setSection80CCD1B(new BigDecimal("50000"));
        ded.setHomeLoanInterest24b(BigDecimal.ZERO);
        ded.setOtherDeductions80TTA80G(new BigDecimal("10000"));
        ded.setAdvanceTaxPaid(BigDecimal.ZERO);
        ded.setSelfAssessmentTaxPaid(BigDecimal.ZERO);
        when(deductionsRepository.findByUserIdAndFinancialYear(memberUser.getId(), "FY 2025-26"))
                .thenReturn(Optional.of(ded));

        GigTaxProfileEntity gig = new GigTaxProfileEntity(memberUser.getId(), "FY 2025-26");
        gig.setProfessionTitle("Product Designer");
        gig.setPresumptiveScheme(PresumptiveScheme.SEC_44ADA);
        gig.setGstRegistered(false);
        gig.setGstThreshold(new BigDecimal("2000000"));
        gig.setAdvancePaidQ1Jun(new BigDecimal("15000"));
        gig.setAdvancePaidQ2Sep(new BigDecimal("20000"));
        gig.setAdvancePaidQ3Dec(new BigDecimal("15000"));
        gig.setAdvancePaidQ4Mar(BigDecimal.ZERO);
        when(gigProfileRepository.findByUserIdAndFinancialYear(memberUser.getId(), "FY 2025-26"))
                .thenReturn(Optional.of(gig));
        when(gigStreamRepository.findByUserIdAndFinancialYearOrderByCreatedAtDesc(memberUser.getId(), "FY 2025-26"))
                .thenReturn(List.of());
        when(gigExpenseRepository.findByUserIdAndFinancialYearOrderByCreatedAtDesc(memberUser.getId(), "FY 2025-26"))
                .thenReturn(List.of());

        CorporateTaxSummaryEntity corp = new CorporateTaxSummaryEntity(corpOrg.getId(), "FY 2025-26");
        ReflectionTestUtils.setField(corp, "id", UUID.randomUUID());
        corp.setCompanyName("TechVista Cloud Systems Pvt. Ltd.");
        corp.setCin("U72900KA2020PTC138412");
        corp.setGstin("29AABCT8492K1Z4");
        corp.setTan("BLRT10492F");
        corp.setIncorporationDate(LocalDate.of(2020, 4, 16));
        corp.setTaxSection(CorporateTaxSection.SEC_115BAA);
        corp.setAnnualGrossRevenue(new BigDecimal("68500000"));
        corp.setAnnualOperatingExpenses(new BigDecimal("19400000"));
        corp.setAnnualDepreciationITAct(new BigDecimal("2850000"));
        corp.setAnnualInterestExpense(new BigDecimal("1420000"));
        corp.setPreviousYearRevenue(new BigDecimal("54200000"));
        corp.setAdvanceTaxPaidCorporate(new BigDecimal("3600000"));
        corp.setTdsReceivable26AS(new BigDecimal("1480000"));
        when(corporateSummaryRepository.findByOrganizationIdAndFinancialYear(corpOrg.getId(), "FY 2025-26"))
                .thenReturn(Optional.of(corp));
        when(corporateDeptRepository.findByOrganizationIdAndFinancialYearOrderByCreatedAtDesc(corpOrg.getId(), "FY 2025-26"))
                .thenReturn(List.of());
        when(corporateGstRepository.findByOrganizationIdAndFinancialYearOrderByQuarterAsc(corpOrg.getId(), "FY 2025-26"))
                .thenReturn(List.of());
    }

    private void grantUserConsent(ConsentPurpose purpose) {
        ConsentRecord rec = ConsentRecord.forUser(memberUser.getId(), purpose, "v1", memberUser.getId(), Instant.now());
        consents.put(ConsentScope.USER + ":" + memberUser.getId() + ":" + purpose, rec);
    }

    private void grantOrgConsent(ConsentPurpose purpose) {
        ConsentRecord rec = ConsentRecord.forOrganization(corpOrg.getId(), purpose, "v1", memberUser.getId(), Instant.now());
        consents.put(ConsentScope.ORGANIZATION + ":" + corpOrg.getId() + ":" + purpose, rec);
    }

    private String bearer(UserAccount user) {
        return "Bearer " + jwtService.issueToken(user).accessToken();
    }

    @Test
    void enforcesConsentAuthorizationAndContextOptOutBoundaries() throws Exception {
        mockMvc.perform(get("/api/v1/ai/status")).andExpect(status().isUnauthorized());

        // Grant only PERSONAL_TAX_ADVISORY without AI_FINANCIAL_CONTEXT -> 412 CONSENT_REQUIRED
        grantUserConsent(ConsentPurpose.PERSONAL_TAX_ADVISORY);
        mockMvc.perform(post("/api/v1/ai/explanations/individual")
                        .header(HttpHeaders.AUTHORIZATION, bearer(memberUser))
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"financialYear\":\"FY 2025-26\",\"question\":\"Compare my tax regimes\"}"))
                .andExpect(status().isPreconditionFailed())
                .andExpect(jsonPath("$.error").value("CONSENT_REQUIRED"));

        // Non-member outsider on corporate explanation -> 403 FORBIDDEN (even when consent absent)
        mockMvc.perform(post("/api/v1/organizations/" + corpOrg.getId() + "/ai/explanations/corporate")
                        .header(HttpHeaders.AUTHORIZATION, bearer(outsiderUser))
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"financialYear\":\"FY 2025-26\",\"question\":\"Explain 115BAA\"}"))
                .andExpect(status().isForbidden());

        // includeFinancialContext=false succeeds without AI_FINANCIAL_CONTEXT and attaches zero DB figures
        mockMvc.perform(post("/api/v1/ai/explanations/individual")
                        .header(HttpHeaders.AUTHORIZATION, bearer(memberUser))
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"question\":\"What is Section 80C?\",\"includeFinancialContext\":false}"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.engine").value("LOCAL_OLLAMA"))
                .andExpect(jsonPath("$.financialContextIncluded").value(false))
                .andExpect(jsonPath("$.deterministicResult").doesNotExist());
    }

    @Test
    void preservesDeterministicAuthoritySeparatelyFromLiveOllamaAndFallback() throws Exception {
        grantUserConsent(ConsentPurpose.PERSONAL_TAX_ADVISORY);
        grantUserConsent(ConsentPurpose.AI_FINANCIAL_CONTEXT);
        grantOrgConsent(ConsentPurpose.CORPORATE_RECONCILIATION);
        grantOrgConsent(ConsentPurpose.AI_FINANCIAL_CONTEXT);

        mockMvc.perform(get("/api/v1/ai/status").header(HttpHeaders.AUTHORIZATION, bearer(memberUser)))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.mode").value("LIVE_OLLAMA"))
                .andExpect(jsonPath("$.reachable").value(true));

        // Live Ollama explanation leaves deterministicResult authoritative & exact, and excludes PII (PAN) from prompt
        mockMvc.perform(post("/api/v1/ai/explanations/individual")
                        .header(HttpHeaders.AUTHORIZATION, bearer(memberUser))
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"financialYear\":\"FY 2025-26\",\"question\":\"Which regime is better for me?\"}"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.engine").value("LOCAL_OLLAMA"))
                .andExpect(jsonPath("$.fallbackUsed").value(false))
                .andExpect(jsonPath("$.financialContextIncluded").value(true))
                .andExpect(jsonPath("$.explanation").value("Advisory narrative: New Regime saves Rs. 60,000 compared to Old Regime."))
                .andExpect(jsonPath("$.deterministicResult.metadata.financialYear").value("FY 2025-26"))
                .andExpect(jsonPath("$.deterministicResult.calculation.comparison.newRegime.totalTaxLiability").value(390936));

        assertThat(lastCapturedChatPayload.get())
                .doesNotContain("ABCPS4821K")
                .doesNotContain("member@taxsphere.in");

        // When Ollama fails/unavailable -> clearly marked fallback preserves deterministicResult identically
        simulateOllamaDown.set(true);

        mockMvc.perform(post("/api/v1/organizations/" + corpOrg.getId() + "/ai/explanations/corporate")
                        .header(HttpHeaders.AUTHORIZATION, bearer(memberUser))
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"financialYear\":\"FY 2025-26\",\"question\":\"Summarize our corporate tax\"}"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.engine").value("DETERMINISTIC_FALLBACK"))
                .andExpect(jsonPath("$.fallbackUsed").value(true))
                .andExpect(jsonPath("$.fallbackReason").isNotEmpty())
                .andExpect(jsonPath("$.explanation").value(org.hamcrest.Matchers.containsString("Fallback Notice")))
                .andExpect(jsonPath("$.deterministicResult.calculation.sec115BAA.totalTax").value(11282814));

        assertThat(lastCapturedChatPayload.get())
                .doesNotContain("U72900KA2020PTC138412")
                .doesNotContain("29AABCT8492K1Z4")
                .doesNotContain("BLRT10492F");

        // Verify audit entries never record questions, explanations, or INR figures
        for (AuditLog log : auditLogs) {
            assertThat(log.getMetadata())
                    .doesNotContainKey("question")
                    .doesNotContainKey("explanation")
                    .doesNotContainKey("totalTaxLiability");
        }
    }
}
