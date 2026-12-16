package com.taxsphere.finance;

import com.jayway.jsonpath.JsonPath;
import com.taxsphere.audit.AuditLog;
import com.taxsphere.audit.AuditLogRepository;
import com.taxsphere.audit.AuditLogService;
import com.taxsphere.config.CorsConfig;
import com.taxsphere.error.GlobalExceptionHandler;
import com.taxsphere.finance.insurance.*;
import com.taxsphere.finance.investment.*;
import com.taxsphere.finance.networth.*;
import com.taxsphere.finance.transaction.*;
import com.taxsphere.security.JwtAuthenticationFilter;
import com.taxsphere.security.JwtService;
import com.taxsphere.security.SecurityConfig;
import com.taxsphere.security.SecurityProblemHandlers;
import com.taxsphere.user.UserAccount;
import com.taxsphere.user.UserAccountRepository;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.autoconfigure.web.servlet.WebMvcTest;
import org.springframework.context.annotation.Import;
import org.springframework.data.domain.PageImpl;
import org.springframework.data.domain.Pageable;
import org.springframework.data.jpa.domain.Specification;
import org.springframework.http.HttpHeaders;
import org.springframework.http.MediaType;
import org.springframework.test.context.TestPropertySource;
import org.springframework.test.context.bean.override.mockito.MockitoBean;
import org.springframework.test.util.ReflectionTestUtils;
import org.springframework.test.web.servlet.MockMvc;

import java.time.Instant;
import java.util.*;
import java.util.concurrent.ConcurrentHashMap;

import static org.assertj.core.api.Assertions.assertThat;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.Mockito.doAnswer;
import static org.mockito.Mockito.when;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.*;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

@WebMvcTest(controllers = {
        InvestmentController.class,
        InsurancePolicyController.class,
        TransactionController.class,
        AssetController.class,
        LiabilityController.class
})
@Import({
        InvestmentService.class,
        InsurancePolicyService.class,
        TransactionService.class,
        NetWorthService.class,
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
        "taxsphere.security.jwt.issuer=taxsphere-backend"
})
class PersonalFinanceControllersTest {

    @Autowired
    private MockMvc mockMvc;

    @Autowired
    private JwtService jwtService;

    @MockitoBean
    private UserAccountRepository userAccountRepository;
    @MockitoBean
    private AuditLogRepository auditLogRepository;
    @MockitoBean
    private InvestmentRepository investmentRepository;
    @MockitoBean
    private InsurancePolicyRepository insurancePolicyRepository;
    @MockitoBean
    private TransactionRepository transactionRepository;
    @MockitoBean
    private AssetRepository assetRepository;
    @MockitoBean
    private LiabilityRepository liabilityRepository;

    private Map<UUID, UserAccount> usersById;
    private Map<UUID, InvestmentRecord> investmentsById;
    private Map<UUID, InsurancePolicy> policiesById;
    private Map<UUID, TransactionRecord> transactionsById;
    private Map<UUID, AssetRecord> assetsById;
    private Map<UUID, LiabilityRecord> liabilitiesById;
    private List<AuditLog> auditLogs;

    private UserAccount userA;
    private UserAccount userB;

    @BeforeEach
    void setUp() {
        usersById = new ConcurrentHashMap<>();
        investmentsById = new ConcurrentHashMap<>();
        policiesById = new ConcurrentHashMap<>();
        transactionsById = new ConcurrentHashMap<>();
        assetsById = new ConcurrentHashMap<>();
        liabilitiesById = new ConcurrentHashMap<>();
        auditLogs = Collections.synchronizedList(new ArrayList<>());

        userA = stubUser("aarav@taxsphere.in", "Aarav Sharma");
        userB = stubUser("kabir@taxsphere.in", "Kabir Mehta");

        when(userAccountRepository.findById(any(UUID.class)))
                .thenAnswer(inv -> Optional.ofNullable(usersById.get(inv.getArgument(0))));

        when(auditLogRepository.save(any(AuditLog.class))).thenAnswer(inv -> {
            AuditLog log = inv.getArgument(0);
            if (log.getId() == null) {
                ReflectionTestUtils.setField(log, "id", UUID.randomUUID());
            }
            auditLogs.add(log);
            return log;
        });

        stubInvestmentRepo();
        stubInsuranceRepo();
        stubTransactionRepo();
        stubAssetAndLiabilityRepos();
    }

    private void stubInvestmentRepo() {
        when(investmentRepository.saveAndFlush(any(InvestmentRecord.class))).thenAnswer(inv -> {
            InvestmentRecord r = inv.getArgument(0);
            stamp(r);
            investmentsById.put(r.getId(), r);
            return r;
        });
        when(investmentRepository.findByIdAndUserId(any(UUID.class), any(UUID.class)))
                .thenAnswer(inv -> Optional.ofNullable(investmentsById.get(inv.getArgument(0)))
                        .filter(r -> r.getUserId().equals(inv.getArgument(1))));
        when(investmentRepository.findByUserId(any(UUID.class), any(Pageable.class)))
                .thenAnswer(inv -> pageOf(
                        investmentsById.values().stream()
                                .filter(r -> r.getUserId().equals(inv.getArgument(0)))
                                .toList(),
                        inv.getArgument(1)
                ));
        when(investmentRepository.findByUserIdAndCategory(any(UUID.class), any(InvestmentCategory.class), any(Pageable.class)))
                .thenAnswer(inv -> pageOf(
                        investmentsById.values().stream()
                                .filter(r -> r.getUserId().equals(inv.getArgument(0))
                                        && r.getCategory() == inv.getArgument(1))
                                .toList(),
                        inv.getArgument(2)
                ));
        doAnswer(inv -> {
            InvestmentRecord r = inv.getArgument(0);
            investmentsById.remove(r.getId());
            return null;
        }).when(investmentRepository).delete(any(InvestmentRecord.class));
    }

    private void stubInsuranceRepo() {
        when(insurancePolicyRepository.saveAndFlush(any(InsurancePolicy.class))).thenAnswer(inv -> {
            InsurancePolicy p = inv.getArgument(0);
            stamp(p);
            policiesById.put(p.getId(), p);
            return p;
        });
        when(insurancePolicyRepository.findByIdAndUserId(any(UUID.class), any(UUID.class)))
                .thenAnswer(inv -> Optional.ofNullable(policiesById.get(inv.getArgument(0)))
                        .filter(p -> p.getUserId().equals(inv.getArgument(1))));
        when(insurancePolicyRepository.findByUserId(any(UUID.class), any(Pageable.class)))
                .thenAnswer(inv -> pageOf(
                        policiesById.values().stream()
                                .filter(p -> p.getUserId().equals(inv.getArgument(0)))
                                .toList(),
                        inv.getArgument(1)
                ));
        doAnswer(inv -> {
            InsurancePolicy p = inv.getArgument(0);
            policiesById.remove(p.getId());
            return null;
        }).when(insurancePolicyRepository).delete(any(InsurancePolicy.class));
    }

    private void stubTransactionRepo() {
        when(transactionRepository.saveAndFlush(any(TransactionRecord.class))).thenAnswer(inv -> {
            TransactionRecord t = inv.getArgument(0);
            stamp(t);
            transactionsById.put(t.getId(), t);
            return t;
        });
        when(transactionRepository.findByIdAndUserId(any(UUID.class), any(UUID.class)))
                .thenAnswer(inv -> Optional.ofNullable(transactionsById.get(inv.getArgument(0)))
                        .filter(t -> t.getUserId().equals(inv.getArgument(1))));
        when(transactionRepository.findAll(any(Specification.class), any(Pageable.class)))
                .thenAnswer(inv -> {
                    Pageable p = inv.getArgument(1);
                    List<TransactionRecord> list = new ArrayList<>(transactionsById.values());
                    return pageOf(list, p);
                });
        doAnswer(inv -> {
            TransactionRecord t = inv.getArgument(0);
            transactionsById.remove(t.getId());
            return null;
        }).when(transactionRepository).delete(any(TransactionRecord.class));
    }

    private void stubAssetAndLiabilityRepos() {
        when(assetRepository.saveAndFlush(any(AssetRecord.class))).thenAnswer(inv -> {
            AssetRecord a = inv.getArgument(0);
            stamp(a);
            assetsById.put(a.getId(), a);
            return a;
        });
        when(assetRepository.findByIdAndUserId(any(UUID.class), any(UUID.class)))
                .thenAnswer(inv -> Optional.ofNullable(assetsById.get(inv.getArgument(0)))
                        .filter(a -> a.getUserId().equals(inv.getArgument(1))));
        when(assetRepository.findByUserId(any(UUID.class), any(Pageable.class)))
                .thenAnswer(inv -> pageOf(
                        assetsById.values().stream()
                                .filter(a -> a.getUserId().equals(inv.getArgument(0)))
                                .toList(),
                        inv.getArgument(1)
                ));
        doAnswer(inv -> {
            AssetRecord a = inv.getArgument(0);
            assetsById.remove(a.getId());
            return null;
        }).when(assetRepository).delete(any(AssetRecord.class));

        when(liabilityRepository.saveAndFlush(any(LiabilityRecord.class))).thenAnswer(inv -> {
            LiabilityRecord l = inv.getArgument(0);
            stamp(l);
            liabilitiesById.put(l.getId(), l);
            return l;
        });
        when(liabilityRepository.findByIdAndUserId(any(UUID.class), any(UUID.class)))
                .thenAnswer(inv -> Optional.ofNullable(liabilitiesById.get(inv.getArgument(0)))
                        .filter(l -> l.getUserId().equals(inv.getArgument(1))));
        when(liabilityRepository.findByUserId(any(UUID.class), any(Pageable.class)))
                .thenAnswer(inv -> pageOf(
                        liabilitiesById.values().stream()
                                .filter(l -> l.getUserId().equals(inv.getArgument(0)))
                                .toList(),
                        inv.getArgument(1)
                ));
        doAnswer(inv -> {
            LiabilityRecord l = inv.getArgument(0);
            liabilitiesById.remove(l.getId());
            return null;
        }).when(liabilityRepository).delete(any(LiabilityRecord.class));
    }

    private static <T> PageImpl<T> pageOf(List<T> all, Pageable pageable) {
        int start = (int) Math.min(pageable.getOffset(), all.size());
        int end = Math.min(start + pageable.getPageSize(), all.size());
        return new PageImpl<>(all.subList(start, end), pageable, all.size());
    }

    private static void stamp(Object entity) {
        Instant now = Instant.now();
        if (ReflectionTestUtils.getField(entity, "id") == null) {
            ReflectionTestUtils.setField(entity, "id", UUID.randomUUID());
        }
        if (ReflectionTestUtils.getField(entity, "createdAt") == null) {
            ReflectionTestUtils.setField(entity, "createdAt", now);
        }
        ReflectionTestUtils.setField(entity, "updatedAt", now);
    }

    private UserAccount stubUser(String email, String name) {
        UserAccount u = new UserAccount(email, "$2a$10$hash", name);
        ReflectionTestUtils.setField(u, "id", UUID.randomUUID());
        ReflectionTestUtils.setField(u, "createdAt", Instant.now());
        ReflectionTestUtils.setField(u, "updatedAt", Instant.now());
        usersById.put(u.getId(), u);
        return u;
    }

    private String bearer(UserAccount u) {
        return "Bearer " + jwtService.issueToken(u).accessToken();
    }

    @Test
    void rejectsUnauthenticatedAccessAcrossAllFinanceEndpoints() throws Exception {
        for (String path : List.of(
                "/api/v1/investments",
                "/api/v1/insurance",
                "/api/v1/transactions",
                "/api/v1/assets",
                "/api/v1/liabilities")) {
            mockMvc.perform(get(path)).andExpect(status().isUnauthorized());
            mockMvc.perform(post(path).contentType(MediaType.APPLICATION_JSON).content("{}"))
                    .andExpect(status().isUnauthorized());
        }
    }

    @Test
    void supportsCrudFrontendLabelsPaginationAndEnforcesUserOwnership() throws Exception {
        // 1. Create Investment with frontend display labels and test cross-user isolation
        String invBody = """
                {
                  "name": "Nifty 50 Index SIP",
                  "category": "Mutual Funds",
                  "investedAmount": 120000.00,
                  "currentValue": 148500.50,
                  "realizedGain": 0,
                  "investmentDate": "2024-04-10",
                  "monthlySip": 10000,
                  "taxSection": "80C"
                }
                """;
        String invResp = mockMvc.perform(post("/api/v1/investments")
                        .header(HttpHeaders.AUTHORIZATION, bearer(userA))
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(invBody))
                .andExpect(status().isCreated())
                .andExpect(jsonPath("$.category").value("MUTUAL_FUNDS"))
                .andExpect(jsonPath("$.taxSection").value("SECTION_80C"))
                .andReturn().getResponse().getContentAsString();
        String invId = JsonPath.read(invResp, "$.id");

        mockMvc.perform(get("/api/v1/investments?size=500&page=0")
                        .header(HttpHeaders.AUTHORIZATION, bearer(userA)))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.size").value(100))
                .andExpect(jsonPath("$.items.length()").value(1));

        // Cross-user access denied (404 to prevent ID enumeration)
        mockMvc.perform(get("/api/v1/investments/" + invId).header(HttpHeaders.AUTHORIZATION, bearer(userB)))
                .andExpect(status().isNotFound());
        mockMvc.perform(put("/api/v1/investments/" + invId)
                        .header(HttpHeaders.AUTHORIZATION, bearer(userB))
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(invBody))
                .andExpect(status().isNotFound());
        mockMvc.perform(delete("/api/v1/investments/" + invId).header(HttpHeaders.AUTHORIZATION, bearer(userB)))
                .andExpect(status().isNotFound());

        // 2. Create Insurance Policy
        String polBody = """
                {
                  "provider": "HDFC Ergo",
                  "policyName": "Optima Secure",
                  "policyNumber": "POL-998877",
                  "category": "Health Insurance",
                  "coverageAmount": 1500000,
                  "annualPremium": 24500,
                  "paymentFrequency": "Annual",
                  "startDate": "2025-04-01",
                  "renewalDate": "2026-04-01",
                  "expiryDate": "2026-04-01",
                  "nomineeName": "Priya Sharma",
                  "nomineeRelation": "Spouse",
                  "taxSection": "80D (Self)"
                }
                """;
        String polResp = mockMvc.perform(post("/api/v1/insurance")
                        .header(HttpHeaders.AUTHORIZATION, bearer(userA))
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(polBody))
                .andExpect(status().isCreated())
                .andExpect(jsonPath("$.category").value("HEALTH_INSURANCE"))
                .andExpect(jsonPath("$.taxSection").value("SECTION_80D_SELF"))
                .andReturn().getResponse().getContentAsString();
        String polId = JsonPath.read(polResp, "$.id");

        mockMvc.perform(delete("/api/v1/insurance/" + polId).header(HttpHeaders.AUTHORIZATION, bearer(userB)))
                .andExpect(status().isNotFound());

        // 3. Create Transaction
        String txnBody = """
                {
                  "date": "2026-02-15",
                  "description": "PPF Deposit",
                  "category": "Investments",
                  "type": "Debit",
                  "amount": 15000.00,
                  "paymentMethod": "Bank Transfer (NEFT)",
                  "status": "Completed",
                  "financialYear": "FY 2025-26"
                }
                """;
        String txnResp = mockMvc.perform(post("/api/v1/transactions")
                        .header(HttpHeaders.AUTHORIZATION, bearer(userA))
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(txnBody))
                .andExpect(status().isCreated())
                .andExpect(jsonPath("$.paymentMethod").value("BANK_TRANSFER_NEFT"))
                .andExpect(jsonPath("$.status").value("COMPLETED"))
                .andReturn().getResponse().getContentAsString();
        String txnId = JsonPath.read(txnResp, "$.id");

        mockMvc.perform(get("/api/v1/transactions/" + txnId).header(HttpHeaders.AUTHORIZATION, bearer(userB)))
                .andExpect(status().isNotFound());

        // 4. Create Asset and Liability
        String assetBody = """
                {
                  "name": "Bengaluru Apartment",
                  "category": "Residential Property",
                  "purchaseValue": 8500000,
                  "currentValue": 11200000,
                  "purchaseDate": "2022-05-10",
                  "valuationMethod": "Market Value Appreciation",
                  "locationOrInstitution": "Whitefield"
                }
                """;
        String assetResp = mockMvc.perform(post("/api/v1/assets")
                        .header(HttpHeaders.AUTHORIZATION, bearer(userA))
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(assetBody))
                .andExpect(status().isCreated())
                .andExpect(jsonPath("$.valuationMethod").value("MARKET_VALUE_APPRECIATION"))
                .andReturn().getResponse().getContentAsString();
        String assetId = JsonPath.read(assetResp, "$.id");

        String liabBody = """
                {
                  "name": "SBI Home Loan",
                  "lender": "State Bank of India",
                  "category": "Home Loans",
                  "outstandingBalance": 4800000,
                  "originalPrincipal": 6500000,
                  "monthlyEmi": 56400,
                  "interestRate": 8.65,
                  "remainingTenureMonths": 144,
                  "annualInterestPaid": 215000
                }
                """;
        String liabResp = mockMvc.perform(post("/api/v1/liabilities")
                        .header(HttpHeaders.AUTHORIZATION, bearer(userA))
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(liabBody))
                .andExpect(status().isCreated())
                .andExpect(jsonPath("$.category").value("HOME_LOANS"))
                .andReturn().getResponse().getContentAsString();
        String liabId = JsonPath.read(liabResp, "$.id");

        mockMvc.perform(delete("/api/v1/assets/" + assetId).header(HttpHeaders.AUTHORIZATION, bearer(userB)))
                .andExpect(status().isNotFound());
        mockMvc.perform(delete("/api/v1/liabilities/" + liabId).header(HttpHeaders.AUTHORIZATION, bearer(userB)))
                .andExpect(status().isNotFound());

        // Owner delete works cleanly
        mockMvc.perform(delete("/api/v1/investments/" + invId).header(HttpHeaders.AUTHORIZATION, bearer(userA)))
                .andExpect(status().isNoContent());

        // Audit logs never store amounts, policy numbers, or nominee names
        assertThat(auditLogs).isNotEmpty();
        for (AuditLog entry : auditLogs) {
            assertThat(entry.getMetadata())
                    .doesNotContainKey("amount")
                    .doesNotContainKey("policyNumber")
                    .doesNotContainKey("nomineeName");
        }
    }

    @Test
    void validatesFinancialPayloadsAndSortParameters() throws Exception {
        mockMvc.perform(post("/api/v1/transactions")
                        .header(HttpHeaders.AUTHORIZATION, bearer(userA))
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                {
                                  "date": "2026-02-15",
                                  "description": "Invalid zero txn",
                                  "category": "Investments",
                                  "type": "Debit",
                                  "amount": 0,
                                  "paymentMethod": "UPI",
                                  "status": "Completed",
                                  "financialYear": "2025-26"
                                }
                                """))
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.error").value("VALIDATION_FAILED"));

        mockMvc.perform(post("/api/v1/insurance")
                        .header(HttpHeaders.AUTHORIZATION, bearer(userA))
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                {
                                  "provider": "HDFC",
                                  "policyName": "Term",
                                  "policyNumber": "P1",
                                  "category": "Term Insurance",
                                  "coverageAmount": 1000000,
                                  "annualPremium": 12000,
                                  "paymentFrequency": "Annual",
                                  "startDate": "2026-04-01",
                                  "renewalDate": "2025-04-01",
                                  "expiryDate": "2025-04-01",
                                  "nomineeName": "Spouse",
                                  "nomineeRelation": "Spouse"
                                }
                                """))
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.error").value("BAD_REQUEST"));

        mockMvc.perform(get("/api/v1/transactions?sortBy=badColumn")
                        .header(HttpHeaders.AUTHORIZATION, bearer(userA)))
                .andExpect(status().isBadRequest());

        mockMvc.perform(get("/api/v1/investments?page=-1")
                        .header(HttpHeaders.AUTHORIZATION, bearer(userA)))
                .andExpect(status().isBadRequest());
    }
}
