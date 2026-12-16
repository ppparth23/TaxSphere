package com.taxsphere.finance.investment;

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
public class InvestmentService {

    private final InvestmentRepository repository;
    private final FinanceSupport support;
    private final AuditLogService auditLogService;

    public InvestmentService(
            InvestmentRepository repository,
            FinanceSupport support,
            AuditLogService auditLogService) {
        this.repository = repository;
        this.support = support;
        this.auditLogService = auditLogService;
    }

    @Transactional(readOnly = true)
    public PagedResponse<InvestmentResponse> list(
            AuthenticatedUser principal,
            String categoryParam,
            int page,
            int size) {
        UserAccount user = support.requireActiveUser(principal);
        Pageable pageable = support.pageRequest(page, size, Sort.by(Sort.Direction.DESC, "investmentDate", "createdAt"));

        Page<InvestmentRecord> result;
        if (categoryParam != null && !categoryParam.isBlank()) {
            InvestmentCategory category = InvestmentCategory.fromValue(categoryParam);
            result = repository.findByUserIdAndCategory(user.getId(), category, pageable);
        } else {
            result = repository.findByUserId(user.getId(), pageable);
        }
        return PagedResponse.from(result, InvestmentResponse::from);
    }

    @Transactional(readOnly = true)
    public InvestmentResponse get(AuthenticatedUser principal, UUID id) {
        UserAccount user = support.requireActiveUser(principal);
        InvestmentRecord record = repository.findByIdAndUserId(id, user.getId())
                .orElseThrow(() -> new ResourceNotFoundException("Investment record not found."));
        return InvestmentResponse.from(record);
    }

    @Transactional
    public InvestmentResponse create(AuthenticatedUser principal, InvestmentRequest request) {
        UserAccount user = support.requireActiveUser(principal);
        InvestmentRecord record = new InvestmentRecord(user.getId());
        applyFields(record, request);
        InvestmentRecord saved = repository.saveAndFlush(record);
        auditLogService.record(
                user.getId(), null, "INVESTMENT_CREATED", "INVESTMENT", saved.getId().toString(),
                AuditOutcome.SUCCESS,
                Map.of("category", saved.getCategory().name(), "taxSection", saved.getTaxSection().name())
        );
        return InvestmentResponse.from(saved);
    }

    @Transactional
    public InvestmentResponse update(AuthenticatedUser principal, UUID id, InvestmentRequest request) {
        UserAccount user = support.requireActiveUser(principal);
        InvestmentRecord existing = repository.findByIdAndUserId(id, user.getId())
                .orElseThrow(() -> new ResourceNotFoundException("Investment record not found."));
        applyFields(existing, request);
        InvestmentRecord saved = repository.saveAndFlush(existing);
        auditLogService.record(
                user.getId(), null, "INVESTMENT_UPDATED", "INVESTMENT", saved.getId().toString(),
                AuditOutcome.SUCCESS,
                Map.of("category", saved.getCategory().name(), "taxSection", saved.getTaxSection().name())
        );
        return InvestmentResponse.from(saved);
    }

    @Transactional
    public void delete(AuthenticatedUser principal, UUID id) {
        UserAccount user = support.requireActiveUser(principal);
        InvestmentRecord existing = repository.findByIdAndUserId(id, user.getId())
                .orElseThrow(() -> new ResourceNotFoundException("Investment record not found."));
        repository.delete(existing);
        auditLogService.record(
                user.getId(), null, "INVESTMENT_DELETED", "INVESTMENT", existing.getId().toString(),
                AuditOutcome.SUCCESS,
                Map.of("category", existing.getCategory().name())
        );
    }

    private void applyFields(InvestmentRecord target, InvestmentRequest request) {
        target.setName(request.name());
        target.setCategory(request.category());
        target.setInvestedAmount(request.investedAmount());
        target.setCurrentValue(request.currentValue());
        target.setRealizedGain(request.realizedGain());
        target.setInvestmentDate(request.investmentDate());
        target.setMaturityDate(request.maturityDate());
        target.setMonthlySip(request.monthlySip());
        target.setTaxSection(request.taxSection());
        target.setNotes(request.notes());
    }
}
