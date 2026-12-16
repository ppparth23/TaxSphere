package com.taxsphere.taxinput.corporate;

import com.taxsphere.audit.AuditLogService;
import com.taxsphere.audit.AuditOutcome;
import com.taxsphere.consent.ConsentPurpose;
import com.taxsphere.consent.ConsentService;
import com.taxsphere.finance.FinanceSupport;
import com.taxsphere.finance.PagedResponse;
import com.taxsphere.organization.*;
import com.taxsphere.security.AuthenticatedUser;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Sort;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.util.List;
import java.util.Map;
import java.util.UUID;

@Service
public class CorporateTaxInputsService {

    private final CorporateTaxSummaryRepository summaryRepository;
    private final CorporatePayrollDepartmentRepository departmentRepository;
    private final CorporateGstQuarterRepository gstQuarterRepository;
    private final OrganizationRepository organizationRepository;
    private final OrganizationAuthorizationService authorizationService;
    private final FinanceSupport support;
    private final ConsentService consentService;
    private final AuditLogService auditLogService;

    public CorporateTaxInputsService(
            CorporateTaxSummaryRepository summaryRepository,
            CorporatePayrollDepartmentRepository departmentRepository,
            CorporateGstQuarterRepository gstQuarterRepository,
            OrganizationRepository organizationRepository,
            OrganizationAuthorizationService authorizationService,
            FinanceSupport support,
            ConsentService consentService,
            AuditLogService auditLogService) {
        this.summaryRepository = summaryRepository;
        this.departmentRepository = departmentRepository;
        this.gstQuarterRepository = gstQuarterRepository;
        this.organizationRepository = organizationRepository;
        this.authorizationService = authorizationService;
        this.support = support;
        this.consentService = consentService;
        this.auditLogService = auditLogService;
    }

    @Transactional(readOnly = true)
    public CorporateTaxSummaryResponse getSummary(
            AuthenticatedUser principal,
            UUID organizationId,
            String financialYear) {
        authorizationService.requireActiveMember(principal, organizationId);
        String fy = FinanceSupport.requireValidFinancialYear(financialYear);
        consentService.requireOrganizationConsent(organizationId, ConsentPurpose.CORPORATE_RECONCILIATION);

        CorporateTaxSummaryEntity entity = summaryRepository
                .findByOrganizationIdAndFinancialYear(organizationId, fy)
                .orElseThrow(() -> new ResourceNotFoundException(
                        "Corporate tax summary has not been saved for " + fy + "."));
        return CorporateTaxSummaryResponse.from(entity);
    }

    @Transactional
    public CorporateTaxSummaryResponse upsertSummary(
            AuthenticatedUser principal,
            UUID organizationId,
            CorporateTaxSummaryRequest request) {
        authorizationService.requireRole(principal, organizationId, OrganizationRole.ADMIN);
        String fy = FinanceSupport.requireValidFinancialYear(request.financialYear());
        consentService.requireOrganizationConsent(organizationId, ConsentPurpose.CORPORATE_RECONCILIATION);
        organizationRepository.findByIdForUpdate(organizationId)
                .orElseThrow(() -> new ResourceNotFoundException("Organization not found."));

        CorporateTaxSummaryEntity entity = summaryRepository
                .findByOrganizationIdAndFinancialYear(organizationId, fy)
                .orElseGet(() -> new CorporateTaxSummaryEntity(organizationId, fy));

        entity.setCompanyName(request.companyName());
        entity.setCin(request.cin());
        entity.setGstin(request.gstin());
        entity.setTan(request.tan());
        entity.setIncorporationDate(request.incorporationDate());
        entity.setTaxSection(request.taxSection());
        entity.setAnnualGrossRevenue(request.annualGrossRevenue());
        entity.setAnnualOperatingExpenses(request.annualOperatingExpenses());
        entity.setAnnualDepreciationITAct(request.annualDepreciationITAct());
        entity.setAnnualInterestExpense(request.annualInterestExpense());
        entity.setPreviousYearRevenue(request.previousYearRevenue());
        entity.setAdvanceTaxPaidCorporate(request.advanceTaxPaidCorporate());
        entity.setTdsReceivable26AS(request.tdsReceivable26AS());
        entity.setUpdatedBy(principal.userId());

        CorporateTaxSummaryEntity saved = summaryRepository.saveAndFlush(entity);
        auditLogService.record(
                principal.userId(), organizationId, "CORPORATE_TAX_SUMMARY_SAVED",
                "CORPORATE_TAX_SUMMARY", saved.getId().toString(), AuditOutcome.SUCCESS,
                Map.of("financialYear", fy, "taxSection", saved.getTaxSection().name())
        );
        return CorporateTaxSummaryResponse.from(saved);
    }

    @Transactional(readOnly = true)
    public PagedResponse<CorporatePayrollDepartmentResponse> listDepartments(
            AuthenticatedUser principal,
            UUID organizationId,
            String financialYear,
            int page,
            int size) {
        authorizationService.requireActiveMember(principal, organizationId);
        String fy = FinanceSupport.requireValidFinancialYear(financialYear);
        consentService.requireOrganizationConsent(organizationId, ConsentPurpose.CORPORATE_RECONCILIATION);

        Page<CorporatePayrollDepartmentEntity> result = departmentRepository
                .findByOrganizationIdAndFinancialYear(
                        organizationId, fy, support.pageRequest(page, size, Sort.by(Sort.Direction.DESC, "createdAt")));
        return PagedResponse.from(result, CorporatePayrollDepartmentResponse::from);
    }

    @Transactional
    public CorporatePayrollDepartmentResponse createDepartment(
            AuthenticatedUser principal,
            UUID organizationId,
            CorporatePayrollDepartmentRequest request) {
        authorizationService.requireRole(principal, organizationId, OrganizationRole.ADMIN);
        String fy = FinanceSupport.requireValidFinancialYear(request.financialYear());
        consentService.requireOrganizationConsent(organizationId, ConsentPurpose.CORPORATE_RECONCILIATION);

        CorporatePayrollDepartmentEntity entity = new CorporatePayrollDepartmentEntity(organizationId, fy);
        applyDepartmentFields(entity, fy, request, principal.userId());
        CorporatePayrollDepartmentEntity saved = departmentRepository.saveAndFlush(entity);
        auditLogService.record(
                principal.userId(), organizationId, "CORPORATE_DEPARTMENT_CREATED",
                "CORPORATE_PAYROLL_DEPARTMENT", saved.getId().toString(), AuditOutcome.SUCCESS,
                Map.of("financialYear", fy)
        );
        return CorporatePayrollDepartmentResponse.from(saved);
    }

    @Transactional
    public CorporatePayrollDepartmentResponse updateDepartment(
            AuthenticatedUser principal,
            UUID organizationId,
            UUID departmentId,
            CorporatePayrollDepartmentRequest request) {
        authorizationService.requireRole(principal, organizationId, OrganizationRole.ADMIN);
        String fy = FinanceSupport.requireValidFinancialYear(request.financialYear());
        consentService.requireOrganizationConsent(organizationId, ConsentPurpose.CORPORATE_RECONCILIATION);

        CorporatePayrollDepartmentEntity existing = departmentRepository
                .findByIdAndOrganizationId(departmentId, organizationId)
                .orElseThrow(() -> new ResourceNotFoundException("Corporate payroll department not found."));
        applyDepartmentFields(existing, fy, request, principal.userId());
        CorporatePayrollDepartmentEntity saved = departmentRepository.saveAndFlush(existing);
        auditLogService.record(
                principal.userId(), organizationId, "CORPORATE_DEPARTMENT_UPDATED",
                "CORPORATE_PAYROLL_DEPARTMENT", saved.getId().toString(), AuditOutcome.SUCCESS,
                Map.of("financialYear", fy)
        );
        return CorporatePayrollDepartmentResponse.from(saved);
    }

    @Transactional
    public void deleteDepartment(
            AuthenticatedUser principal,
            UUID organizationId,
            UUID departmentId) {
        authorizationService.requireRole(principal, organizationId, OrganizationRole.ADMIN);
        consentService.requireOrganizationConsent(organizationId, ConsentPurpose.CORPORATE_RECONCILIATION);

        CorporatePayrollDepartmentEntity existing = departmentRepository
                .findByIdAndOrganizationId(departmentId, organizationId)
                .orElseThrow(() -> new ResourceNotFoundException("Corporate payroll department not found."));
        departmentRepository.delete(existing);
        auditLogService.record(
                principal.userId(), organizationId, "CORPORATE_DEPARTMENT_DELETED",
                "CORPORATE_PAYROLL_DEPARTMENT", existing.getId().toString(), AuditOutcome.SUCCESS,
                Map.of("financialYear", existing.getFinancialYear())
        );
    }

    @Transactional(readOnly = true)
    public List<CorporateGstQuarterResponse> listGstQuarters(
            AuthenticatedUser principal,
            UUID organizationId,
            String financialYear) {
        authorizationService.requireActiveMember(principal, organizationId);
        String fy = FinanceSupport.requireValidFinancialYear(financialYear);
        consentService.requireOrganizationConsent(organizationId, ConsentPurpose.CORPORATE_RECONCILIATION);

        return gstQuarterRepository
                .findByOrganizationIdAndFinancialYearOrderByQuarterAsc(organizationId, fy)
                .stream()
                .map(CorporateGstQuarterResponse::from)
                .toList();
    }

    @Transactional
    public CorporateGstQuarterResponse upsertGstQuarter(
            AuthenticatedUser principal,
            UUID organizationId,
            CorporateGstQuarterRequest request) {
        authorizationService.requireRole(principal, organizationId, OrganizationRole.ADMIN);
        String fy = FinanceSupport.requireValidFinancialYear(request.financialYear());
        consentService.requireOrganizationConsent(organizationId, ConsentPurpose.CORPORATE_RECONCILIATION);
        organizationRepository.findByIdForUpdate(organizationId)
                .orElseThrow(() -> new ResourceNotFoundException("Organization not found."));

        CorporateGstQuarterEntity entity = gstQuarterRepository
                .findByOrganizationIdAndFinancialYearAndQuarter(organizationId, fy, request.quarter())
                .orElseGet(() -> new CorporateGstQuarterEntity(organizationId, fy, request.quarter()));

        entity.setOutputGst(request.outputGst());
        entity.setInputTaxCredit(request.inputTaxCredit());
        entity.setFiledStatus(request.filedStatus());
        entity.setUpdatedBy(principal.userId());

        CorporateGstQuarterEntity saved = gstQuarterRepository.saveAndFlush(entity);
        auditLogService.record(
                principal.userId(), organizationId, "CORPORATE_GST_QUARTER_SAVED",
                "CORPORATE_GST_QUARTER", saved.getId().toString(), AuditOutcome.SUCCESS,
                Map.of("financialYear", fy, "quarter", saved.getQuarter().name(), "filedStatus", saved.getFiledStatus().name())
        );
        return CorporateGstQuarterResponse.from(saved);
    }

    private void applyDepartmentFields(
            CorporatePayrollDepartmentEntity target,
            String fy,
            CorporatePayrollDepartmentRequest req,
            UUID actorUserId) {
        target.setFinancialYear(fy);
        target.setDepartment(req.department());
        target.setHeadcount(req.headcount());
        target.setMonthlyGrossPayroll(req.monthlyGrossPayroll());
        target.setMonthlyTds192(req.monthlyTds192());
        target.setMonthlyEmployerPf(req.monthlyEmployerPf());
        target.setCreatedBy(actorUserId);
    }
}
