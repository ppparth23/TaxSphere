package com.taxsphere.integration;

import com.taxsphere.finance.PagedResponse;
import com.taxsphere.finance.insurance.*;
import com.taxsphere.finance.investment.*;
import com.taxsphere.finance.networth.*;
import com.taxsphere.finance.transaction.*;
import com.taxsphere.security.AuthenticatedUser;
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

/**
 * Live PostgreSQL integration test for Flyway V6 ({@code investments}, {@code insurance_policies},
 * {@code transactions}, {@code assets}, {@code liabilities}) and Hibernate schema validation.
 *
 * Strictly isolated: skipped unless {@code TAXSPHERE_TEST_DB_URL}, {@code DB_USERNAME}, {@code DB_PASSWORD},
 * and {@code JWT_SECRET} are present, and refuses to target the {@code /taxsphere} development database.
 */
@SpringBootTest
@EnabledIfEnvironmentVariable(named = "TAXSPHERE_TEST_DB_URL", matches = "jdbc:postgresql://.+")
@EnabledIfEnvironmentVariable(named = "DB_USERNAME", matches = ".+")
@EnabledIfEnvironmentVariable(named = "DB_PASSWORD", matches = ".+")
@EnabledIfEnvironmentVariable(named = "JWT_SECRET", matches = ".{32,}")
class PostgresPersonalFinanceIntegrationTest {

    @DynamicPropertySource
    static void registerIsolatedTestDatabase(DynamicPropertyRegistry registry) {
        String testDbUrl = System.getenv("TAXSPHERE_TEST_DB_URL");
        if (testDbUrl != null && testDbUrl.matches(".*/taxsphere(\\?.*)?$")) {
            throw new IllegalStateException(
                    "Refusing to run integration tests against the /taxsphere development database.");
        }
        registry.add("spring.datasource.url", () -> testDbUrl);
    }

    @Autowired
    private UserAccountRepository userAccountRepository;
    @Autowired
    private InvestmentService investmentService;
    @Autowired
    private InsurancePolicyService insurancePolicyService;
    @Autowired
    private TransactionService transactionService;
    @Autowired
    private NetWorthService netWorthService;
    @Autowired
    private JdbcTemplate jdbcTemplate;

    @Test
    void persistsAndFiltersPersonalFinanceRecordsInIsolatedPostgres() {
        String email = "pg-finance-" + UUID.randomUUID() + "@taxsphere.local";
        UserAccount user = userAccountRepository.saveAndFlush(
                new UserAccount(email, "$2a$10$fixedTestHashValueOnly", "Finance PG User"));
        AuthenticatedUser principal = new AuthenticatedUser(user.getId(), user.getEmail());

        try {
            InvestmentResponse inv = investmentService.create(principal, new InvestmentRequest(
                    "PPF Account", InvestmentCategory.PPF,
                    new BigDecimal("150000.00"), new BigDecimal("172500.00"), BigDecimal.ZERO,
                    LocalDate.of(2024, 4, 5), null, null, InvestmentTaxSection.SECTION_80C, "ELSS lock-in"
            ));
            assertThat(investmentService.list(principal, "PPF", 0, 10).items())
                    .extracting(InvestmentResponse::id).containsExactly(inv.id());

            InsurancePolicyResponse pol = insurancePolicyService.create(principal, new InsurancePolicyRequest(
                    "HDFC Ergo", "Optima", "POL-1234", InsuranceCategory.HEALTH_INSURANCE,
                    new BigDecimal("1000000.00"), new BigDecimal("18000.00"), PremiumFrequency.ANNUAL,
                    LocalDate.of(2025, 4, 1), LocalDate.of(2026, 4, 1), LocalDate.of(2026, 4, 1),
                    "Spouse Name", "Spouse", InsuranceTaxSection.SECTION_80D_SELF
            ));
            assertThat(insurancePolicyService.list(principal, "HEALTH_INSURANCE", 0, 10).items())
                    .extracting(InsurancePolicyResponse::id).containsExactly(pol.id());

            transactionService.create(principal, new TransactionRequest(
                    LocalDate.of(2026, 1, 10), "Monthly SIP Mutual Fund",
                    TransactionCategory.INVESTMENTS, TransactionType.DEBIT,
                    new BigDecimal("25000.00"), PaymentMethod.AUTO_DEBIT_ECS,
                    TransactionStatus.COMPLETED, "FY 2025-26"
            ));
            PagedResponse<TransactionResponse> filteredTxns = transactionService.list(
                    principal, "Investments", "Debit", "FY 2025-26", "mutual", "amount", "desc", 0, 10);
            assertThat(filteredTxns.totalElements()).isEqualTo(1);

            AssetResponse asset = netWorthService.createAsset(principal, new AssetRequest(
                    "Gold Coins", AssetCategory.GOLD, new BigDecimal("200000.00"),
                    new BigDecimal("255000.00"), LocalDate.of(2023, 10, 15),
                    ValuationMethod.MARKET_VALUE_APPRECIATION, "Bank Locker"
            ));
            LiabilityResponse liab = netWorthService.createLiability(principal, new LiabilityRequest(
                    "Car Loan", "ICICI", LiabilityCategory.CAR_LOANS,
                    new BigDecimal("350000.00"), new BigDecimal("700000.00"),
                    new BigDecimal("16500.00"), new BigDecimal("9.150"), 24, null
            ));
            assertThat(netWorthService.listAssets(principal, 0, 10).items())
                    .extracting(AssetResponse::id).containsExactly(asset.id());
            assertThat(netWorthService.listLiabilities(principal, 0, 10).items())
                    .extracting(LiabilityResponse::id).containsExactly(liab.id());
        } finally {
            jdbcTemplate.update("DELETE FROM audit_logs WHERE actor_user_id = ?", user.getId());
            jdbcTemplate.update("DELETE FROM liabilities WHERE user_id = ?", user.getId());
            jdbcTemplate.update("DELETE FROM assets WHERE user_id = ?", user.getId());
            jdbcTemplate.update("DELETE FROM transactions WHERE user_id = ?", user.getId());
            jdbcTemplate.update("DELETE FROM insurance_policies WHERE user_id = ?", user.getId());
            jdbcTemplate.update("DELETE FROM investments WHERE user_id = ?", user.getId());
            jdbcTemplate.update("DELETE FROM users WHERE id = ?", user.getId());
        }
    }
}
