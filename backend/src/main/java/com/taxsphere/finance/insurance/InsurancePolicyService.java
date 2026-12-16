package com.taxsphere.finance.insurance;

import com.taxsphere.audit.AuditLogService;
import com.taxsphere.audit.AuditOutcome;
import com.taxsphere.finance.FinanceSupport;
import com.taxsphere.finance.PagedResponse;
import com.taxsphere.organization.ResourceNotFoundException;
import com.taxsphere.security.AuthenticatedUser;
import com.taxsphere.user.UserAccount;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.data.domain.Sort;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.util.Map;
import java.util.UUID;

@Service
public class InsurancePolicyService {

    private final InsurancePolicyRepository repository;
    private final FinanceSupport support;
    private final AuditLogService auditLogService;

    public InsurancePolicyService(
            InsurancePolicyRepository repository,
            FinanceSupport support,
            AuditLogService auditLogService) {
        this.repository = repository;
        this.support = support;
        this.auditLogService = auditLogService;
    }

    @Transactional(readOnly = true)
    public PagedResponse<InsurancePolicyResponse> list(
            AuthenticatedUser principal,
            String categoryParam,
            int page,
            int size) {
        UserAccount user = support.requireActiveUser(principal);
        Pageable pageable = support.pageRequest(page, size, Sort.by(Sort.Direction.ASC, "renewalDate", "createdAt"));

        Page<InsurancePolicy> result;
        if (categoryParam != null && !categoryParam.isBlank()) {
            InsuranceCategory category = InsuranceCategory.fromValue(categoryParam);
            result = repository.findByUserIdAndCategory(user.getId(), category, pageable);
        } else {
            result = repository.findByUserId(user.getId(), pageable);
        }
        return PagedResponse.from(result, InsurancePolicyResponse::from);
    }

    @Transactional(readOnly = true)
    public InsurancePolicyResponse get(AuthenticatedUser principal, UUID id) {
        UserAccount user = support.requireActiveUser(principal);
        InsurancePolicy entity = repository.findByIdAndUserId(id, user.getId())
                .orElseThrow(() -> new ResourceNotFoundException("Insurance policy not found."));
        return InsurancePolicyResponse.from(entity);
    }

    @Transactional
    public InsurancePolicyResponse create(AuthenticatedUser principal, InsurancePolicyRequest request) {
        UserAccount user = support.requireActiveUser(principal);
        validateDates(request);
        InsurancePolicy entity = new InsurancePolicy(user.getId());
        applyFields(entity, request);
        InsurancePolicy saved = repository.saveAndFlush(entity);
        auditLogService.record(
                user.getId(), null, "INSURANCE_POLICY_CREATED", "INSURANCE_POLICY", saved.getId().toString(),
                AuditOutcome.SUCCESS,
                Map.of("category", saved.getCategory().name(), "taxSection", saved.getTaxSection().name())
        );
        return InsurancePolicyResponse.from(saved);
    }

    @Transactional
    public InsurancePolicyResponse update(AuthenticatedUser principal, UUID id, InsurancePolicyRequest request) {
        UserAccount user = support.requireActiveUser(principal);
        validateDates(request);
        InsurancePolicy existing = repository.findByIdAndUserId(id, user.getId())
                .orElseThrow(() -> new ResourceNotFoundException("Insurance policy not found."));
        applyFields(existing, request);
        InsurancePolicy saved = repository.saveAndFlush(existing);
        auditLogService.record(
                user.getId(), null, "INSURANCE_POLICY_UPDATED", "INSURANCE_POLICY", saved.getId().toString(),
                AuditOutcome.SUCCESS,
                Map.of("category", saved.getCategory().name(), "taxSection", saved.getTaxSection().name())
        );
        return InsurancePolicyResponse.from(saved);
    }

    @Transactional
    public void delete(AuthenticatedUser principal, UUID id) {
        UserAccount user = support.requireActiveUser(principal);
        InsurancePolicy existing = repository.findByIdAndUserId(id, user.getId())
                .orElseThrow(() -> new ResourceNotFoundException("Insurance policy not found."));
        repository.delete(existing);
        auditLogService.record(
                user.getId(), null, "INSURANCE_POLICY_DELETED", "INSURANCE_POLICY", existing.getId().toString(),
                AuditOutcome.SUCCESS,
                Map.of("category", existing.getCategory().name())
        );
    }

    private void validateDates(InsurancePolicyRequest request) {
        if (request.expiryDate().isBefore(request.startDate())) {
            throw new IllegalArgumentException("Expiry date cannot be earlier than start date.");
        }
        if (request.renewalDate().isBefore(request.startDate())) {
            throw new IllegalArgumentException("Renewal date cannot be earlier than start date.");
        }
    }

    private void applyFields(InsurancePolicy target, InsurancePolicyRequest request) {
        target.setProvider(request.provider());
        target.setPolicyName(request.policyName());
        target.setPolicyNumber(request.policyNumber());
        target.setCategory(request.category());
        target.setCoverageAmount(request.coverageAmount());
        target.setAnnualPremium(request.annualPremium());
        target.setPaymentFrequency(request.paymentFrequency());
        target.setStartDate(request.startDate());
        target.setRenewalDate(request.renewalDate());
        target.setExpiryDate(request.expiryDate());
        target.setNomineeName(request.nomineeName());
        target.setNomineeRelation(request.nomineeRelation());
        target.setTaxSection(request.taxSection());
    }
}
