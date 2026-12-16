package com.taxsphere.integration;

import com.taxsphere.consent.ConsentPurpose;
import com.taxsphere.consent.ConsentRequiredException;
import com.taxsphere.consent.ConsentService;
import com.taxsphere.consent.GrantConsentRequest;
import com.taxsphere.organization.CreateOrganizationRequest;
import com.taxsphere.organization.OrganizationResponse;
import com.taxsphere.organization.OrganizationService;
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
import java.util.UUID;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;

/**
 * Isolated PostgreSQL integration test for Flyway V7 tax-input tables, Hibernate schema validation,
 * BigDecimal money precision, and ConsentService fail-closed enforcement.
 *
 * Strictly isolated: skipped unless {@code TAXSPHERE_TEST_DB_URL}, {@code DB_USERNAME}, {@code DB_PASSWORD},
 * and {@code JWT_SECRET} are configured, and refuses to target the {@code /taxsphere} development database.
 */
@SpringBootTest
@EnabledIfEnvironmentVariable(named = "TAXSPHERE_TEST_DB_URL", matches = "jdbc:postgresql://.+")
@EnabledIfEnvironmentVariable(named = "DB_USERNAME", matches = ".+")
@EnabledIfEnvironmentVariable(named = "DB_PASSWORD", matches = ".+")
@EnabledIfEnvironmentVariable(named = "JWT_SECRET", matches = ".{32,}")
class PostgresTaxInputsIntegrationTest {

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
    @Autowired private OrganizationService organizationService;
    @Autowired private ConsentService consentService;
    @Autowired private IndividualTaxInputsService individualService;
    @Autowired private GigTaxInputsService gigService;
    @Autowired private CorporateTaxInputsService corporateService;
    @Autowired private JdbcTemplate jdbcTemplate;

    @Test
    void persistsIndividualGigAndCorporateTaxInputsWithConsentInIsolatedPostgres() {
        String email = "pg-taxinput-" + UUID.randomUUID() + "@taxsphere.local";
        UserAccount user = userAccountRepository.saveAndFlush(
                new UserAccount(email, "$2a$10$fixedTestHashValueOnly", "Tax Input PG User"));
        AuthenticatedUser principal = new AuthenticatedUser(user.getId(), user.getEmail());
        UUID orgId = null;

        try {
            assertThatThrownBy(() -> individualService.getSalary(principal, "FY 2025-26"))
                    .isInstanceOf(ConsentRequiredException.class);

            consentService.grantUserConsent(principal,
                    new GrantConsentRequest(ConsentPurpose.PERSONAL_TAX_ADVISORY, "v1", null));
            consentService.grantUserConsent(principal,
                    new GrantConsentRequest(ConsentPurpose.GIG_TAX_PROCESSING, "v1", null));

            SalaryStructureResponse salary = individualService.upsertSalary(principal, new SalaryStructureRequest(
                    "FY 2025-26",
                    new BigDecimal("95000.00"), new BigDecimal("47500.00"), new BigDecimal("52500.00"),
                    new BigDecimal("5000.00"), new BigDecimal("260000.00"), new BigDecimal("68000.00"),
                    new BigDecimal("11400.00"), new BigDecimal("11400.00"), new BigDecimal("200.00"),
                    new BigDecimal("24500.00"), new BigDecimal("36000.00"), new BigDecimal("45000.00"),
                    new BigDecimal("2480000.00"), new BigDecimal("161200.00")
            ));
            assertThat(salary.basicMonthly()).isEqualByComparingTo("95000.00");

            TaxDeductionsResponse ded = individualService.upsertDeductions(principal, new TaxDeductionsRequest(
                    "FY 2025-26",
                    new BigDecimal("150000.00"), new BigDecimal("25000.00"), new BigDecimal("50000.00"),
                    true, new BigDecimal("50000.00"), BigDecimal.ZERO, new BigDecimal("10000.00"),
                    BigDecimal.ZERO, BigDecimal.ZERO
            ));
            assertThat(ded.parentsAreSeniorCitizens()).isTrue();

            GigProfileResponse gigProfile = gigService.upsertProfile(principal, new GigProfileRequest(
                    "FY 2025-26", "Independent Consultant", PresumptiveScheme.SEC_44ADA, false,
                    new BigDecimal("2000000.00"),
                    new QuarterlyAdvancePaid(
                            new BigDecimal("15000.00"), new BigDecimal("20000.00"),
                            new BigDecimal("15000.00"), BigDecimal.ZERO)
            ));
            assertThat(gigProfile.presumptiveScheme()).isEqualTo(PresumptiveScheme.SEC_44ADA);

            gigService.createStream(principal, new GigIncomeStreamRequest(
                    "FY 2025-26", "FinStack Global", GigStreamType.FREELANCE_RETAINER,
                    new BigDecimal("88000.00"), new BigDecimal("704000.00"),
                    new BigDecimal("10.000"), GigTdsSection.SEC_194J, true
            ));
            gigService.createExpense(principal, new GigExpenseRequest(
                    "FY 2025-26", "SaaS Tools", "Cloud Hosting",
                    new BigDecimal("76400.00"), new BigDecimal("100.00")
            ));

            OrganizationResponse org = organizationService.createOrganization(
                    principal, new CreateOrganizationRequest("PG Corp Tax Inputs", null, null, null));
            orgId = org.id();
            consentService.grantOrganizationConsent(principal, orgId,
                    new GrantConsentRequest(ConsentPurpose.CORPORATE_RECONCILIATION, "v1", null));

            CorporateTaxSummaryResponse summary = corporateService.upsertSummary(principal, orgId,
                    new CorporateTaxSummaryRequest(
                            "FY 2025-26", "PG Corp Tax Inputs Pvt. Ltd.",
                            "U72900KA2020PTC138412", "29AABCT8492K1Z4", "BLRT10492F",
                            LocalDate.of(2020, 4, 16), CorporateTaxSection.SEC_115BAA,
                            new BigDecimal("68500000.00"), new BigDecimal("19400000.00"),
                            new BigDecimal("2850000.00"), new BigDecimal("1420000.00"),
                            new BigDecimal("54200000.00"), new BigDecimal("3600000.00"),
                            new BigDecimal("1480000.00")
                    ));
            assertThat(summary.annualGrossRevenue()).isEqualByComparingTo("68500000.00");

            corporateService.createDepartment(principal, orgId, new CorporatePayrollDepartmentRequest(
                    "FY 2025-26", "Engineering", 18,
                    new BigDecimal("1640000.00"), new BigDecimal("238000.00"), new BigDecimal("108000.00")
            ));
            corporateService.upsertGstQuarter(principal, orgId, new CorporateGstQuarterRequest(
                    "FY 2025-26", GstQuarterCode.Q1,
                    new BigDecimal("2840000.00"), new BigDecimal("1120000.00"), GstFiledStatus.FILED_GSTR_3B
            ));
            assertThat(corporateService.listGstQuarters(principal, orgId, "FY 2025-26")).hasSize(1);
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
            jdbcTemplate.update("DELETE FROM audit_logs WHERE actor_user_id = ?", user.getId());
            jdbcTemplate.update("DELETE FROM consents WHERE subject_user_id = ?", user.getId());
            jdbcTemplate.update("DELETE FROM users WHERE id = ?", user.getId());
        }
    }
}
