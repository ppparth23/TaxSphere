package com.taxsphere.integration;

import com.taxsphere.audit.AuditLog;
import com.taxsphere.audit.AuditLogRepository;
import com.taxsphere.consent.ConsentPurpose;
import com.taxsphere.consent.ConsentService;
import com.taxsphere.consent.GrantConsentRequest;
import com.taxsphere.organization.CreateOrganizationRequest;
import com.taxsphere.organization.OrganizationResponse;
import com.taxsphere.organization.OrganizationService;
import com.taxsphere.profile.ResidencyStatus;
import com.taxsphere.profile.TaxRegime;
import com.taxsphere.profile.UpdateUserProfileRequest;
import com.taxsphere.profile.UserProfileService;
import com.taxsphere.rulesengine.CalculationEnvelope;
import com.taxsphere.rulesengine.EngineModels;
import com.taxsphere.rulesengine.TaxCalculationService;
import com.taxsphere.security.AuthenticatedUser;
import com.taxsphere.taxinput.corporate.*;
import com.taxsphere.taxinput.gig.*;
import com.taxsphere.taxinput.individual.*;
import com.taxsphere.user.UserAccount;
import com.taxsphere.user.UserAccountRepository;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.condition.EnabledIfEnvironmentVariable;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.test.context.DynamicPropertyRegistry;
import org.springframework.test.context.DynamicPropertySource;

import java.math.BigDecimal;
import java.time.LocalDate;
import java.util.List;
import java.util.UUID;

import static org.assertj.core.api.Assertions.assertThat;

/**
 * Isolated end-to-end PostgreSQL + Phase 6B Node rules-engine integration test:
 * persists profile/tax inputs to {@code TAXSPHERE_TEST_DB_URL} and invokes {@link TaxCalculationService}
 * through {@code NodeTaxRulesEngineAdapter} against unmodified {@code TaxSphere/src/utils/indianTaxEngine.ts}.
 *
 * Never targets the {@code /taxsphere} development database.
 */
@SpringBootTest
@EnabledIfEnvironmentVariable(named = "TAXSPHERE_TEST_DB_URL", matches = "jdbc:postgresql://.+")
@EnabledIfEnvironmentVariable(named = "DB_USERNAME", matches = ".+")
@EnabledIfEnvironmentVariable(named = "DB_PASSWORD", matches = ".+")
@EnabledIfEnvironmentVariable(named = "JWT_SECRET", matches = ".{32,}")
class PostgresRulesEngineEndToEndIntegrationTest {

    @DynamicPropertySource
    static void registerIsolatedTestDatabase(DynamicPropertyRegistry registry) {
        String testDbUrl = System.getenv("TAXSPHERE_TEST_DB_URL");
        if (testDbUrl != null && testDbUrl.matches(".*/taxsphere(\\?.*)?$")) {
            throw new IllegalStateException(
                    "Refusing to run integration tests against the /taxsphere development database.");
        }
        registry.add("spring.datasource.url", () -> testDbUrl);
    }

    @Autowired private UserAccountRepository userAccountRepository;
    @Autowired private UserProfileService userProfileService;
    @Autowired private OrganizationService organizationService;
    @Autowired private ConsentService consentService;
    @Autowired private IndividualTaxInputsService individualService;
    @Autowired private GigTaxInputsService gigService;
    @Autowired private CorporateTaxInputsService corporateService;
    @Autowired private TaxCalculationService taxCalculationService;
    @Autowired private AuditLogRepository auditLogRepository;
    @Autowired private JdbcTemplate jdbcTemplate;

    @Test
    void computesDeterministicResultsFromPersistedPostgresInputsViaNodeAdapter() {
        String email = "pg-calc-" + UUID.randomUUID() + "@taxsphere.local";
        UserAccount user = userAccountRepository.saveAndFlush(
                new UserAccount(email, "$2a$10$fixedTestHashValueOnly", "Calc E2E User"));
        AuthenticatedUser principal = new AuthenticatedUser(user.getId(), user.getEmail());
        UUID orgId = null;

        try {
            consentService.grantUserConsent(principal,
                    new GrantConsentRequest(ConsentPurpose.PERSONAL_TAX_ADVISORY, "v1", null));
            consentService.grantUserConsent(principal,
                    new GrantConsentRequest(ConsentPurpose.GIG_TAX_PROCESSING, "v1", null));

            userProfileService.updateMyProfile(principal, new UpdateUserProfileRequest(
                    "Aarav Sharma", "+91 98204 51729", "ABCPS4821K", LocalDate.of(1993, 7, 14),
                    "Bengaluru", true, ResidencyStatus.RESIDENT, TaxRegime.NEW,
                    "TechVista", "Engineer", "E1", null, null, null
            ));

            individualService.upsertSalary(principal, new SalaryStructureRequest(
                    "FY 2025-26",
                    new BigDecimal("95000.00"), new BigDecimal("47500.00"), new BigDecimal("52500.00"),
                    new BigDecimal("5000.00"), new BigDecimal("260000.00"), new BigDecimal("68000.00"),
                    new BigDecimal("11400.00"), new BigDecimal("11400.00"), new BigDecimal("200.00"),
                    new BigDecimal("24500.00"), new BigDecimal("36000.00"), new BigDecimal("45000.00"),
                    new BigDecimal("2480000.00"), new BigDecimal("161200.00")
            ));
            individualService.upsertDeductions(principal, new TaxDeductionsRequest(
                    "FY 2025-26",
                    new BigDecimal("150000.00"), new BigDecimal("25000.00"), new BigDecimal("25000.00"),
                    false, new BigDecimal("50000.00"), BigDecimal.ZERO, new BigDecimal("10000.00"),
                    BigDecimal.ZERO, BigDecimal.ZERO
            ));

            CalculationEnvelope<EngineModels.IndividualEngineOutput> indResult =
                    taxCalculationService.calculateIndividual(principal, "FY 2025-26");
            assertThat(indResult.metadata().financialYear()).isEqualTo("FY 2025-26");
            assertThat(indResult.metadata().assessmentYear()).isEqualTo("AY 2026-27");
            assertThat(indResult.calculation().comparison().hraExemption()).isEqualByComparingTo("318000");
            assertThat(indResult.calculation().comparison().newRegime().totalTaxLiability())
                    .isEqualByComparingTo("390936");

            gigService.upsertProfile(principal, new GigProfileRequest(
                    "FY 2025-26", "Consultant", PresumptiveScheme.SEC_44ADA, false,
                    new BigDecimal("2000000.00"),
                    new QuarterlyAdvancePaid(
                            new BigDecimal("15000.00"), new BigDecimal("20000.00"),
                            new BigDecimal("15000.00"), BigDecimal.ZERO)
            ));
            gigService.createStream(principal, new GigIncomeStreamRequest(
                    "FY 2025-26", "FinStack Global", GigStreamType.FREELANCE_RETAINER,
                    new BigDecimal("88000.00"), new BigDecimal("704000.00"),
                    new BigDecimal("10.000"), GigTdsSection.SEC_194J, true
            ));
            CalculationEnvelope<EngineModels.GigEngineOutput> gigResult =
                    taxCalculationService.calculateGig(principal, "FY 2025-26");
            assertThat(gigResult.calculation().presumptive44ADATaxable()).isEqualByComparingTo("528000");

            OrganizationResponse org = organizationService.createOrganization(
                    principal, new CreateOrganizationRequest("PG Calc Corp", null, null, null));
            orgId = org.id();
            consentService.grantOrganizationConsent(principal, orgId,
                    new GrantConsentRequest(ConsentPurpose.CORPORATE_RECONCILIATION, "v1", null));

            corporateService.upsertSummary(principal, orgId, new CorporateTaxSummaryRequest(
                    "FY 2025-26", "PG Calc Corp Pvt. Ltd.", null, null, null,
                    LocalDate.of(2020, 4, 16), CorporateTaxSection.SEC_115BAA,
                    new BigDecimal("68500000.00"), new BigDecimal("19400000.00"),
                    new BigDecimal("2850000.00"), new BigDecimal("1420000.00"),
                    new BigDecimal("54200000.00"), new BigDecimal("3600000.00"),
                    new BigDecimal("1480000.00")
            ));
            corporateService.createDepartment(principal, orgId, new CorporatePayrollDepartmentRequest(
                    "FY 2025-26", "Engineering", 18,
                    new BigDecimal("1640000.00"), new BigDecimal("238000.00"), new BigDecimal("108000.00")
            ));
            CalculationEnvelope<EngineModels.CorporateEngineOutput> corpResult =
                    taxCalculationService.calculateCorporate(principal, orgId, "FY 2025-26");
            assertThat(corpResult.calculation().sec115BAA().totalTax()).isEqualByComparingTo("6329752");

            List<AuditLog> logs = auditLogRepository.findByActorUserIdOrderByCreatedAtDesc(user.getId());
            assertThat(logs)
                    .extracting(AuditLog::getAction)
                    .contains("INDIVIDUAL_TAX_CALCULATED", "GIG_TAX_CALCULATED", "CORPORATE_TAX_CALCULATED");
        } finally {
            if (orgId != null) {
                jdbcTemplate.update("DELETE FROM corporate_gst_quarters WHERE organization_id = ?", orgId);
                jdbcTemplate.update("DELETE FROM corporate_payroll_departments WHERE organization_id = ?", orgId);
                jdbcTemplate.update("DELETE FROM corporate_tax_summaries WHERE organization_id = ?", orgId);
                jdbcTemplate.update("DELETE FROM audit_logs WHERE organization_id = ?", orgId);
                jdbcTemplate.update("DELETE FROM consents WHERE subject_organization_id = ?", orgId);
                jdbcTemplate.update("DELETE FROM organization_memberships WHERE organization_id = ?", orgId);
                jdbcTemplate.update("DELETE FROM organizations WHERE id = ?", orgId);
            }
            jdbcTemplate.update("DELETE FROM gig_expenses WHERE user_id = ?", user.getId());
            jdbcTemplate.update("DELETE FROM gig_income_streams WHERE user_id = ?", user.getId());
            jdbcTemplate.update("DELETE FROM gig_tax_profiles WHERE user_id = ?", user.getId());
            jdbcTemplate.update("DELETE FROM tax_deductions WHERE user_id = ?", user.getId());
            jdbcTemplate.update("DELETE FROM salary_structures WHERE user_id = ?", user.getId());
            jdbcTemplate.update("DELETE FROM user_profiles WHERE user_id = ?", user.getId());
            jdbcTemplate.update("DELETE FROM audit_logs WHERE actor_user_id = ?", user.getId());
            jdbcTemplate.update("DELETE FROM consents WHERE subject_user_id = ?", user.getId());
            jdbcTemplate.update("DELETE FROM users WHERE id = ?", user.getId());
        }
    }
}
