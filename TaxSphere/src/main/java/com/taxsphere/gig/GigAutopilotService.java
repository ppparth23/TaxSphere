package com.taxsphere.gig;

import org.springframework.beans.factory.annotation.Value;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.math.BigDecimal;
import java.math.RoundingMode;
import java.time.Instant;
import java.time.LocalDate;
import java.time.temporal.ChronoUnit;
import java.util.ArrayList;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import java.util.stream.Collectors;

/**
 * Module C (C1-C5): Idempotent payout webhook processing, dynamic slab-aware tax calculation,
 * optimistic-locked Tax Wallet with credit/debit ledger, quarterly advance-tax tracking,
 * and cross-platform income consolidation (NITI Aayog, 2022).
 */
@Service
public class GigAutopilotService {

    private final TaxWalletRepository walletRepository;
    private final PayoutTransactionRepository transactionRepository;
    private final WalletLedgerRepository ledgerRepository;
    private final BigDecimal baseReserveRate;

    public GigAutopilotService(
            TaxWalletRepository walletRepository,
            PayoutTransactionRepository transactionRepository,
            WalletLedgerRepository ledgerRepository,
            @Value("${taxsphere.gig.default-tax-reserve-rate:0.10}") BigDecimal baseReserveRate) {
        this.walletRepository = walletRepository;
        this.transactionRepository = transactionRepository;
        this.ledgerRepository = ledgerRepository;
        this.baseReserveRate = baseReserveRate;
    }

    @Transactional
    public Map<String, Object> processPayoutWebhook(PayoutWebhookEvent event) {
        // Idempotency check: prevent double deduction on duplicate webhook delivery
        if (transactionRepository.existsById(event.transactionId())) {
            TaxWallet existingWallet = walletRepository.findById(event.userId()).orElse(new TaxWallet(event.userId()));
            return Map.of(
                    "status", "DUPLICATE_IGNORED",
                    "transactionId", event.transactionId(),
                    "parkedTaxBalance", existingWallet.getParkedTaxBalance()
            );
        }

        TaxWallet wallet = walletRepository.findById(event.userId()).orElseGet(() -> new TaxWallet(event.userId()));
        BigDecimal grossAmount = event.grossAmount().setScale(2, RoundingMode.HALF_UP);
        BigDecimal projectedCumulativeGross = wallet.getTotalMergedGrossIncome().add(grossAmount);

        // C2: Dynamic slab-aware reserve rate based on cumulative merged income (Sec 44ADA 50% presumptive margin)
        BigDecimal dynamicRate = computeDynamicReserveRate(projectedCumulativeGross);
        BigDecimal taxShare = grossAmount.multiply(dynamicRate).setScale(2, RoundingMode.HALF_UP);

        String fy = (event.financialYear() != null && !event.financialYear().isBlank()) ? event.financialYear() : "2026-27";

        PayoutTransaction tx = new PayoutTransaction();
        tx.setTransactionId(event.transactionId());
        tx.setUserId(event.userId());
        tx.setPlatformName(event.platformName());
        tx.setFinancialYear(fy);
        tx.setGrossPayoutAmount(grossAmount);
        tx.setEffectiveReserveRate(dynamicRate);
        tx.setTaxParkedAmount(taxShare);
        transactionRepository.save(tx);

        wallet.setTotalMergedGrossIncome(projectedCumulativeGross);
        wallet.setParkedTaxBalance(wallet.getParkedTaxBalance().add(taxShare));
        wallet.setUpdatedAt(Instant.now());
        walletRepository.save(wallet);

        WalletLedgerEntry credit = new WalletLedgerEntry();
        credit.setUserId(event.userId());
        credit.setEntryType("CREDIT_TAX_PARK");
        credit.setAmount(taxShare);
        credit.setReferenceId(tx.getTransactionId());
        ledgerRepository.save(credit);

        return Map.of(
                "status", "PARKED",
                "transactionId", tx.getTransactionId(),
                "platform", tx.getPlatformName(),
                "effectiveReserveRate", dynamicRate,
                "taxReserved", taxShare,
                "parkedTaxBalance", wallet.getParkedTaxBalance(),
                "totalMergedGrossIncome", wallet.getTotalMergedGrossIncome()
        );
    }

    @Transactional
    public Map<String, Object> remitAdvanceTax(String userId, AdvanceTaxPaymentRequest req) {
        TaxWallet wallet = walletRepository.findById(userId)
                .orElseThrow(() -> new IllegalArgumentException("No Tax Wallet found for user: " + userId));
        BigDecimal payAmount = req.amount().setScale(2, RoundingMode.HALF_UP);
        if (wallet.getParkedTaxBalance().compareTo(payAmount) < 0) {
            throw new IllegalArgumentException("Insufficient parked Tax Wallet balance. Available: " + wallet.getParkedTaxBalance());
        }

        wallet.setParkedTaxBalance(wallet.getParkedTaxBalance().subtract(payAmount));
        wallet.setTotalAdvanceTaxPaid(wallet.getTotalAdvanceTaxPaid().add(payAmount));
        wallet.setUpdatedAt(Instant.now());
        walletRepository.save(wallet);

        WalletLedgerEntry debit = new WalletLedgerEntry();
        debit.setUserId(userId);
        debit.setEntryType("DEBIT_ADVANCE_TAX");
        debit.setAmount(payAmount);
        debit.setReferenceId("ADVTAX-" + req.quarter().toUpperCase() + "-" + System.currentTimeMillis());
        ledgerRepository.save(debit);

        return Map.of(
                "status", "REMITTED",
                "quarter", req.quarter(),
                "amountPaid", payAmount,
                "remainingParkedBalance", wallet.getParkedTaxBalance(),
                "totalAdvanceTaxPaid", wallet.getTotalAdvanceTaxPaid(),
                "challanReference", debit.getReferenceId()
        );
    }

    @Transactional(readOnly = true)
    public Map<String, Object> getWalletSummary(String userId, String financialYear) {
        TaxWallet wallet = walletRepository.findById(userId).orElseGet(() -> new TaxWallet(userId));
        List<PayoutTransaction> history = (financialYear != null && !financialYear.isBlank())
                ? transactionRepository.findByUserIdAndFinancialYearOrderByReceivedAtDesc(userId, financialYear)
                : transactionRepository.findByUserIdOrderByReceivedAtDesc(userId);

        Map<String, BigDecimal> platformBreakdown = history.stream()
                .collect(Collectors.groupingBy(
                        PayoutTransaction::getPlatformName,
                        Collectors.reducing(BigDecimal.ZERO, PayoutTransaction::getGrossPayoutAmount, BigDecimal::add)
                ));

        Map<String, Object> summary = new LinkedHashMap<>();
        summary.put("userId", userId);
        summary.put("totalMergedGrossIncome", wallet.getTotalMergedGrossIncome());
        summary.put("parkedTaxBalance", wallet.getParkedTaxBalance());
        summary.put("totalAdvanceTaxPaid", wallet.getTotalAdvanceTaxPaid());
        summary.put("payoutCount", history.size());
        summary.put("platformBreakdown", platformBreakdown);
        summary.put("recentPayouts", history);
        summary.put("ledgerEntries", ledgerRepository.findByUserIdOrderByRecordedAtDesc(userId));
        summary.put("quarterlyDeadlines", getDynamicQuarterlyDeadlines(wallet));
        return summary;
    }

    /**
     * C4: Dynamically computes quarterly advance-tax deadlines, days remaining, and wallet coverage.
     */
    public List<Map<String, Object>> getDynamicQuarterlyDeadlines(TaxWallet wallet) {
        LocalDate today = LocalDate.now();
        int fyStartYear = today.getMonthValue() >= 4 ? today.getYear() : today.getYear() - 1;

        record QuarterDef(String code, LocalDate dueDate, BigDecimal cumulativePct) {}
        List<QuarterDef> defs = List.of(
                new QuarterDef("Q1", LocalDate.of(fyStartYear, 6, 15), new BigDecimal("0.15")),
                new QuarterDef("Q2", LocalDate.of(fyStartYear, 9, 15), new BigDecimal("0.45")),
                new QuarterDef("Q3", LocalDate.of(fyStartYear, 12, 15), new BigDecimal("0.75")),
                new QuarterDef("Q4", LocalDate.of(fyStartYear + 1, 3, 15), new BigDecimal("1.00"))
        );

        BigDecimal estimatedAnnualTax = wallet != null
                ? wallet.getParkedTaxBalance().add(wallet.getTotalAdvanceTaxPaid())
                : BigDecimal.ZERO;
        BigDecimal alreadyRemitted = wallet != null ? wallet.getTotalAdvanceTaxPaid() : BigDecimal.ZERO;
        BigDecimal parkedAvailable = wallet != null ? wallet.getParkedTaxBalance() : BigDecimal.ZERO;

        List<Map<String, Object>> schedule = new ArrayList<>();
        for (QuarterDef q : defs) {
            long daysRemaining = ChronoUnit.DAYS.between(today, q.dueDate());
            String state;
            if (daysRemaining < 0) {
                state = "PAST_DUE_DATE";
            } else if (daysRemaining <= 15) {
                state = "DUE_SOON";
            } else {
                state = "UPCOMING";
            }
            BigDecimal targetAmount = estimatedAnnualTax.multiply(q.cumulativePct()).setScale(2, RoundingMode.HALF_UP);
            BigDecimal remainingToRemit = targetAmount.subtract(alreadyRemitted).max(BigDecimal.ZERO);
            BigDecimal uncoveredShortfall = remainingToRemit.subtract(parkedAvailable).max(BigDecimal.ZERO);

            Map<String, Object> item = new LinkedHashMap<>();
            item.put("quarter", q.code());
            item.put("dueDate", q.dueDate().toString());
            item.put("daysRemaining", daysRemaining);
            item.put("status", state);
            item.put("cumulativeLiabilityPercent", q.cumulativePct().multiply(new BigDecimal("100")).intValue() + "%");
            item.put("estimatedCumulativeTarget", targetAmount);
            item.put("remainingToRemit", remainingToRemit);
            item.put("uncoveredShortfall", uncoveredShortfall);
            schedule.add(item);
        }
        return schedule;
    }

    /**
     * Progressive reserve rate factoring in presumptive 50% taxable margin (Sec 44ADA) and New Regime slabs.
     */
    BigDecimal computeDynamicReserveRate(BigDecimal cumulativeGrossIncome) {
        if (cumulativeGrossIncome.compareTo(new BigDecimal("2400000")) > 0) {
            return new BigDecimal("0.1500"); // Effective ~15% of gross when taxable exceeds Rs. 12L
        } else if (cumulativeGrossIncome.compareTo(new BigDecimal("1200000")) > 0) {
            return new BigDecimal("0.1000");
        } else if (cumulativeGrossIncome.compareTo(new BigDecimal("600000")) > 0) {
            return new BigDecimal("0.0500");
        }
        return baseReserveRate.min(new BigDecimal("0.0500")).setScale(4, RoundingMode.HALF_UP);
    }
}
