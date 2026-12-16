package com.taxsphere.gig;

import com.taxsphere.platform.AlertSeverity;
import com.taxsphere.platform.PlatformAlertService;
import org.springframework.scheduling.annotation.Scheduled;
import org.springframework.stereotype.Component;

import java.math.BigDecimal;
import java.util.List;
import java.util.Map;

/**
 * Scheduled job (enabled via @EnableScheduling) scanning gig Tax Wallets for upcoming quarterly deadlines.
 */
@Component
public class AdvanceTaxReminderScheduler {

    private final TaxWalletRepository walletRepository;
    private final GigAutopilotService gigAutopilotService;
    private final PlatformAlertService alertService;

    public AdvanceTaxReminderScheduler(
            TaxWalletRepository walletRepository,
            GigAutopilotService gigAutopilotService,
            PlatformAlertService alertService) {
        this.walletRepository = walletRepository;
        this.gigAutopilotService = gigAutopilotService;
        this.alertService = alertService;
    }

    // Runs daily at 09:00 AM server time
    @Scheduled(cron = "0 0 9 * * *")
    public void checkUpcomingAdvanceTaxDeadlines() {
        List<TaxWallet> wallets = walletRepository.findAll();
        for (TaxWallet wallet : wallets) {
            if (wallet.getParkedTaxBalance().compareTo(new BigDecimal("10000")) < 0) {
                continue; // Advance tax applies when net liability exceeds Rs. 10,000
            }
            for (Map<String, Object> q : gigAutopilotService.getDynamicQuarterlyDeadlines(wallet)) {
                if ("DUE_SOON".equals(q.get("status"))) {
                    alertService.raiseAlert(
                            "GIG",
                            wallet.getUserId(),
                            AlertSeverity.WARNING,
                            "ADVANCE_TAX_DUE_SOON",
                            "Quarterly advance-tax installment " + q.get("quarter") + " due on " + q.get("dueDate")
                                    + " (" + q.get("daysRemaining") + " days left). Parked Tax Wallet balance: Rs. "
                                    + wallet.getParkedTaxBalance(),
                            q.get("quarter") + "-" + q.get("dueDate")
                    );
                }
            }
        }
    }
}
