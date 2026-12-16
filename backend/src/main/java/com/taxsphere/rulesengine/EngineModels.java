package com.taxsphere.rulesengine;

import java.math.BigDecimal;
import java.util.List;

/**
 * Deterministic tax calculation models mirroring {@code TaxSphere/src/utils/indianTaxEngine.ts}
 * and {@code TaxSphere/src/types/finance.ts}.
 */
public final class EngineModels {

    private EngineModels() {
    }

    public record SalaryPayload(
            BigDecimal basicMonthly,
            BigDecimal hraMonthly,
            BigDecimal specialAllowanceMonthly,
            BigDecimal ltaMonthly,
            BigDecimal annualBonus,
            BigDecimal otherAnnualIncome,
            BigDecimal employeePfMonthly,
            BigDecimal employerPfMonthly,
            BigDecimal professionalTaxMonthly,
            BigDecimal monthlyTds,
            BigDecimal monthlyRentPaid,
            BigDecimal ltaClaimedAnnual,
            BigDecimal previousYearCtc,
            BigDecimal previousMonthNetSalary
    ) {
    }

    public record DeductionsPayload(
            BigDecimal section80C,
            BigDecimal section80DSelf,
            BigDecimal section80DParents,
            boolean parentsAreSeniorCitizens,
            BigDecimal section80CCD1B,
            BigDecimal homeLoanInterest24b,
            BigDecimal otherDeductions80TTA_80G,
            BigDecimal advanceTaxPaid,
            BigDecimal selfAssessmentTaxPaid
    ) {
    }

    public record IndividualEngineInput(
            SalaryPayload salary,
            DeductionsPayload deductions,
            boolean isMetroCity,
            String preferredRegime
    ) {
    }

    public record SalarySummaryOutput(
            BigDecimal grossMonthlySalary,
            BigDecimal annualFixedSalary,
            BigDecimal annualEmployerPf,
            BigDecimal annualCtc,
            BigDecimal grossAnnualIncome,
            BigDecimal monthlyDeductions,
            BigDecimal monthlyTakeHome
    ) {
    }

    public record TaxSlabDetailOutput(
            String rangeLabel,
            int ratePercent,
            BigDecimal taxableAmount,
            BigDecimal taxAmount
    ) {
    }

    public record RegimeCalculationOutput(
            String regime,
            String label,
            BigDecimal grossAnnualIncome,
            BigDecimal standardDeduction,
            BigDecimal exemptionsTotal,
            BigDecimal chapterVIADeductions,
            BigDecimal taxableIncome,
            List<TaxSlabDetailOutput> slabBreakdown,
            BigDecimal baseTaxBeforeRebate,
            BigDecimal rebate87A,
            BigDecimal marginalRelief,
            BigDecimal taxAfterRebate,
            BigDecimal surcharge,
            BigDecimal healthEducationCess,
            BigDecimal totalTaxLiability,
            BigDecimal effectiveTaxRate,
            int marginalSlabRate
    ) {
    }

    public record TaxComparisonOutput(
            String financialYear,
            String assessmentYear,
            BigDecimal hraExemption,
            BigDecimal ltaExemption,
            BigDecimal professionalTaxDeduction,
            RegimeCalculationOutput oldRegime,
            RegimeCalculationOutput newRegime,
            String recommendedRegime,
            BigDecimal savingsAmount,
            BigDecimal tdsDeductedAnnual,
            BigDecimal advanceAndSelfTaxPaid,
            BigDecimal totalTaxPaidSoFar,
            BigDecimal activeRegimeLiability,
            BigDecimal netTaxPayableOrRefund
    ) {
    }

    public record IndividualEngineOutput(
            SalarySummaryOutput salarySummary,
            TaxComparisonOutput comparison
    ) {
    }

    public record QuarterlyAdvancePaidPayload(
            BigDecimal q1Jun,
            BigDecimal q2Sep,
            BigDecimal q3Dec,
            BigDecimal q4Mar
    ) {
    }

    public record GigStreamPayload(
            String id,
            String clientOrPlatform,
            String streamType,
            BigDecimal monthlyAvgPayout,
            BigDecimal ytdReceived,
            BigDecimal tdsDeductedRate,
            String tdsSection,
            boolean gstApplicable
    ) {
    }

    public record GigExpensePayload(
            String id,
            String category,
            String description,
            BigDecimal annualAmount,
            BigDecimal deductiblePercent
    ) {
    }

    public record GigProfilePayload(
            String professionTitle,
            String presumptiveScheme,
            boolean gstRegistered,
            BigDecimal gstThreshold,
            QuarterlyAdvancePaidPayload quarterlyAdvancePaid,
            List<GigStreamPayload> streams,
            List<GigExpensePayload> expenses
    ) {
    }

    public record GigEngineInput(
            GigProfilePayload gig,
            DeductionsPayload deductions,
            String preferredRegime
    ) {
    }

    public record GigAdvanceInstallmentOutput(
            String quarter,
            String dueDate,
            int cumulativePct,
            BigDecimal cumulativeTarget,
            BigDecimal paidSoFar
    ) {
    }

    public record GigEngineOutput(
            BigDecimal annualGrossReceipts,
            BigDecimal monthlyAvgReceipts,
            BigDecimal totalDeductibleExpenses,
            BigDecimal netActualProfit,
            BigDecimal presumptive44ADATaxable,
            BigDecimal presumptive44ADTaxable,
            BigDecimal activeTaxableProfit,
            BigDecimal tds194Credit,
            BigDecimal advanceTaxPaidTotal,
            BigDecimal gstUtilizationPct,
            boolean gstThresholdCrossed,
            BigDecimal newRegimeTax,
            BigDecimal oldRegimeTax,
            String recommendedRegime,
            BigDecimal savingsAmount,
            BigDecimal activeTaxLiability,
            BigDecimal netPayableOrRefund,
            List<GigAdvanceInstallmentOutput> advanceSchedule
    ) {
    }

    public record CorporateDepartmentPayload(
            String id,
            String department,
            int headcount,
            BigDecimal monthlyGrossPayroll,
            BigDecimal monthlyTds192,
            BigDecimal monthlyEmployerPf
    ) {
    }

    public record CorporateGstQuarterPayload(
            String quarter,
            BigDecimal outputGst,
            BigDecimal inputTaxCredit,
            String filedStatus
    ) {
    }

    public record CorporateProfilePayload(
            String companyName,
            String cin,
            String gstin,
            String tan,
            String incorporationDate,
            String taxSection,
            BigDecimal annualGrossRevenue,
            BigDecimal annualOperatingExpenses,
            BigDecimal annualDepreciationITAct,
            BigDecimal annualInterestExpense,
            BigDecimal previousYearRevenue,
            BigDecimal advanceTaxPaidCorporate,
            BigDecimal tdsReceivable26AS,
            List<CorporateDepartmentPayload> departments,
            List<CorporateGstQuarterPayload> gstQuarters
    ) {
    }

    public record CorporateEngineInput(
            CorporateProfilePayload corporate
    ) {
    }

    public record CorporateRegimeOutput(
            String label,
            BigDecimal baseRate,
            BigDecimal baseTax,
            BigDecimal surcharge,
            BigDecimal cess,
            BigDecimal totalTax,
            BigDecimal effectiveRate
    ) {
    }

    public record CorporateGstSummaryOutput(
            BigDecimal totalOutputGst,
            BigDecimal totalInputCredit,
            BigDecimal netGstPayable
    ) {
    }

    public record CorporateEngineOutput(
            BigDecimal annualRevenue,
            BigDecimal monthlyAvgRevenue,
            BigDecimal totalOperatingExpenses,
            BigDecimal totalAnnualPayroll,
            BigDecimal monthlyTotalPayroll,
            BigDecimal monthlyTds192,
            int totalHeadcount,
            BigDecimal ebitda,
            BigDecimal ebitdaMarginPct,
            BigDecimal taxableCorporateProfit,
            CorporateRegimeOutput sec115BAA,
            CorporateRegimeOutput standardRegime,
            BigDecimal activeCorporateTax,
            String recommendedSection,
            BigDecimal regimeSavings,
            BigDecimal totalCreditsAndAdvance,
            BigDecimal netCorporateTaxPayable,
            CorporateGstSummaryOutput gstSummary
    ) {
    }
}
