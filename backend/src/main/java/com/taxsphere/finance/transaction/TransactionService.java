package com.taxsphere.finance.transaction;

import com.taxsphere.audit.AuditLogService;
import com.taxsphere.audit.AuditOutcome;
import com.taxsphere.finance.FinanceSupport;
import com.taxsphere.finance.PagedResponse;
import com.taxsphere.organization.ResourceNotFoundException;
import com.taxsphere.security.AuthenticatedUser;
import com.taxsphere.user.UserAccount;
import jakarta.persistence.criteria.Predicate;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.data.domain.Sort;
import org.springframework.data.jpa.domain.Specification;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.util.ArrayList;
import java.util.List;
import java.util.Locale;
import java.util.Map;
import java.util.UUID;

@Service
public class TransactionService {

    private final TransactionRepository repository;
    private final FinanceSupport support;
    private final AuditLogService auditLogService;

    public TransactionService(
            TransactionRepository repository,
            FinanceSupport support,
            AuditLogService auditLogService) {
        this.repository = repository;
        this.support = support;
        this.auditLogService = auditLogService;
    }

    @Transactional(readOnly = true)
    public PagedResponse<TransactionResponse> list(
            AuthenticatedUser principal,
            String categoryParam,
            String typeParam,
            String financialYear,
            String query,
            String sortBy,
            String sortDir,
            int page,
            int size) {
        UserAccount user = support.requireActiveUser(principal);

        TransactionCategory category = categoryParam != null && !categoryParam.isBlank()
                ? TransactionCategory.fromValue(categoryParam)
                : null;
        TransactionType type = typeParam != null && !typeParam.isBlank()
                ? TransactionType.fromValue(typeParam)
                : null;
        String fyFilter = FinanceSupport.normalizeText(financialYear);
        String queryFilter = FinanceSupport.normalizeText(query);

        Sort sort = buildSort(sortBy, sortDir);
        Pageable pageable = support.pageRequest(page, size, sort);

        Specification<TransactionRecord> spec = (root, criteriaQuery, cb) -> {
            List<Predicate> predicates = new ArrayList<>();
            predicates.add(cb.equal(root.get("userId"), user.getId()));
            if (category != null) {
                predicates.add(cb.equal(root.get("category"), category));
            }
            if (type != null) {
                predicates.add(cb.equal(root.get("type"), type));
            }
            if (fyFilter != null) {
                predicates.add(cb.equal(root.get("financialYear"), fyFilter));
            }
            if (queryFilter != null) {
                String pattern = "%" + queryFilter.toLowerCase(Locale.ROOT) + "%";
                predicates.add(cb.like(cb.lower(root.get("description")), pattern));
            }
            return cb.and(predicates.toArray(Predicate[]::new));
        };

        Page<TransactionRecord> result = repository.findAll(spec, pageable);
        return PagedResponse.from(result, TransactionResponse::from);
    }

    @Transactional(readOnly = true)
    public TransactionResponse get(AuthenticatedUser principal, UUID id) {
        UserAccount user = support.requireActiveUser(principal);
        TransactionRecord entity = repository.findByIdAndUserId(id, user.getId())
                .orElseThrow(() -> new ResourceNotFoundException("Transaction record not found."));
        return TransactionResponse.from(entity);
    }

    @Transactional
    public TransactionResponse create(AuthenticatedUser principal, TransactionRequest request) {
        UserAccount user = support.requireActiveUser(principal);
        TransactionRecord entity = new TransactionRecord(user.getId());
        applyFields(entity, request);
        TransactionRecord saved = repository.saveAndFlush(entity);
        auditLogService.record(
                user.getId(), null, "TRANSACTION_CREATED", "TRANSACTION", saved.getId().toString(),
                AuditOutcome.SUCCESS,
                Map.of(
                        "category", saved.getCategory().name(),
                        "type", saved.getType().name(),
                        "financialYear", saved.getFinancialYear()
                )
        );
        return TransactionResponse.from(saved);
    }

    @Transactional
    public TransactionResponse update(AuthenticatedUser principal, UUID id, TransactionRequest request) {
        UserAccount user = support.requireActiveUser(principal);
        TransactionRecord existing = repository.findByIdAndUserId(id, user.getId())
                .orElseThrow(() -> new ResourceNotFoundException("Transaction record not found."));
        applyFields(existing, request);
        TransactionRecord saved = repository.saveAndFlush(existing);
        auditLogService.record(
                user.getId(), null, "TRANSACTION_UPDATED", "TRANSACTION", saved.getId().toString(),
                AuditOutcome.SUCCESS,
                Map.of(
                        "category", saved.getCategory().name(),
                        "type", saved.getType().name(),
                        "financialYear", saved.getFinancialYear()
                )
        );
        return TransactionResponse.from(saved);
    }

    @Transactional
    public void delete(AuthenticatedUser principal, UUID id) {
        UserAccount user = support.requireActiveUser(principal);
        TransactionRecord existing = repository.findByIdAndUserId(id, user.getId())
                .orElseThrow(() -> new ResourceNotFoundException("Transaction record not found."));
        repository.delete(existing);
        auditLogService.record(
                user.getId(), null, "TRANSACTION_DELETED", "TRANSACTION", existing.getId().toString(),
                AuditOutcome.SUCCESS,
                Map.of("category", existing.getCategory().name(), "type", existing.getType().name())
        );
    }

    private Sort buildSort(String sortBy, String sortDir) {
        String property = switch (sortBy == null ? "date" : sortBy.trim().toLowerCase(Locale.ROOT)) {
            case "date", "txndate" -> "txnDate";
            case "amount" -> "amount";
            default -> throw new IllegalArgumentException("Invalid sortBy '" + sortBy + "'. Allowed values: date, amount.");
        };
        Sort.Direction direction = switch (sortDir == null ? "desc" : sortDir.trim().toLowerCase(Locale.ROOT)) {
            case "asc" -> Sort.Direction.ASC;
            case "desc" -> Sort.Direction.DESC;
            default -> throw new IllegalArgumentException("Invalid sortDir '" + sortDir + "'. Allowed values: asc, desc.");
        };
        return Sort.by(direction, property).and(Sort.by(Sort.Direction.DESC, "createdAt"));
    }

    private void applyFields(TransactionRecord target, TransactionRequest request) {
        target.setTxnDate(request.date());
        target.setDescription(request.description());
        target.setCategory(request.category());
        target.setType(request.type());
        target.setAmount(request.amount());
        target.setPaymentMethod(request.paymentMethod());
        target.setStatus(request.status());
        target.setFinancialYear(request.financialYear());
    }
}
