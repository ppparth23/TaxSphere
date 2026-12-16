package com.taxsphere.taxinput;

import com.jayway.jsonpath.JsonPath;
import com.taxsphere.audit.AuditLog;
import com.taxsphere.audit.AuditLogRepository;
import com.taxsphere.audit.AuditLogService;
import com.taxsphere.config.CorsConfig;
import com.taxsphere.consent.*;
import com.taxsphere.error.GlobalExceptionHandler;
import com.taxsphere.finance.FinanceSupport;
import com.taxsphere.organization.*;
import com.taxsphere.security.JwtAuthenticationFilter;
import com.taxsphere.security.JwtService;
import com.taxsphere.security.SecurityConfig;
import com.taxsphere.security.SecurityProblemHandlers;
import com.taxsphere.taxinput.corporate.*;
import com.taxsphere.taxinput.gig.*;
import com.taxsphere.taxinput.individual.*;
import com.taxsphere.user.UserAccount;
import com.taxsphere.user.UserAccountRepository;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.autoconfigure.web.servlet.WebMvcTest;
import org.springframework.context.annotation.Import;
import org.springframework.data.domain.PageImpl;
import org.springframework.data.domain.Pageable;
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
import static org.mockito.ArgumentMatchers.anyString;
import static org.mockito.Mockito.doAnswer;
import static org.mockito.Mockito.when;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.*;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

@WebMvcTest(controllers = {
        IndividualTaxInputsController.class,
        GigTaxInputsController.class,
        CorporateTaxInputsController.class,
        ConsentController.class
})
@Import({
        IndividualTaxInputsService.class,
        GigTaxInputsService.class,
        CorporateTaxInputsService.class,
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
        "taxsphere.security.jwt.issuer=taxsphere-backend"
})
class TaxInputsControllersTest {

    @Autowired
    private MockMvc mockMvc;

    @Autowired
    private JwtService jwtService;

    @MockitoBean private UserAccountRepository userAccountRepository;
    @MockitoBean private OrganizationRepository organizationRepository;
    @MockitoBean private OrganizationMembershipRepository membershipRepository;
    @MockitoBean private ConsentRepository consentRepository;
    @MockitoBean private AuditLogRepository auditLogRepository;

    @MockitoBean private SalaryStructureRepository salaryRepository;
    @MockitoBean private TaxDeductionsRepository deductionsRepository;
    @MockitoBean private GigTaxProfileRepository gigProfileRepository;
    @MockitoBean private GigIncomeStreamRepository gigStreamRepository;
    @MockitoBean private GigExpenseRepository gigExpenseRepository;
    @MockitoBean private CorporateTaxSummaryRepository corporateSummaryRepository;
    @MockitoBean private CorporatePayrollDepartmentRepository corporateDeptRepository;
    @MockitoBean private CorporateGstQuarterRepository corporateGstRepository;

    private Map<UUID, UserAccount> usersById;
    private Map<UUID, Organization> orgsById;
    private Map<String, OrganizationMembership> memberships;
    private Map<String, ConsentRecord> consents;
    private Map<String, SalaryStructureEntity> salaries;
    private Map<String, TaxDeductionsEntity> deductions;
    private Map<String, GigTaxProfileEntity> gigProfiles;
    private Map<UUID, GigIncomeStreamEntity> gigStreams;
    private Map<UUID, GigExpenseEntity> gigExpenses;
    private Map<String, CorporateTaxSummaryEntity> corpSummaries;
    private Map<UUID, CorporatePayrollDepartmentEntity> corpDepts;
    private Map<String, CorporateGstQuarterEntity> corpGstQuarters;
    private List<AuditLog> auditLogs;

    private UserAccount ownerUser;
    private UserAccount adminUser;
    private UserAccount memberUser;
    private UserAccount outsiderUser;
    private Organization corpOrg;

    @BeforeEach
    void setUp() {
        usersById = new ConcurrentHashMap<>();
        orgsById = new ConcurrentHashMap<>();
        memberships = new ConcurrentHashMap<>();
        consents = new ConcurrentHashMap<>();
        salaries = new ConcurrentHashMap<>();
        deductions = new ConcurrentHashMap<>();
        gigProfiles = new ConcurrentHashMap<>();
        gigStreams = new ConcurrentHashMap<>();
        gigExpenses = new ConcurrentHashMap<>();
        corpSummaries = new ConcurrentHashMap<>();
        corpDepts = new ConcurrentHashMap<>();
        corpGstQuarters = new ConcurrentHashMap<>();
        auditLogs = Collections.synchronizedList(new ArrayList<>());

        ownerUser = stubUser("owner@techvista.in", "Owner");
        adminUser = stubUser("admin@techvista.in", "Admin");
        memberUser = stubUser("member@techvista.in", "Member");
        outsiderUser = stubUser("outsider@other.in", "Outsider");

        corpOrg = new Organization("TechVista Cloud Systems Pvt. Ltd.", "29AABCT8492K1Z4", null, "BLRT10492F", ownerUser.getId());
        stamp(corpOrg);
        orgsById.put(corpOrg.getId(), corpOrg);

        stubMembership(corpOrg.getId(), ownerUser.getId(), OrganizationRole.OWNER);
        stubMembership(corpOrg.getId(), adminUser.getId(), OrganizationRole.ADMIN);
        stubMembership(corpOrg.getId(), memberUser.getId(), OrganizationRole.MEMBER);

        when(userAccountRepository.findById(any(UUID.class))).thenAnswer(inv -> Optional.ofNullable(usersById.get(inv.getArgument(0))));
        when(userAccountRepository.findByIdForUpdate(any(UUID.class))).thenAnswer(inv -> Optional.ofNullable(usersById.get(inv.getArgument(0))));
        when(organizationRepository.findById(any(UUID.class))).thenAnswer(inv -> Optional.ofNullable(orgsById.get(inv.getArgument(0))));
        when(organizationRepository.findByIdForUpdate(any(UUID.class))).thenAnswer(inv -> Optional.ofNullable(orgsById.get(inv.getArgument(0))));
        when(membershipRepository.findByOrganizationIdAndUserIdAndStatus(any(UUID.class), any(UUID.class), any(MembershipStatus.class)))
                .thenAnswer(inv -> Optional.ofNullable(memberships.get(inv.getArgument(0) + ":" + inv.getArgument(1)))
                        .filter(m -> m.getStatus() == inv.getArgument(2)));

        stubConsentAndAudit();
        stubIndividualAndGig();
        stubCorporate();
    }

    private void stubConsentAndAudit() {
        when(consentRepository.findByScopeAndSubjectUserIdAndPurpose(any(), any(), any()))
                .thenAnswer(inv -> Optional.ofNullable(consents.get(inv.getArgument(0) + ":" + inv.getArgument(1) + ":" + inv.getArgument(2))));
        when(consentRepository.findByScopeAndSubjectOrganizationIdAndPurpose(any(), any(), any()))
                .thenAnswer(inv -> Optional.ofNullable(consents.get(inv.getArgument(0) + ":" + inv.getArgument(1) + ":" + inv.getArgument(2))));
        when(consentRepository.saveAndFlush(any(ConsentRecord.class))).thenAnswer(inv -> {
            ConsentRecord r = inv.getArgument(0);
            stamp(r);
            UUID subjectId = r.getScope() == ConsentScope.USER ? r.getSubjectUserId() : r.getSubjectOrganizationId();
            consents.put(r.getScope() + ":" + subjectId + ":" + r.getPurpose(), r);
            return r;
        });
        when(auditLogRepository.save(any(AuditLog.class))).thenAnswer(inv -> {
            AuditLog l = inv.getArgument(0);
            stamp(l);
            auditLogs.add(l);
            return l;
        });
    }

    private void stubIndividualAndGig() {
        when(salaryRepository.findByUserIdAndFinancialYear(any(UUID.class), anyString()))
                .thenAnswer(inv -> Optional.ofNullable(salaries.get(inv.getArgument(0) + ":" + inv.getArgument(1))));
        when(salaryRepository.saveAndFlush(any(SalaryStructureEntity.class))).thenAnswer(inv -> {
            SalaryStructureEntity s = inv.getArgument(0);
            stamp(s);
            salaries.put(s.getUserId() + ":" + s.getFinancialYear(), s);
            return s;
        });

        when(deductionsRepository.findByUserIdAndFinancialYear(any(UUID.class), anyString()))
                .thenAnswer(inv -> Optional.ofNullable(deductions.get(inv.getArgument(0) + ":" + inv.getArgument(1))));
        when(deductionsRepository.saveAndFlush(any(TaxDeductionsEntity.class))).thenAnswer(inv -> {
            TaxDeductionsEntity d = inv.getArgument(0);
            stamp(d);
            deductions.put(d.getUserId() + ":" + d.getFinancialYear(), d);
            return d;
        });

        when(gigProfileRepository.findByUserIdAndFinancialYear(any(UUID.class), anyString()))
                .thenAnswer(inv -> Optional.ofNullable(gigProfiles.get(inv.getArgument(0) + ":" + inv.getArgument(1))));
        when(gigProfileRepository.saveAndFlush(any(GigTaxProfileEntity.class))).thenAnswer(inv -> {
            GigTaxProfileEntity g = inv.getArgument(0);
            stamp(g);
            gigProfiles.put(g.getUserId() + ":" + g.getFinancialYear(), g);
            return g;
        });

        when(gigStreamRepository.saveAndFlush(any(GigIncomeStreamEntity.class))).thenAnswer(inv -> {
            GigIncomeStreamEntity s = inv.getArgument(0);
            stamp(s);
            gigStreams.put(s.getId(), s);
            return s;
        });
        when(gigStreamRepository.findByIdAndUserId(any(UUID.class), any(UUID.class)))
                .thenAnswer(inv -> Optional.ofNullable(gigStreams.get(inv.getArgument(0)))
                        .filter(s -> s.getUserId().equals(inv.getArgument(1))));
        when(gigStreamRepository.findByUserIdAndFinancialYear(any(UUID.class), anyString(), any(Pageable.class)))
                .thenAnswer(inv -> pageOf(
                        gigStreams.values().stream()
                                .filter(s -> s.getUserId().equals(inv.getArgument(0))
                                        && s.getFinancialYear().equals(inv.getArgument(1)))
                                .toList(),
                        inv.getArgument(2)
                ));
        doAnswer(inv -> { gigStreams.remove(((GigIncomeStreamEntity) inv.getArgument(0)).getId()); return null; })
                .when(gigStreamRepository).delete(any(GigIncomeStreamEntity.class));

        when(gigExpenseRepository.saveAndFlush(any(GigExpenseEntity.class))).thenAnswer(inv -> {
            GigExpenseEntity e = inv.getArgument(0);
            stamp(e);
            gigExpenses.put(e.getId(), e);
            return e;
        });
        when(gigExpenseRepository.findByIdAndUserId(any(UUID.class), any(UUID.class)))
                .thenAnswer(inv -> Optional.ofNullable(gigExpenses.get(inv.getArgument(0)))
                        .filter(e -> e.getUserId().equals(inv.getArgument(1))));
        when(gigExpenseRepository.findByUserIdAndFinancialYear(any(UUID.class), anyString(), any(Pageable.class)))
                .thenAnswer(inv -> pageOf(
                        gigExpenses.values().stream()
                                .filter(e -> e.getUserId().equals(inv.getArgument(0))
                                        && e.getFinancialYear().equals(inv.getArgument(1)))
                                .toList(),
                        inv.getArgument(2)
                ));
        doAnswer(inv -> { gigExpenses.remove(((GigExpenseEntity) inv.getArgument(0)).getId()); return null; })
                .when(gigExpenseRepository).delete(any(GigExpenseEntity.class));
    }

    private void stubCorporate() {
        when(corporateSummaryRepository.findByOrganizationIdAndFinancialYear(any(UUID.class), anyString()))
                .thenAnswer(inv -> Optional.ofNullable(corpSummaries.get(inv.getArgument(0) + ":" + inv.getArgument(1))));
        when(corporateSummaryRepository.saveAndFlush(any(CorporateTaxSummaryEntity.class))).thenAnswer(inv -> {
            CorporateTaxSummaryEntity c = inv.getArgument(0);
            stamp(c);
            corpSummaries.put(c.getOrganizationId() + ":" + c.getFinancialYear(), c);
            return c;
        });

        when(corporateDeptRepository.saveAndFlush(any(CorporatePayrollDepartmentEntity.class))).thenAnswer(inv -> {
            CorporatePayrollDepartmentEntity d = inv.getArgument(0);
            stamp(d);
            corpDepts.put(d.getId(), d);
            return d;
        });
        when(corporateDeptRepository.findByIdAndOrganizationId(any(UUID.class), any(UUID.class)))
                .thenAnswer(inv -> Optional.ofNullable(corpDepts.get(inv.getArgument(0)))
                        .filter(d -> d.getOrganizationId().equals(inv.getArgument(1))));
        when(corporateDeptRepository.findByOrganizationIdAndFinancialYear(any(UUID.class), anyString(), any(Pageable.class)))
                .thenAnswer(inv -> pageOf(
                        corpDepts.values().stream()
                                .filter(d -> d.getOrganizationId().equals(inv.getArgument(0))
                                        && d.getFinancialYear().equals(inv.getArgument(1)))
                                .toList(),
                        inv.getArgument(2)
                ));
        doAnswer(inv -> { corpDepts.remove(((CorporatePayrollDepartmentEntity) inv.getArgument(0)).getId()); return null; })
                .when(corporateDeptRepository).delete(any(CorporatePayrollDepartmentEntity.class));

        when(corporateGstRepository.findByOrganizationIdAndFinancialYearAndQuarter(any(), anyString(), any()))
                .thenAnswer(inv -> Optional.ofNullable(
                        corpGstQuarters.get(inv.getArgument(0) + ":" + inv.getArgument(1) + ":" + inv.getArgument(2))));
        when(corporateGstRepository.findByOrganizationIdAndFinancialYearOrderByQuarterAsc(any(), anyString()))
                .thenAnswer(inv -> corpGstQuarters.values().stream()
                        .filter(q -> q.getOrganizationId().equals(inv.getArgument(0))
                                && q.getFinancialYear().equals(inv.getArgument(1)))
                        .sorted(Comparator.comparing(CorporateGstQuarterEntity::getQuarter))
                        .toList());
        when(corporateGstRepository.saveAndFlush(any(CorporateGstQuarterEntity.class))).thenAnswer(inv -> {
            CorporateGstQuarterEntity q = inv.getArgument(0);
            stamp(q);
            corpGstQuarters.put(q.getOrganizationId() + ":" + q.getFinancialYear() + ":" + q.getQuarter(), q);
            return q;
        });
    }

    private static <T> PageImpl<T> pageOf(List<T> all, Pageable p) {
        int start = (int) Math.min(p.getOffset(), all.size());
        int end = Math.min(start + p.getPageSize(), all.size());
        return new PageImpl<>(all.subList(start, end), p, all.size());
    }

    private static void stamp(Object entity) {
        Instant now = Instant.now();
        if (ReflectionTestUtils.getField(entity, "id") == null) {
            ReflectionTestUtils.setField(entity, "id", UUID.randomUUID());
        }
        if (ReflectionTestUtils.getField(entity, "createdAt") == null) {
            ReflectionTestUtils.setField(entity, "createdAt", now);
        }
        if (org.springframework.util.ReflectionUtils.findField(entity.getClass(), "updatedAt") != null) {
            ReflectionTestUtils.setField(entity, "updatedAt", now);
        }
    }

    private UserAccount stubUser(String email, String name) {
        UserAccount u = new UserAccount(email, "$2a$10$hash", name);
        stamp(u);
        usersById.put(u.getId(), u);
        return u;
    }

    private void stubMembership(UUID orgId, UUID userId, OrganizationRole role) {
        OrganizationMembership m = new OrganizationMembership(orgId, userId, role, ownerUser.getId());
        stamp(m);
        memberships.put(orgId + ":" + userId, m);
    }

    private String bearer(UserAccount u) {
        return "Bearer " + jwtService.issueToken(u).accessToken();
    }

    @Test
    void enforcesAuthenticationConsentAndFinancialYearAcrossIndividualAndGigInputs() throws Exception {
        mockMvc.perform(get("/api/v1/tax-inputs/individual/salary?financialYear=FY 2025-26"))
                .andExpect(status().isUnauthorized());

        // Missing consent -> 412 CONSENT_REQUIRED
        String salaryJson = """
                {
                  "financialYear": "FY 2025-26",
                  "basicMonthly": 95000, "hraMonthly": 47500, "specialAllowanceMonthly": 52500,
                  "ltaMonthly": 5000, "annualBonus": 260000, "otherAnnualIncome": 68000,
                  "employeePfMonthly": 11400, "employerPfMonthly": 11400,
                  "professionalTaxMonthly": 200, "monthlyTds": 24500,
                  "monthlyRentPaid": 36000, "ltaClaimedAnnual": 45000,
                  "previousYearCtc": 2480000, "previousMonthNetSalary": 161200
                }
                """;
        mockMvc.perform(put("/api/v1/tax-inputs/individual/salary")
                        .header(HttpHeaders.AUTHORIZATION, bearer(ownerUser))
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(salaryJson))
                .andExpect(status().isPreconditionFailed())
                .andExpect(jsonPath("$.error").value("CONSENT_REQUIRED"));

        // Grant PERSONAL_TAX_ADVISORY & GIG_TAX_PROCESSING consents
        mockMvc.perform(post("/api/v1/consents/me")
                        .header(HttpHeaders.AUTHORIZATION, bearer(ownerUser))
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"purpose\":\"PERSONAL_TAX_ADVISORY\"}"))
                .andExpect(status().isCreated());
        mockMvc.perform(post("/api/v1/consents/me")
                        .header(HttpHeaders.AUTHORIZATION, bearer(ownerUser))
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"purpose\":\"GIG_TAX_PROCESSING\"}"))
                .andExpect(status().isCreated());

        // Ambiguous year ("2026-27") is rejected cleanly
        mockMvc.perform(get("/api/v1/tax-inputs/individual/salary?financialYear=2026-27")
                        .header(HttpHeaders.AUTHORIZATION, bearer(ownerUser)))
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.error").value("BAD_REQUEST"));

        // Individual salary & deductions save + fetch
        mockMvc.perform(put("/api/v1/tax-inputs/individual/salary")
                        .header(HttpHeaders.AUTHORIZATION, bearer(ownerUser))
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(salaryJson))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.financialYear").value("FY 2025-26"))
                .andExpect(jsonPath("$.basicMonthly").value(95000));

        mockMvc.perform(put("/api/v1/tax-inputs/individual/deductions")
                        .header(HttpHeaders.AUTHORIZATION, bearer(ownerUser))
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                {
                                  "financialYear": "FY 2025-26",
                                  "section80C": 150000, "section80DSelf": 25000, "section80DParents": 50000,
                                  "parentsAreSeniorCitizens": true, "section80CCD1B": 50000,
                                  "homeLoanInterest24b": 0, "otherDeductions80TTA_80G": 10000,
                                  "advanceTaxPaid": 0, "selfAssessmentTaxPaid": 0
                                }
                                """))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.parentsAreSeniorCitizens").value(true));

        // Gig profile + streams + expenses
        mockMvc.perform(put("/api/v1/tax-inputs/gig/profile")
                        .header(HttpHeaders.AUTHORIZATION, bearer(ownerUser))
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                {
                                  "financialYear": "FY 2025-26",
                                  "professionTitle": "Product Design Studio",
                                  "presumptiveScheme": "44ADA",
                                  "gstRegistered": false,
                                  "gstThreshold": 2000000,
                                  "quarterlyAdvancePaid": {
                                    "q1Jun": 15000, "q2Sep": 20000, "q3Dec": 15000, "q4Mar": 0
                                  }
                                }
                                """))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.presumptiveScheme").value("SEC_44ADA"))
                .andExpect(jsonPath("$.quarterlyAdvancePaid.q2Sep").value(20000));

        String streamResp = mockMvc.perform(post("/api/v1/tax-inputs/gig/streams")
                        .header(HttpHeaders.AUTHORIZATION, bearer(ownerUser))
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                {
                                  "financialYear": "FY 2025-26",
                                  "clientOrPlatform": "FinStack Global",
                                  "streamType": "Freelance Retainer",
                                  "monthlyAvgPayout": 88000,
                                  "ytdReceived": 704000,
                                  "tdsDeductedRate": 10,
                                  "tdsSection": "194J",
                                  "gstApplicable": true
                                }
                                """))
                .andExpect(status().isCreated())
                .andExpect(jsonPath("$.streamType").value("FREELANCE_RETAINER"))
                .andExpect(jsonPath("$.tdsSection").value("SEC_194J"))
                .andReturn().getResponse().getContentAsString();
        String streamId = JsonPath.read(streamResp, "$.id");

        // Exact seed-style paginated queries work with &page=0&size=1 and reject malformed double-? query strings
        mockMvc.perform(get("/api/v1/tax-inputs/gig/streams?financialYear=FY 2025-26&page=0&size=1")
                        .header(HttpHeaders.AUTHORIZATION, bearer(ownerUser)))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.totalElements").value(1));

        mockMvc.perform(get("/api/v1/tax-inputs/gig/expenses?financialYear=FY 2025-26&page=0&size=1")
                        .header(HttpHeaders.AUTHORIZATION, bearer(ownerUser)))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.totalElements").value(0));

        mockMvc.perform(get("/api/v1/tax-inputs/gig/streams?financialYear=FY 2025-26?page=0&size=1")
                        .header(HttpHeaders.AUTHORIZATION, bearer(ownerUser)))
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.error").value("BAD_REQUEST"));

        // Cross-user delete blocked even with outsider consent
        mockMvc.perform(post("/api/v1/consents/me")
                        .header(HttpHeaders.AUTHORIZATION, bearer(outsiderUser))
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"purpose\":\"GIG_TAX_PROCESSING\"}"))
                .andExpect(status().isCreated());
        mockMvc.perform(delete("/api/v1/tax-inputs/gig/streams/" + streamId)
                        .header(HttpHeaders.AUTHORIZATION, bearer(outsiderUser)))
                .andExpect(status().isNotFound());

        // Revoking consent immediately fails closed on subsequent reads
        mockMvc.perform(post("/api/v1/consents/me/revoke")
                        .header(HttpHeaders.AUTHORIZATION, bearer(ownerUser))
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"purpose\":\"PERSONAL_TAX_ADVISORY\"}"))
                .andExpect(status().isOk());
        mockMvc.perform(get("/api/v1/tax-inputs/individual/salary?financialYear=FY 2025-26")
                        .header(HttpHeaders.AUTHORIZATION, bearer(ownerUser)))
                .andExpect(status().isPreconditionFailed())
                .andExpect(jsonPath("$.error").value("CONSENT_REQUIRED"));
    }

    @Test
    void enforcesOrgMembershipRolesAndConsentForCorporateTaxInputs() throws Exception {
        String base = "/api/v1/organizations/" + corpOrg.getId() + "/tax-inputs";

        // Outsider fails with 403 FORBIDDEN (even before consent exists)
        mockMvc.perform(get(base + "/summary?financialYear=FY 2025-26")
                        .header(HttpHeaders.AUTHORIZATION, bearer(outsiderUser)))
                .andExpect(status().isForbidden());

        // Member gets 412 CONSENT_REQUIRED when CORPORATE_RECONCILIATION consent is absent
        mockMvc.perform(get(base + "/summary?financialYear=FY 2025-26")
                        .header(HttpHeaders.AUTHORIZATION, bearer(memberUser)))
                .andExpect(status().isPreconditionFailed())
                .andExpect(jsonPath("$.error").value("CONSENT_REQUIRED"));

        // Owner grants CORPORATE_RECONCILIATION consent
        mockMvc.perform(post("/api/v1/organizations/" + corpOrg.getId() + "/consents")
                        .header(HttpHeaders.AUTHORIZATION, bearer(ownerUser))
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"purpose\":\"CORPORATE_RECONCILIATION\"}"))
                .andExpect(status().isCreated());

        // MEMBER cannot mutate corporate tax summary (403 FORBIDDEN), ADMIN can
        String summaryBody = """
                {
                  "financialYear": "FY 2025-26",
                  "companyName": "TechVista Cloud Systems Pvt. Ltd.",
                  "cin": "U72900KA2020PTC138412",
                  "gstin": "29AABCT8492K1Z4",
                  "tan": "BLRT10492F",
                  "incorporationDate": "2020-04-16",
                  "taxSection": "115BAA",
                  "annualGrossRevenue": 68500000,
                  "annualOperatingExpenses": 19400000,
                  "annualDepreciationITAct": 2850000,
                  "annualInterestExpense": 1420000,
                  "previousYearRevenue": 54200000,
                  "advanceTaxPaidCorporate": 3600000,
                  "tdsReceivable26AS": 1480000
                }
                """;
        mockMvc.perform(put(base + "/summary")
                        .header(HttpHeaders.AUTHORIZATION, bearer(memberUser))
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(summaryBody))
                .andExpect(status().isForbidden());

        mockMvc.perform(put(base + "/summary")
                        .header(HttpHeaders.AUTHORIZATION, bearer(adminUser))
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(summaryBody))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.financialYear").value("FY 2025-26"))
                .andExpect(jsonPath("$.taxSection").value("SEC_115BAA"));

        // MEMBER can read saved summary and GST quarters
        mockMvc.perform(get(base + "/summary?financialYear=FY 2025-26")
                        .header(HttpHeaders.AUTHORIZATION, bearer(memberUser)))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.annualGrossRevenue").value(68500000));

        // ADMIN adds department & GST quarter
        mockMvc.perform(post(base + "/departments")
                        .header(HttpHeaders.AUTHORIZATION, bearer(adminUser))
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                {
                                  "financialYear": "FY 2025-26",
                                  "department": "Core Engineering",
                                  "headcount": 18,
                                  "monthlyGrossPayroll": 1640000,
                                  "monthlyTds192": 238000,
                                  "monthlyEmployerPf": 108000
                                }
                                """))
                .andExpect(status().isCreated())
                .andExpect(jsonPath("$.headcount").value(18));

        mockMvc.perform(put(base + "/gst-quarters")
                        .header(HttpHeaders.AUTHORIZATION, bearer(adminUser))
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                {
                                  "financialYear": "FY 2025-26",
                                  "quarter": "Q1 (Apr–Jun)",
                                  "outputGst": 2840000,
                                  "inputTaxCredit": 1120000,
                                  "filedStatus": "Filed (GSTR-3B)"
                                }
                                """))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.quarter").value("Q1"))
                .andExpect(jsonPath("$.filedStatus").value("FILED_GSTR_3B"));

        // Audit logs exclude CIN, GSTIN, TAN, and financial amounts
        assertThat(auditLogs).isNotEmpty();
        for (AuditLog log : auditLogs) {
            assertThat(log.getMetadata())
                    .doesNotContainKey("cin")
                    .doesNotContainKey("gstin")
                    .doesNotContainKey("tan")
                    .doesNotContainKey("annualGrossRevenue");
        }
    }
}
