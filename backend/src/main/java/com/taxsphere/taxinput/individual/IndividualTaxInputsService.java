package com.taxsphere.taxinput.individual;

import com.taxsphere.audit.AuditLogService;
import com.taxsphere.audit.AuditOutcome;
import com.taxsphere.consent.ConsentPurpose;
import com.taxsphere.consent.ConsentService;
import com.taxsphere.finance.FinanceSupport;
import com.taxsphere.organization.ResourceNotFoundException;
import com.taxsphere.security.AuthenticatedUser;
import com.taxsphere.user.UserAccount;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.util.Map;

@Service
public class IndividualTaxInputsService {

    private final SalaryStructureRepository salaryRepository;
    private final TaxDeductionsRepository deductionsRepository;
    private final FinanceSupport support;
    private final ConsentService consentService;
    private final AuditLogService auditLogService;

    public IndividualTaxInputsService(
            SalaryStructureRepository salaryRepository,
            TaxDeductionsRepository deductionsRepository,
            FinanceSupport support,
            ConsentService consentService,
            AuditLogService auditLogService) {
        this.salaryRepository = salaryRepository;
        this.deductionsRepository = deductionsRepository;
        this.support = support;
        this.consentService = consentService;
        this.auditLogService = auditLogService;
    }

    @Transactional(readOnly = true)
    public SalaryStructureResponse getSalary(AuthenticatedUser principal, String financialYear) {
        UserAccount user = support.requireActiveUser(principal);
        String fy = FinanceSupport.requireValidFinancialYear(financialYear);
        consentService.requireUserConsent(user.getId(), ConsentPurpose.PERSONAL_TAX_ADVISORY);
        SalaryStructureEntity entity = salaryRepository.findByUserIdAndFinancialYear(user.getId(), fy)
                .orElseThrow(() -> new ResourceNotFoundException("Salary structure has not been saved for " + fy + "."));
        return SalaryStructureResponse.from(entity);
    }

    @Transactional
    public SalaryStructureResponse upsertSalary(AuthenticatedUser principal, SalaryStructureRequest request) {
        UserAccount user = support.requireActiveUserForUpdate(principal);
        String fy = FinanceSupport.requireValidFinancialYear(request.financialYear());
        consentService.requireUserConsent(user.getId(), ConsentPurpose.PERSONAL_TAX_ADVISORY);

        SalaryStructureEntity entity = salaryRepository.findByUserIdAndFinancialYear(user.getId(), fy)
                .orElseGet(() -> new SalaryStructureEntity(user.getId(), fy));
        entity.setBasicMonthly(request.basicMonthly());
        entity.setHraMonthly(request.hraMonthly());
        entity.setSpecialAllowanceMonthly(request.specialAllowanceMonthly());
        entity.setLtaMonthly(request.ltaMonthly());
        entity.setAnnualBonus(request.annualBonus());
        entity.setOtherAnnualIncome(request.otherAnnualIncome());
        entity.setEmployeePfMonthly(request.employeePfMonthly());
        entity.setEmployerPfMonthly(request.employerPfMonthly());
        entity.setProfessionalTaxMonthly(request.professionalTaxMonthly());
        entity.setMonthlyTds(request.monthlyTds());
        entity.setMonthlyRentPaid(request.monthlyRentPaid());
        entity.setLtaClaimedAnnual(request.ltaClaimedAnnual());
        entity.setPreviousYearCtc(request.previousYearCtc());
        entity.setPreviousMonthNetSalary(request.previousMonthNetSalary());

        SalaryStructureEntity saved = salaryRepository.saveAndFlush(entity);
        auditLogService.record(
                user.getId(), null, "SALARY_STRUCTURE_SAVED", "SALARY_STRUCTURE", saved.getId().toString(),
                AuditOutcome.SUCCESS, Map.of("financialYear", fy)
        );
        return SalaryStructureResponse.from(saved);
    }

    @Transactional(readOnly = true)
    public TaxDeductionsResponse getDeductions(AuthenticatedUser principal, String financialYear) {
        UserAccount user = support.requireActiveUser(principal);
        String fy = FinanceSupport.requireValidFinancialYear(financialYear);
        consentService.requireUserConsent(user.getId(), ConsentPurpose.PERSONAL_TAX_ADVISORY);
        TaxDeductionsEntity entity = deductionsRepository.findByUserIdAndFinancialYear(user.getId(), fy)
                .orElseThrow(() -> new ResourceNotFoundException("Tax deductions have not been saved for " + fy + "."));
        return TaxDeductionsResponse.from(entity);
    }

    @Transactional
    public TaxDeductionsResponse upsertDeductions(AuthenticatedUser principal, TaxDeductionsRequest request) {
        UserAccount user = support.requireActiveUserForUpdate(principal);
        String fy = FinanceSupport.requireValidFinancialYear(request.financialYear());
        consentService.requireUserConsent(user.getId(), ConsentPurpose.PERSONAL_TAX_ADVISORY);

        TaxDeductionsEntity entity = deductionsRepository.findByUserIdAndFinancialYear(user.getId(), fy)
                .orElseGet(() -> new TaxDeductionsEntity(user.getId(), fy));
        entity.setSection80C(request.section80C());
        entity.setSection80DSelf(request.section80DSelf());
        entity.setSection80DParents(request.section80DParents());
        entity.setParentsAreSeniorCitizens(Boolean.TRUE.equals(request.parentsAreSeniorCitizens()));
        entity.setSection80CCD1B(request.section80CCD1B());
        entity.setHomeLoanInterest24b(request.homeLoanInterest24b());
        entity.setOtherDeductions80TTA80G(request.otherDeductions80TTA80G());
        entity.setAdvanceTaxPaid(request.advanceTaxPaid());
        entity.setSelfAssessmentTaxPaid(request.selfAssessmentTaxPaid());

        TaxDeductionsEntity saved = deductionsRepository.saveAndFlush(entity);
        auditLogService.record(
                user.getId(), null, "TAX_DEDUCTIONS_SAVED", "TAX_DEDUCTIONS", saved.getId().toString(),
                AuditOutcome.SUCCESS, Map.of("financialYear", fy)
        );
        return TaxDeductionsResponse.from(saved);
    }
}
