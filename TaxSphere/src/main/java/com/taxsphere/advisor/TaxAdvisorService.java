package com.taxsphere.advisor;

import com.taxsphere.platform.TaxRuleConfig;
import com.taxsphere.platform.TaxRuleRepository;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.math.BigDecimal;
import java.math.RoundingMode;
import java.time.Instant;
import java.util.ArrayList;
import java.util.List;
import java.util.Map;
import java.util.Optional;

/**
 * Module B (B1-B5): Persists taxpayer profile, evaluates eligible deductions across age & risk,
 * compares Old vs. New regimes with senior slabs, marginal relief & surcharge, and answers tax Q&A.
 */
@Service
public class TaxAdvisorService {

    private final TaxRuleRepository taxRuleRepository;
    private final TaxProfileRepository profileRepository;

    public TaxAdvisorService(TaxRuleRepository taxRuleRepository, TaxProfileRepository profileRepository) {
        this.taxRuleRepository = taxRuleRepository;
        this.profileRepository = profileRepository;
    }

    @Transactional
    public RegimeComparisonResponse compareAndSaveProfile(String userId, TaxProfileRequest req) {
        TaxRuleConfig rules = taxRuleRepository.findFirstByActiveTrueOrderByAssessmentYearDesc()
                .orElseGet(TaxRuleConfig::defaultRules);

        BigDecimal salary = safe(req.annualSalaryIncome());
        BigDecimal otherSecondary = safe(req.secondaryIncome());
        BigDecimal grossRental = safe(req.rentalIncome());
        BigDecimal netRental = grossRental.multiply(new BigDecimal("0.70")).setScale(2, RoundingMode.HALF_UP); // Sec 24(a) 30% std deduction
        BigDecimal capGains = safe(req.capitalGainsIncome());

        BigDecimal normalGrossIncome = salary.add(otherSecondary).add(netRental);
        BigDecimal grossTotalIncome = salary.add(otherSecondary).add(grossRental).add(capGains);

        // ---- OLD REGIME CALCULATION ----
        BigDecimal oldStdDeduction = salary.compareTo(BigDecimal.ZERO) > 0
                ? rules.getOldRegimeStandardDeduction()
                : BigDecimal.ZERO;
        BigDecimal sec80DLimit = req.age() >= 60 ? rules.getSection80DSeniorLimit() : rules.getSection80DLimit();

        BigDecimal capped80C = min(safe(req.section80CInvestments()), rules.getSection80CLimit());
        BigDecimal capped80D = min(safe(req.section80DHealthInsurance()), sec80DLimit);
        BigDecimal cappedNps = min(safe(req.nps80CCD1B()), rules.getSection80CCD1BLimit());
        BigDecimal cappedHomeLoan = min(safe(req.homeLoanInterest24b()), rules.getSection24bHomeLoanLimit());
        BigDecimal hra = safe(req.hraExemption());

        BigDecimal totalOldDeductions = oldStdDeduction.add(capped80C).add(capped80D)
                .add(cappedNps).add(cappedHomeLoan).add(hra);
        BigDecimal oldTaxableNormal = normalGrossIncome.subtract(totalOldDeductions).max(BigDecimal.ZERO);
        BigDecimal oldTaxableTotal = oldTaxableNormal.add(capGains);

        BigDecimal oldBaseTax = computeOldRegimeSlabTax(oldTaxableNormal, req.age());
        if (oldTaxableTotal.compareTo(rules.getOldRegimeRebateLimit()) <= 0 && capGains.compareTo(BigDecimal.ZERO) == 0) {
            oldBaseTax = BigDecimal.ZERO; // Sec 87A rebate
        }
        // Approximate flat 12.5% special-rate tax on LTCG/capital gains (excluded from 87A rebate)
        BigDecimal capGainsTax = capGains.multiply(new BigDecimal("0.125")).setScale(2, RoundingMode.HALF_UP);
        BigDecimal oldBeforeCess = applySurcharge(oldBaseTax.add(capGainsTax), oldTaxableTotal, false);
        BigDecimal oldTotalTax = applyCess(oldBeforeCess, rules.getCessRate());

        // ---- NEW REGIME CALCULATION (AY 2026-27) ----
        BigDecimal newStdDeduction = salary.compareTo(BigDecimal.ZERO) > 0
                ? rules.getNewRegimeStandardDeduction()
                : BigDecimal.ZERO;
        BigDecimal newTaxableNormal = normalGrossIncome.subtract(newStdDeduction).max(BigDecimal.ZERO);
        BigDecimal newTaxableTotal = newTaxableNormal.add(capGains);

        BigDecimal newBaseTax = computeNewRegimeSlabTax(newTaxableNormal);
        boolean marginalReliefApplied = false;
        BigDecimal newRebateLimit = rules.getNewRegimeRebateLimit();

        if (newTaxableNormal.compareTo(newRebateLimit) <= 0) {
            newBaseTax = BigDecimal.ZERO; // Sec 87A rebate on normal slab income up to Rs. 12L
        } else {
            // Section 87A Marginal Relief just above Rs. 12,00,000
            BigDecimal excessOverRebate = newTaxableNormal.subtract(newRebateLimit);
            if (newBaseTax.compareTo(excessOverRebate) > 0) {
                newBaseTax = excessOverRebate;
                marginalReliefApplied = true;
            }
        }
        BigDecimal newBeforeCess = applySurcharge(newBaseTax.add(capGainsTax), newTaxableTotal, true);
        BigDecimal newTotalTax = applyCess(newBeforeCess, rules.getCessRate());

        String recommended = newTotalTax.compareTo(oldTotalTax) <= 0 ? "NEW_REGIME" : "OLD_REGIME";
        BigDecimal savings = oldTotalTax.subtract(newTotalTax).abs();

        // Persist user profile (B1)
        if (userId != null && !userId.isBlank()) {
            persistProfile(userId, req, recommended);
        }

        List<String> suggestions = buildSuggestions(req, capped80C, capped80D, cappedNps, sec80DLimit, rules, recommended);

        return new RegimeComparisonResponse(
                rules.getAssessmentYear(),
                resolveAgeBracket(req.age()),
                grossTotalIncome.setScale(2, RoundingMode.HALF_UP),
                totalOldDeductions.setScale(2, RoundingMode.HALF_UP),
                oldTaxableTotal.setScale(2, RoundingMode.HALF_UP),
                oldTotalTax,
                newTaxableTotal.setScale(2, RoundingMode.HALF_UP),
                newTotalTax,
                marginalReliefApplied,
                recommended,
                savings,
                suggestions
        );
    }


    @Transactional(readOnly = true)
    public RegimeComparisonResponse previewRegimeComparison(TaxProfileRequest req) {
        return compareAndSaveProfile(null, req);
    }

    @Transactional(readOnly = true)
    public Optional<TaxProfile> getSavedProfile(String userId) {
        return profileRepository.findById(userId);
    }

    @Transactional(readOnly = true)
    public Map<String, String> answerTaxQuestion(String userId, String question) {
        String q = question != null ? question.toLowerCase() : "";
        Optional<TaxProfile> profileOpt = userId != null ? profileRepository.findById(userId) : Optional.empty();
        String answer;

        if (q.contains("80c")) {
            answer = "Section 80C permits up to Rs. 1,50,000 in deductions under the Old Tax Regime across ELSS, PPF, EPF, Sukanya Samriddhi, and 5-year tax-saver FDs.";
        } else if (q.contains("80d") || q.contains("health")) {
            answer = "Section 80D allows Rs. 25,000 for health insurance premiums (Rs. 50,000 for senior citizens aged 60+) under the Old Tax Regime.";
        } else if (q.contains("nps") || q.contains("80ccd")) {
            answer = "Section 80CCD(1B) grants an extra Rs. 50,000 NPS deduction under the Old Regime, while Employer NPS under Section 80CCD(2) (up to 14% of basic salary) is deductible even under the New Regime.";
        } else if (q.contains("hra") || q.contains("rent")) {
            answer = "HRA exemption (Old Regime) is the minimum of: actual HRA received, 50% of basic salary (metro) / 40% (non-metro), or rent paid minus 10% of basic salary. Rental income receives a flat 30% standard deduction under Section 24(a).";
        } else if (q.contains("marginal relief") || q.contains("87a") || q.contains("rebate")) {
            answer = "Under the AY 2026-27 New Tax Regime, Section 87A zeroes out slab tax up to Rs. 12,00,000 taxable income (excluding special-rate capital gains). Slightly above Rs. 12L, marginal relief caps slab tax at the income exceeding Rs. 12L.";
        } else if (q.contains("new regime") || q.contains("old regime") || q.contains("regime")) {
            answer = "The New Regime offers Rs. 75,000 standard deduction and lower slabs (0-4L-8L-12L-16L-20L-24L+), making it optimal unless your Old Regime deductions (HRA + 80C + 80D + Home Loan + NPS) exceed roughly Rs. 4L–8L depending on salary.";
        } else if (q.contains("advance tax") || q.contains("freelance") || q.contains("secondary") || q.contains("44ada")) {
            answer = "If net annual tax liability after TDS exceeds Rs. 10,000, pay advance tax quarterly: June 15 (15%), Sept 15 (45%), Dec 15 (75%), March 15 (100%). Eligible freelancers can also evaluate Section 44ADA (50% presumptive profits).";
        } else if (q.contains("capital gain") || q.contains("stcg") || q.contains("ltcg") || q.contains("stock")) {
            answer = "Listed equity capital gains are taxed at special rates (20% STCG u/s 111A, 12.5% LTCG above Rs. 1.25L u/s 112A) and do not qualify for the Section 87A rebate.";
        } else if (q.contains("gst") || q.contains("itc")) {
            answer = "Businesses can claim Input Tax Credit (ITC) only when invoices carry a valid 15-character vendor GSTIN and appear in GSTR-2B without tax mismatches.";
        } else {
            answer = "TaxSphere Rule Engine covers 80C, 80D, NPS 80CCD, HRA, Old vs. New Regime, Section 87A marginal relief, capital gains, GST/ITC, and quarterly advance tax. Ask about any of these or run /api/v1/advisor/compare-regimes.";
        }

        if (profileOpt.isPresent()) {
            TaxProfile p = profileOpt.get();
            answer += " [Personalized context: your saved profile currently favors " + p.getLastRecommendedRegime()
                    + " with risk comfort " + p.getRiskComfort() + ".]";
        }
        return Map.of("question", question != null ? question : "", "answer", answer);
    }

    private void persistProfile(String userId, TaxProfileRequest req, String recommended) {
        TaxProfile profile = profileRepository.findById(userId).orElseGet(TaxProfile::new);
        profile.setUserId(userId);
        profile.setAnnualSalaryIncome(safe(req.annualSalaryIncome()));
        profile.setSecondaryIncome(safe(req.secondaryIncome()));
        profile.setRentalIncome(safe(req.rentalIncome()));
        profile.setCapitalGainsIncome(safe(req.capitalGainsIncome()));
        profile.setAge(req.age());
        profile.setRiskComfort(req.riskComfort() != null ? req.riskComfort() : "MODERATE");
        profile.setFinancialGoal(req.financialGoal() != null ? req.financialGoal() : "Tax Optimization");
        profile.setSection80CInvestments(safe(req.section80CInvestments()));
        profile.setSection80DHealthInsurance(safe(req.section80DHealthInsurance()));
        profile.setNps80CCD1B(safe(req.nps80CCD1B()));
        profile.setHomeLoanInterest24b(safe(req.homeLoanInterest24b()));
        profile.setHraExemption(safe(req.hraExemption()));
        profile.setLastRecommendedRegime(recommended);
        profile.setUpdatedAt(Instant.now());
        profileRepository.save(profile);
    }

    private BigDecimal computeOldRegimeSlabTax(BigDecimal income, int age) {
        BigDecimal basicExemption;
        if (age >= 80) {
            basicExemption = new BigDecimal("500000"); // Super Senior Citizen
        } else if (age >= 60) {
            basicExemption = new BigDecimal("300000"); // Senior Citizen
        } else {
            basicExemption = new BigDecimal("250000"); // General
        }

        BigDecimal tax = BigDecimal.ZERO;
        if (age < 80 && income.compareTo(basicExemption) > 0) {
            BigDecimal slab1 = income.min(new BigDecimal("500000")).subtract(basicExemption);
            tax = tax.add(slab1.multiply(new BigDecimal("0.05")));
        }
        if (income.compareTo(new BigDecimal("500000")) > 0) {
            BigDecimal slab2 = income.min(new BigDecimal("1000000")).subtract(new BigDecimal("500000"));
            tax = tax.add(slab2.multiply(new BigDecimal("0.20")));
        }
        if (income.compareTo(new BigDecimal("1000000")) > 0) {
            BigDecimal slab3 = income.subtract(new BigDecimal("1000000"));
            tax = tax.add(slab3.multiply(new BigDecimal("0.30")));
        }
        return tax.setScale(2, RoundingMode.HALF_UP);
    }

    private BigDecimal computeNewRegimeSlabTax(BigDecimal income) {
        BigDecimal tax = BigDecimal.ZERO;
        BigDecimal[] thresholds = {
                new BigDecimal("400000"),
                new BigDecimal("800000"),
                new BigDecimal("1200000"),
                new BigDecimal("1600000"),
                new BigDecimal("2000000"),
                new BigDecimal("2400000")
        };
        BigDecimal[] rates = {
                new BigDecimal("0.05"),
                new BigDecimal("0.10"),
                new BigDecimal("0.15"),
                new BigDecimal("0.20"),
                new BigDecimal("0.25"),
                new BigDecimal("0.30")
        };

        for (int i = 0; i < thresholds.length; i++) {
            if (income.compareTo(thresholds[i]) > 0) {
                BigDecimal upper = (i + 1 < thresholds.length) ? income.min(thresholds[i + 1]) : income;
                BigDecimal taxableBand = upper.subtract(thresholds[i]);
                tax = tax.add(taxableBand.multiply(rates[i]));
            }
        }
        return tax.setScale(2, RoundingMode.HALF_UP);
    }

    private BigDecimal applySurcharge(BigDecimal baseTax, BigDecimal totalTaxableIncome, boolean isNewRegime) {
        BigDecimal rate = BigDecimal.ZERO;
        if (totalTaxableIncome.compareTo(new BigDecimal("50000000")) > 0) {
            rate = isNewRegime ? new BigDecimal("0.25") : new BigDecimal("0.37");
        } else if (totalTaxableIncome.compareTo(new BigDecimal("20000000")) > 0) {
            rate = new BigDecimal("0.25");
        } else if (totalTaxableIncome.compareTo(new BigDecimal("10000000")) > 0) {
            rate = new BigDecimal("0.15");
        } else if (totalTaxableIncome.compareTo(new BigDecimal("5000000")) > 0) {
            rate = new BigDecimal("0.10");
        }
        return baseTax.add(baseTax.multiply(rate)).setScale(2, RoundingMode.HALF_UP);
    }

    private List<String> buildSuggestions(
            TaxProfileRequest req,
            BigDecimal used80C,
            BigDecimal used80D,
            BigDecimal usedNps,
            BigDecimal sec80DLimit,
            TaxRuleConfig rules,
            String recommendedRegime) {
        List<String> list = new ArrayList<>();
        boolean newWins = "NEW_REGIME".equals(recommendedRegime);
        String oldRegimePrefix = newWins ? "[Old Regime only] " : "";

        if (newWins) {
            list.add("New Regime is currently optimal: consider Employer NPS under Section 80CCD(2) (up to 14% of basic salary), which remains tax-free under the New Regime.");
        }

        BigDecimal rem80C = rules.getSection80CLimit().subtract(used80C);
        if (rem80C.compareTo(BigDecimal.ZERO) > 0) {
            String instrument;
            if (req.age() >= 60) {
                instrument = "Senior Citizen Savings Scheme (SCSS) / 5-Year FD";
            } else if ("HIGH".equalsIgnoreCase(req.riskComfort())) {
                instrument = "ELSS Mutual Funds";
            } else {
                instrument = "PPF / EPF / 5-Year Tax-Saver FD";
            }
            list.add(oldRegimePrefix + "Remaining Section 80C headroom: Rs. " + rem80C + " (Suggested for "
                    + (req.financialGoal() != null ? req.financialGoal() : "your goal") + ": " + instrument + ").");
        }

        BigDecimal rem80D = sec80DLimit.subtract(used80D);
        if (rem80D.compareTo(BigDecimal.ZERO) > 0) {
            list.add(oldRegimePrefix + "Remaining Section 80D health insurance headroom: Rs. " + rem80D
                    + " (Limit Rs. " + sec80DLimit + " for " + resolveAgeBracket(req.age()) + ").");
        }

        BigDecimal remNps = rules.getSection80CCD1BLimit().subtract(usedNps);
        if (remNps.compareTo(BigDecimal.ZERO) > 0) {
            list.add(oldRegimePrefix + "Additional Section 80CCD(1B) NPS deduction available: Rs. " + remNps + ".");
        }

        if (safe(req.secondaryIncome()).compareTo(BigDecimal.ZERO) > 0
                || safe(req.rentalIncome()).compareTo(BigDecimal.ZERO) > 0
                || safe(req.capitalGainsIncome()).compareTo(BigDecimal.ZERO) > 0) {
            list.add("Multi-source income detected: reconcile AIS/Form 26AS for TDS credits and check quarterly advance-tax applicability.");
        }
        return list;
    }

    private String resolveAgeBracket(int age) {
        if (age >= 80) return "SUPER_SENIOR_80_PLUS";
        if (age >= 60) return "SENIOR_60_TO_79";
        return "GENERAL_UNDER_60";
    }

    private BigDecimal applyCess(BigDecimal baseTax, BigDecimal cessRate) {
        return baseTax.add(baseTax.multiply(cessRate)).setScale(2, RoundingMode.HALF_UP);
    }

    private BigDecimal safe(BigDecimal val) {
        return val != null ? val : BigDecimal.ZERO;
    }

    private BigDecimal min(BigDecimal a, BigDecimal b) {
        return a.compareTo(b) <= 0 ? a : b;
    }
}
