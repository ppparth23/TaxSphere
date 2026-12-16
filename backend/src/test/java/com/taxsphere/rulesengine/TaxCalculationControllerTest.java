package com.taxsphere.rulesengine;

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
import org.springframework.http.HttpHeaders;
import org.springframework.http.MediaType;
import org.springframework.test.context.TestPropertySource;
import org.springframework.test.context.bean.override.mockito.MockitoBean;
import org.springframework.test.util.ReflectionTestUtils;
import org.springframework.test.web.servlet.MockMvc;

import java.math.BigDecimal;
import java.time.Instant;
import java.time.LocalDate;
import java.util.*;
import java.util.concurrent.ConcurrentHashMap;

import static org.assertj.core.api.Assertions.assertThat;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.Mockito.when;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

@WebMvcTest(controllers = TaxCalculationController.class)
@Import({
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
        "taxsphere.rules-engine.node.timeout-ms=5000"
})
class TaxCalculationControllerTest {

    @Autowired
    private MockMvc mockMvc;

    @Autowired
    private JwtService jwtService;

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
                corpOrg.getId(), memberUser.getId(), MembershipStatus.ACTIVE))
                .thenReturn(Optional.of(mem));
        when(membershipRepository.findByOrganizationIdAndUserIdAndStatus(
                corpOrg.getId(), outsiderUser.getId(), MembershipStatus.ACTIVE))
                .thenReturn(Optional.empty());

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

        GigIncomeStreamEntity stream = new GigIncomeStreamEntity(memberUser.getId(), "FY 2025-26");
        ReflectionTestUtils.setField(stream, "id", UUID.randomUUID());
        stream.setClientOrPlatform("FinStack Global");
        stream.setStreamType(GigStreamType.FREELANCE_RETAINER);
        stream.setMonthlyAvgPayout(new BigDecimal("88000"));
        stream.setYtdReceived(new BigDecimal("704000"));
        stream.setTdsDeductedRate(new BigDecimal("10"));
        stream.setTdsSection(GigTdsSection.SEC_194J);
        stream.setGstApplicable(true);
        when(gigStreamRepository.findByUserIdAndFinancialYearOrderByCreatedAtDesc(memberUser.getId(), "FY 2025-26"))
                .thenReturn(List.of(stream));
        when(gigExpenseRepository.findByUserIdAndFinancialYearOrderByCreatedAtDesc(memberUser.getId(), "FY 2025-26"))
                .thenReturn(List.of());

        CorporateTaxSummaryEntity corp = new CorporateTaxSummaryEntity(corpOrg.getId(), "FY 2025-26");
        ReflectionTestUtils.setField(corp, "id", UUID.randomUUID());
        corp.setCompanyName("TechVista Cloud Systems Pvt. Ltd.");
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

        CorporatePayrollDepartmentEntity dept = new CorporatePayrollDepartmentEntity(corpOrg.getId(), "FY 2025-26");
        ReflectionTestUtils.setField(dept, "id", UUID.randomUUID());
        dept.setDepartment("Engineering");
        dept.setHeadcount(18);
        dept.setMonthlyGrossPayroll(new BigDecimal("1640000"));
        dept.setMonthlyTds192(new BigDecimal("238000"));
        dept.setMonthlyEmployerPf(new BigDecimal("108000"));
        when(corporateDeptRepository.findByOrganizationIdAndFinancialYearOrderByCreatedAtDesc(corpOrg.getId(), "FY 2025-26"))
                .thenReturn(List.of(dept));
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
    void enforcesAuthConsentAuthorizationAndUnsupportedYearBeforeExecutingEngine() throws Exception {
        mockMvc.perform(post("/api/v1/calculations/individual")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"financialYear\":\"FY 2025-26\"}"))
                .andExpect(status().isUnauthorized());

        // Unsupported ambiguous year -> 400 UNSUPPORTED_TAX_YEAR
        mockMvc.perform(post("/api/v1/calculations/individual")
                        .header(HttpHeaders.AUTHORIZATION, bearer(memberUser))
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"financialYear\":\"2026-27\"}"))
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.error").value("UNSUPPORTED_TAX_YEAR"));

        // Missing user consent -> 412 CONSENT_REQUIRED
        mockMvc.perform(post("/api/v1/calculations/individual")
                        .header(HttpHeaders.AUTHORIZATION, bearer(memberUser))
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"financialYear\":\"FY 2025-26\"}"))
                .andExpect(status().isPreconditionFailed())
                .andExpect(jsonPath("$.error").value("CONSENT_REQUIRED"));

        // Non-member outsider -> 403 FORBIDDEN (even when org consent is absent)
        mockMvc.perform(post("/api/v1/organizations/" + corpOrg.getId() + "/calculations/corporate")
                        .header(HttpHeaders.AUTHORIZATION, bearer(outsiderUser))
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"financialYear\":\"FY 2025-26\"}"))
                .andExpect(status().isForbidden());

        // Active member without org consent -> 412 CONSENT_REQUIRED
        mockMvc.perform(post("/api/v1/organizations/" + corpOrg.getId() + "/calculations/corporate")
                        .header(HttpHeaders.AUTHORIZATION, bearer(memberUser))
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"financialYear\":\"FY 2025-26\"}"))
                .andExpect(status().isPreconditionFailed())
                .andExpect(jsonPath("$.error").value("CONSENT_REQUIRED"));
    }

    @Test
    void computesIndividualGigAndCorporateViaRealNodeAdapterWhenAuthorized() throws Exception {
        grantUserConsent(ConsentPurpose.PERSONAL_TAX_ADVISORY);
        grantUserConsent(ConsentPurpose.GIG_TAX_PROCESSING);
        grantOrgConsent(ConsentPurpose.CORPORATE_RECONCILIATION);

        mockMvc.perform(post("/api/v1/calculations/individual")
                        .header(HttpHeaders.AUTHORIZATION, bearer(memberUser))
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"financialYear\":\"FY 2025-26\"}"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.metadata.financialYear").value("FY 2025-26"))
                .andExpect(jsonPath("$.metadata.assessmentYear").value("AY 2026-27"))
                .andExpect(jsonPath("$.metadata.ruleVersion").value("indianTaxEngine.ts@frontend-v1"))
                .andExpect(jsonPath("$.calculation.comparison.hraExemption").value(318000))
                .andExpect(jsonPath("$.calculation.comparison.newRegime.totalTaxLiability").value(390936));

        mockMvc.perform(post("/api/v1/calculations/gig")
                        .header(HttpHeaders.AUTHORIZATION, bearer(memberUser))
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"financialYear\":\"FY 2025-26\"}"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.metadata.financialYear").value("FY 2025-26"))
                .andExpect(jsonPath("$.calculation.presumptive44ADATaxable").value(528000))
                .andExpect(jsonPath("$.calculation.tds194Credit").value(105600));

        mockMvc.perform(post("/api/v1/organizations/" + corpOrg.getId() + "/calculations/corporate")
                        .header(HttpHeaders.AUTHORIZATION, bearer(memberUser))
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"financialYear\":\"FY 2025-26\"}"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.metadata.assessmentYear").value("AY 2026-27"))
                .andExpect(jsonPath("$.calculation.sec115BAA.totalTax").value(6329752));

        // Missing FY inputs cleanly return 404 NOT_FOUND
        mockMvc.perform(post("/api/v1/calculations/individual")
                        .header(HttpHeaders.AUTHORIZATION, bearer(memberUser))
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"financialYear\":\"FY 2024-25\"}"))
                .andExpect(status().isNotFound());

        assertThat(auditLogs)
                .extracting(AuditLog::getAction)
                .containsExactly("INDIVIDUAL_TAX_CALCULATED", "GIG_TAX_CALCULATED", "CORPORATE_TAX_CALCULATED");
        for (AuditLog entry : auditLogs) {
            assertThat(entry.getMetadata())
                    .doesNotContainKey("grossAnnualIncome")
                    .doesNotContainKey("totalTaxLiability")
                    .doesNotContainKey("annualGrossRevenue");
        }
    }
}
