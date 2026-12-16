package com.taxsphere.rulesengine;

import com.taxsphere.audit.AuditLogService;
import com.taxsphere.audit.AuditOutcome;
import com.taxsphere.consent.ConsentPurpose;
import com.taxsphere.consent.ConsentService;
import com.taxsphere.finance.FinanceSupport;
import com.taxsphere.organization.OrganizationAuthorizationService;
import com.taxsphere.organization.ResourceNotFoundException;
import com.taxsphere.profile.TaxRegime;
import com.taxsphere.profile.UserProfile;
import com.taxsphere.profile.UserProfileRepository;
import com.taxsphere.security.AuthenticatedUser;
import com.taxsphere.taxinput.corporate.*;
import com.taxsphere.taxinput.gig.*;
import com.taxsphere.taxinput.individual.*;
import com.taxsphere.user.UserAccount;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.math.BigDecimal;
import java.util.List;
import java.util.Map;
import java.util.UUID;

/**
 * Orchestrates authorization, consent enforcement, persisted tax-input loading,
 * deterministic rules-engine invocation, and non-sensitive audit recording.
 */
@Service
public class TaxCalculationService {

    private final TaxRulesEngine taxRulesEngine;
    private final FinanceSupport financeSupport;
    private final ConsentService consentService;
    private final OrganizationAuthorizationService organizationAuthorizationService;
    private final AuditLogService auditLogService;
    private final UserProfileRepository userProfileRepository;
    private final SalaryStructureRepository salaryRepository;
    private final TaxDeductionsRepository deductionsRepository;
    private final GigTaxProfileRepository gigProfileRepository;
    private final GigIncomeStreamRepository gigStreamRepository;
    private final GigExpenseRepository gigExpenseRepository;
    private final CorporateTaxSummaryRepository corporateSummaryRepository;
    private final CorporatePayrollDepartmentRepository corporateDeptRepository;
    private final CorporateGstQuarterRepository corporateGstRepository;

    public TaxCalculationService(
            TaxRulesEngine taxRulesEngine,
            FinanceSupport financeSupport,
            ConsentService consentService,
            OrganizationAuthorizationService organizationAuthorizationService,
            AuditLogService auditLogService,
            UserProfileRepository userProfileRepository,
            SalaryStructureRepository salaryRepository,
            TaxDeductionsRepository deductionsRepository,
            GigTaxProfileRepository gigProfileRepository,
            GigIncomeStreamRepository gigStreamRepository,
            GigExpenseRepository gigExpenseRepository,
            CorporateTaxSummaryRepository corporateSummaryRepository,
            CorporatePayrollDepartmentRepository corporateDeptRepository,
            CorporateGstQuarterRepository corporateGstRepository) {
        this.taxRulesEngine = taxRulesEngine;
        this.financeSupport = financeSupport;
        this.consentService = consentService;
        this.organizationAuthorizationService = organizationAuthorizationService;
        this.auditLogService = auditLogService;
        this.userProfileRepository = userProfileRepository;
        this.salaryRepository = salaryRepository;
        this.deductionsRepository = deductionsRepository;
        this.gigProfileRepository = gigProfileRepository;
        this.gigStreamRepository = gigStreamRepository;
        this.gigExpenseRepository = gigExpenseRepository;
        this.corporateSummaryRepository = corporateSummaryRepository;
        this.corporateDeptRepository = corporateDeptRepository;
        this.corporateGstRepository = corporateGstRepository;
    }

    @Transactional
    public CalculationEnvelope<EngineModels.IndividualEngineOutput> calculateIndividual(
            AuthenticatedUser principal,
            String rawFinancialYear) {
        UserAccount user = financeSupport.requireActiveUser(principal);
        String fy = requireSupportedYear(rawFinancialYear);
        consentService.requireUserConsent(user.getId(), ConsentPurpose.PERSONAL_TAX_ADVISORY);

        SalaryStructureEntity salary = salaryRepository.findByUserIdAndFinancialYear(user.getId(), fy)
                .orElseThrow(() -> new ResourceNotFoundException("Salary structure has not been saved for " + fy + "."));
        TaxDeductionsEntity deductions = deductionsRepository.findByUserIdAndFinancialYear(user.getId(), fy)
                .orElseThrow(() -> new ResourceNotFoundException("Tax deductions have not been saved for " + fy + "."));

        UserProfile profile = userProfileRepository.findByUserId(user.getId()).orElse(null);
        boolean isMetroCity = profile != null && profile.isMetroCity();
        String preferredRegime = profile != null && profile.getPreferredRegime() == TaxRegime.OLD ? "old" : "new";

        EngineModels.IndividualEngineInput input = new EngineModels.IndividualEngineInput(
                toSalaryPayload(salary),
                toDeductionsPayload(deductions),
                isMetroCity,
                preferredRegime
        );

        CalculationEnvelope<EngineModels.IndividualEngineOutput> result = taxRulesEngine.calculateIndividual(fy, input);
        auditLogService.record(
                user.getId(), null, "INDIVIDUAL_TAX_CALCULATED", "TAX_CALCULATION",
                user.getId().toString(), AuditOutcome.SUCCESS,
                Map.of(
                        "financialYear", result.metadata().financialYear(),
                        "assessmentYear", result.metadata().assessmentYear(),
                        "recommendedRegime", result.calculation().comparison().recommendedRegime()
                )
        );
        return result;
    }

    @Transactional
    public CalculationEnvelope<EngineModels.GigEngineOutput> calculateGig(
            AuthenticatedUser principal,
            String rawFinancialYear) {
        UserAccount user = financeSupport.requireActiveUser(principal);
        String fy = requireSupportedYear(rawFinancialYear);
        consentService.requireUserConsent(user.getId(), ConsentPurpose.GIG_TAX_PROCESSING);

        GigTaxProfileEntity gigProfile = gigProfileRepository.findByUserIdAndFinancialYear(user.getId(), fy)
                .orElseThrow(() -> new ResourceNotFoundException("Gig tax profile has not been saved for " + fy + "."));
        List<GigIncomeStreamEntity> streams = gigStreamRepository
                .findByUserIdAndFinancialYearOrderByCreatedAtDesc(user.getId(), fy);
        List<GigExpenseEntity> expenses = gigExpenseRepository
                .findByUserIdAndFinancialYearOrderByCreatedAtDesc(user.getId(), fy);

        EngineModels.DeductionsPayload deductionsPayload = deductionsRepository
                .findByUserIdAndFinancialYear(user.getId(), fy)
                .map(this::toDeductionsPayload)
                .orElseGet(TaxCalculationService::zeroDeductionsPayload);

        UserProfile profile = userProfileRepository.findByUserId(user.getId()).orElse(null);
        String preferredRegime = profile != null && profile.getPreferredRegime() == TaxRegime.OLD ? "old" : "new";

        EngineModels.GigProfilePayload gigPayload = new EngineModels.GigProfilePayload(
                gigProfile.getProfessionTitle(),
                gigProfile.getPresumptiveScheme().getLabel(),
                gigProfile.isGstRegistered(),
                gigProfile.getGstThreshold(),
                new EngineModels.QuarterlyAdvancePaidPayload(
                        gigProfile.getAdvancePaidQ1Jun(),
                        gigProfile.getAdvancePaidQ2Sep(),
                        gigProfile.getAdvancePaidQ3Dec(),
                        gigProfile.getAdvancePaidQ4Mar()
                ),
                streams.stream().map(s -> new EngineModels.GigStreamPayload(
                        s.getId().toString(),
                        s.getClientOrPlatform(),
                        s.getStreamType().getLabel(),
                        s.getMonthlyAvgPayout(),
                        s.getYtdReceived(),
                        s.getTdsDeductedRate(),
                        s.getTdsSection().getLabel(),
                        s.isGstApplicable()
                )).toList(),
                expenses.stream().map(e -> new EngineModels.GigExpensePayload(
                        e.getId().toString(),
                        e.getCategory(),
                        e.getDescription(),
                        e.getAnnualAmount(),
                        e.getDeductiblePercent()
                )).toList()
        );

        CalculationEnvelope<EngineModels.GigEngineOutput> result = taxRulesEngine.calculateGig(
                fy, new EngineModels.GigEngineInput(gigPayload, deductionsPayload, preferredRegime));
        auditLogService.record(
                user.getId(), null, "GIG_TAX_CALCULATED", "TAX_CALCULATION",
                gigProfile.getId().toString(), AuditOutcome.SUCCESS,
                Map.of(
                        "financialYear", result.metadata().financialYear(),
                        "assessmentYear", result.metadata().assessmentYear(),
                        "presumptiveScheme", gigProfile.getPresumptiveScheme().name()
                )
        );
        return result;
    }

    @Transactional
    public CalculationEnvelope<EngineModels.CorporateEngineOutput> calculateCorporate(
            AuthenticatedUser principal,
            UUID organizationId,
            String rawFinancialYear) {
        organizationAuthorizationService.requireActiveMember(principal, organizationId);
        String fy = requireSupportedYear(rawFinancialYear);
        consentService.requireOrganizationConsent(organizationId, ConsentPurpose.CORPORATE_RECONCILIATION);

        CorporateTaxSummaryEntity summary = corporateSummaryRepository
                .findByOrganizationIdAndFinancialYear(organizationId, fy)
                .orElseThrow(() -> new ResourceNotFoundException(
                        "Corporate tax summary has not been saved for " + fy + "."));
        List<CorporatePayrollDepartmentEntity> departments = corporateDeptRepository
                .findByOrganizationIdAndFinancialYearOrderByCreatedAtDesc(organizationId, fy);
        List<CorporateGstQuarterEntity> gstQuarters = corporateGstRepository
                .findByOrganizationIdAndFinancialYearOrderByQuarterAsc(organizationId, fy);

        EngineModels.CorporateProfilePayload payload = new EngineModels.CorporateProfilePayload(
                summary.getCompanyName(),
                summary.getCin() != null ? summary.getCin() : "",
                summary.getGstin() != null ? summary.getGstin() : "",
                summary.getTan() != null ? summary.getTan() : "",
                summary.getIncorporationDate() != null ? summary.getIncorporationDate().toString() : "",
                summary.getTaxSection().getLabel(),
                summary.getAnnualGrossRevenue(),
                summary.getAnnualOperatingExpenses(),
                summary.getAnnualDepreciationITAct(),
                summary.getAnnualInterestExpense(),
                summary.getPreviousYearRevenue(),
                summary.getAdvanceTaxPaidCorporate(),
                summary.getTdsReceivable26AS(),
                departments.stream().map(d -> new EngineModels.CorporateDepartmentPayload(
                        d.getId().toString(),
                        d.getDepartment(),
                        d.getHeadcount(),
                        d.getMonthlyGrossPayroll(),
                        d.getMonthlyTds192(),
                        d.getMonthlyEmployerPf()
                )).toList(),
                gstQuarters.stream().map(q -> new EngineModels.CorporateGstQuarterPayload(
                        q.getQuarter().getDisplayLabel(),
                        q.getOutputGst(),
                        q.getInputTaxCredit(),
                        q.getFiledStatus().getLabel()
                )).toList()
        );

        CalculationEnvelope<EngineModels.CorporateEngineOutput> result = taxRulesEngine.calculateCorporate(
                fy, new EngineModels.CorporateEngineInput(payload));
        auditLogService.record(
                principal.userId(), organizationId, "CORPORATE_TAX_CALCULATED", "TAX_CALCULATION",
                summary.getId().toString(), AuditOutcome.SUCCESS,
                Map.of(
                        "financialYear", result.metadata().financialYear(),
                        "assessmentYear", result.metadata().assessmentYear(),
                        "recommendedSection", result.calculation().recommendedSection()
                )
        );
        return result;
    }

    private String requireSupportedYear(String raw) {
        String trimmed = FinanceSupport.normalizeText(raw);
        if (trimmed == null || !NodeTaxRulesEngineAdapter.SUPPORTED_FINANCIAL_YEARS.containsKey(trimmed)) {
            throw new UnsupportedTaxYearException(
                    "Unsupported financialYear '" + raw
                            + "'. Supported values: FY 2023-24, FY 2024-25, FY 2025-26.");
        }
        return trimmed;
    }

    private EngineModels.SalaryPayload toSalaryPayload(SalaryStructureEntity s) {
        return new EngineModels.SalaryPayload(
                s.getBasicMonthly(), s.getHraMonthly(), s.getSpecialAllowanceMonthly(), s.getLtaMonthly(),
                s.getAnnualBonus(), s.getOtherAnnualIncome(), s.getEmployeePfMonthly(), s.getEmployerPfMonthly(),
                s.getProfessionalTaxMonthly(), s.getMonthlyTds(), s.getMonthlyRentPaid(), s.getLtaClaimedAnnual(),
                s.getPreviousYearCtc(), s.getPreviousMonthNetSalary()
        );
    }

    private EngineModels.DeductionsPayload toDeductionsPayload(TaxDeductionsEntity d) {
        return new EngineModels.DeductionsPayload(
                d.getSection80C(), d.getSection80DSelf(), d.getSection80DParents(),
                d.isParentsAreSeniorCitizens(), d.getSection80CCD1B(), d.getHomeLoanInterest24b(),
                d.getOtherDeductions80TTA80G(), d.getAdvanceTaxPaid(), d.getSelfAssessmentTaxPaid()
        );
    }

    private static EngineModels.DeductionsPayload zeroDeductionsPayload() {
        return new EngineModels.DeductionsPayload(
                BigDecimal.ZERO, BigDecimal.ZERO, BigDecimal.ZERO, false,
                BigDecimal.ZERO, BigDecimal.ZERO, BigDecimal.ZERO, BigDecimal.ZERO, BigDecimal.ZERO
        );
    }
}
