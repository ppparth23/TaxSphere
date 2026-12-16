package com.taxsphere.auth;

import com.taxsphere.TaxSphereBackendApplication;
import com.taxsphere.audit.AuditLogRepository;
import com.taxsphere.consent.ConsentRepository;
import com.taxsphere.finance.insurance.InsurancePolicyRepository;
import com.taxsphere.finance.investment.InvestmentRepository;
import com.taxsphere.finance.networth.AssetRepository;
import com.taxsphere.finance.networth.LiabilityRepository;
import com.taxsphere.finance.transaction.TransactionRepository;
import com.taxsphere.organization.OrganizationMembershipRepository;
import com.taxsphere.organization.OrganizationRepository;
import com.taxsphere.profile.UserProfileRepository;
import com.taxsphere.taxinput.corporate.CorporateGstQuarterRepository;
import com.taxsphere.taxinput.corporate.CorporatePayrollDepartmentRepository;
import com.taxsphere.taxinput.corporate.CorporateTaxSummaryRepository;
import com.taxsphere.taxinput.gig.GigExpenseRepository;
import com.taxsphere.taxinput.gig.GigIncomeStreamRepository;
import com.taxsphere.taxinput.gig.GigTaxProfileRepository;
import com.taxsphere.taxinput.individual.SalaryStructureRepository;
import com.taxsphere.taxinput.individual.TaxDeductionsRepository;
import com.taxsphere.user.UserAccount;
import com.taxsphere.user.UserAccountRepository;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.context.ApplicationContext;
import org.springframework.security.crypto.bcrypt.BCryptPasswordEncoder;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.security.web.SecurityFilterChain;
import org.springframework.test.context.ActiveProfiles;
import org.springframework.test.context.bean.override.mockito.MockitoBean;

import javax.sql.DataSource;
import java.util.Optional;

import static org.assertj.core.api.Assertions.assertThat;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.Mockito.when;

/**
 * Verifies the full {@link TaxSphereBackendApplication} boots cleanly under
 * {@code spring.main.web-application-type=none} with {@code demo-password-reset} active
 * while keeping {@link PasswordEncoder} available and skipping servlet {@link SecurityFilterChain}.
 */
@SpringBootTest(
        classes = TaxSphereBackendApplication.class,
        webEnvironment = SpringBootTest.WebEnvironment.NONE,
        properties = {
                "spring.main.web-application-type=none",
                "taxsphere.demo-recovery.confirm=true",
                "taxsphere.demo-recovery.emails=aarav.demo@taxsphere.local",
                "taxsphere.demo-recovery.password=ContextRecovery#2026",
                "taxsphere.demo-recovery.exit-on-complete=false",
                "taxsphere.security.jwt.secret=test-only-hmac-sha256-key-with-sufficient-length-and-entropy-0123456789",
                "spring.autoconfigure.exclude="
                        + "org.springframework.boot.autoconfigure.jdbc.DataSourceAutoConfiguration,"
                        + "org.springframework.boot.autoconfigure.orm.jpa.HibernateJpaAutoConfiguration,"
                        + "org.springframework.boot.autoconfigure.flyway.FlywayAutoConfiguration"
        }
)
@ActiveProfiles("demo-password-reset")
class DemoPasswordRecoveryContextTest {

    @MockitoBean private DataSource dataSource;
    @MockitoBean private UserAccountRepository userAccountRepository;
    @MockitoBean private AuditLogRepository auditLogRepository;
    @MockitoBean private ConsentRepository consentRepository;
    @MockitoBean private InsurancePolicyRepository insurancePolicyRepository;
    @MockitoBean private InvestmentRepository investmentRepository;
    @MockitoBean private AssetRepository assetRepository;
    @MockitoBean private LiabilityRepository liabilityRepository;
    @MockitoBean private TransactionRepository transactionRepository;
    @MockitoBean private OrganizationMembershipRepository membershipRepository;
    @MockitoBean private OrganizationRepository organizationRepository;
    @MockitoBean private UserProfileRepository userProfileRepository;
    @MockitoBean private CorporateGstQuarterRepository corporateGstQuarterRepository;
    @MockitoBean private CorporatePayrollDepartmentRepository corporatePayrollDepartmentRepository;
    @MockitoBean private CorporateTaxSummaryRepository corporateTaxSummaryRepository;
    @MockitoBean private GigExpenseRepository gigExpenseRepository;
    @MockitoBean private GigIncomeStreamRepository gigIncomeStreamRepository;
    @MockitoBean private GigTaxProfileRepository gigTaxProfileRepository;
    @MockitoBean private SalaryStructureRepository salaryStructureRepository;
    @MockitoBean private TaxDeductionsRepository taxDeductionsRepository;

    @Autowired
    private ApplicationContext context;

    @Autowired
    private PasswordEncoder passwordEncoder;

    @Autowired
    private DemoPasswordRecoveryRunner runner;

    @Test
    void nonWebRecoveryContextStartsWithoutHttpSecurityAndEncodesDemoPasswords() {
        assertThat(context.getBeansOfType(SecurityFilterChain.class)).isEmpty();
        assertThat(passwordEncoder).isInstanceOf(BCryptPasswordEncoder.class);
        assertThat(context.getBean(DemoPasswordRecoveryService.class)).isNotNull();

        UserAccount demoUser = new UserAccount(
                DemoPasswordRecoveryService.DEMO_INDIVIDUAL_EMAIL,
                passwordEncoder.encode("PreviousRandom#1"),
                "Aarav Demo");
        when(userAccountRepository.findByEmail(DemoPasswordRecoveryService.DEMO_INDIVIDUAL_EMAIL))
                .thenReturn(Optional.of(demoUser));
        when(userAccountRepository.saveAndFlush(any(UserAccount.class)))
                .thenAnswer(inv -> inv.getArgument(0));

        runner.run(null);

        assertThat(passwordEncoder.matches("ContextRecovery#2026", demoUser.getPasswordHash())).isTrue();
    }
}
