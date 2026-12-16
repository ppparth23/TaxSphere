package com.taxsphere.taxinput.gig;

import com.taxsphere.audit.AuditLogService;
import com.taxsphere.audit.AuditOutcome;
import com.taxsphere.consent.ConsentPurpose;
import com.taxsphere.consent.ConsentService;
import com.taxsphere.finance.FinanceSupport;
import com.taxsphere.finance.PagedResponse;
import com.taxsphere.organization.ResourceNotFoundException;
import com.taxsphere.security.AuthenticatedUser;
import com.taxsphere.user.UserAccount;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Sort;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.util.Map;
import java.util.UUID;

@Service
public class GigTaxInputsService {

    private final GigTaxProfileRepository profileRepository;
    private final GigIncomeStreamRepository streamRepository;
    private final GigExpenseRepository expenseRepository;
    private final FinanceSupport support;
    private final ConsentService consentService;
    private final AuditLogService auditLogService;

    public GigTaxInputsService(
            GigTaxProfileRepository profileRepository,
            GigIncomeStreamRepository streamRepository,
            GigExpenseRepository expenseRepository,
            FinanceSupport support,
            ConsentService consentService,
            AuditLogService auditLogService) {
        this.profileRepository = profileRepository;
        this.streamRepository = streamRepository;
        this.expenseRepository = expenseRepository;
        this.support = support;
        this.consentService = consentService;
        this.auditLogService = auditLogService;
    }

    @Transactional(readOnly = true)
    public GigProfileResponse getProfile(AuthenticatedUser principal, String financialYear) {
        UserAccount user = support.requireActiveUser(principal);
        String fy = FinanceSupport.requireValidFinancialYear(financialYear);
        consentService.requireUserConsent(user.getId(), ConsentPurpose.GIG_TAX_PROCESSING);
        GigTaxProfileEntity entity = profileRepository.findByUserIdAndFinancialYear(user.getId(), fy)
                .orElseThrow(() -> new ResourceNotFoundException("Gig tax profile has not been saved for " + fy + "."));
        return GigProfileResponse.from(entity);
    }

    @Transactional
    public GigProfileResponse upsertProfile(AuthenticatedUser principal, GigProfileRequest request) {
        UserAccount user = support.requireActiveUserForUpdate(principal);
        String fy = FinanceSupport.requireValidFinancialYear(request.financialYear());
        consentService.requireUserConsent(user.getId(), ConsentPurpose.GIG_TAX_PROCESSING);

        GigTaxProfileEntity entity = profileRepository.findByUserIdAndFinancialYear(user.getId(), fy)
                .orElseGet(() -> new GigTaxProfileEntity(user.getId(), fy));
        entity.setProfessionTitle(request.professionTitle());
        entity.setPresumptiveScheme(request.presumptiveScheme());
        entity.setGstRegistered(Boolean.TRUE.equals(request.gstRegistered()));
        entity.setGstThreshold(request.gstThreshold());
        entity.setAdvancePaidQ1Jun(request.quarterlyAdvancePaid().q1Jun());
        entity.setAdvancePaidQ2Sep(request.quarterlyAdvancePaid().q2Sep());
        entity.setAdvancePaidQ3Dec(request.quarterlyAdvancePaid().q3Dec());
        entity.setAdvancePaidQ4Mar(request.quarterlyAdvancePaid().q4Mar());

        GigTaxProfileEntity saved = profileRepository.saveAndFlush(entity);
        auditLogService.record(
                user.getId(), null, "GIG_PROFILE_SAVED", "GIG_PROFILE", saved.getId().toString(),
                AuditOutcome.SUCCESS,
                Map.of("financialYear", fy, "presumptiveScheme", saved.getPresumptiveScheme().name())
        );
        return GigProfileResponse.from(saved);
    }

    @Transactional(readOnly = true)
    public PagedResponse<GigIncomeStreamResponse> listStreams(
            AuthenticatedUser principal,
            String financialYear,
            int page,
            int size) {
        UserAccount user = support.requireActiveUser(principal);
        String fy = FinanceSupport.requireValidFinancialYear(financialYear);
        consentService.requireUserConsent(user.getId(), ConsentPurpose.GIG_TAX_PROCESSING);
        Page<GigIncomeStreamEntity> result = streamRepository.findByUserIdAndFinancialYear(
                user.getId(), fy, support.pageRequest(page, size, Sort.by(Sort.Direction.DESC, "createdAt")));
        return PagedResponse.from(result, GigIncomeStreamResponse::from);
    }

    @Transactional
    public GigIncomeStreamResponse createStream(AuthenticatedUser principal, GigIncomeStreamRequest request) {
        UserAccount user = support.requireActiveUser(principal);
        String fy = FinanceSupport.requireValidFinancialYear(request.financialYear());
        consentService.requireUserConsent(user.getId(), ConsentPurpose.GIG_TAX_PROCESSING);

        GigIncomeStreamEntity entity = new GigIncomeStreamEntity(user.getId(), fy);
        applyStreamFields(entity, fy, request);
        GigIncomeStreamEntity saved = streamRepository.saveAndFlush(entity);
        auditLogService.record(
                user.getId(), null, "GIG_STREAM_CREATED", "GIG_STREAM", saved.getId().toString(),
                AuditOutcome.SUCCESS,
                Map.of("financialYear", fy, "streamType", saved.getStreamType().name())
        );
        return GigIncomeStreamResponse.from(saved);
    }

    @Transactional
    public GigIncomeStreamResponse updateStream(AuthenticatedUser principal, UUID id, GigIncomeStreamRequest request) {
        UserAccount user = support.requireActiveUser(principal);
        String fy = FinanceSupport.requireValidFinancialYear(request.financialYear());
        consentService.requireUserConsent(user.getId(), ConsentPurpose.GIG_TAX_PROCESSING);

        GigIncomeStreamEntity existing = streamRepository.findByIdAndUserId(id, user.getId())
                .orElseThrow(() -> new ResourceNotFoundException("Gig income stream not found."));
        applyStreamFields(existing, fy, request);
        GigIncomeStreamEntity saved = streamRepository.saveAndFlush(existing);
        auditLogService.record(
                user.getId(), null, "GIG_STREAM_UPDATED", "GIG_STREAM", saved.getId().toString(),
                AuditOutcome.SUCCESS,
                Map.of("financialYear", fy, "streamType", saved.getStreamType().name())
        );
        return GigIncomeStreamResponse.from(saved);
    }

    @Transactional
    public void deleteStream(AuthenticatedUser principal, UUID id) {
        UserAccount user = support.requireActiveUser(principal);
        consentService.requireUserConsent(user.getId(), ConsentPurpose.GIG_TAX_PROCESSING);
        GigIncomeStreamEntity existing = streamRepository.findByIdAndUserId(id, user.getId())
                .orElseThrow(() -> new ResourceNotFoundException("Gig income stream not found."));
        streamRepository.delete(existing);
        auditLogService.record(
                user.getId(), null, "GIG_STREAM_DELETED", "GIG_STREAM", existing.getId().toString(),
                AuditOutcome.SUCCESS,
                Map.of("financialYear", existing.getFinancialYear())
        );
    }

    @Transactional(readOnly = true)
    public PagedResponse<GigExpenseResponse> listExpenses(
            AuthenticatedUser principal,
            String financialYear,
            int page,
            int size) {
        UserAccount user = support.requireActiveUser(principal);
        String fy = FinanceSupport.requireValidFinancialYear(financialYear);
        consentService.requireUserConsent(user.getId(), ConsentPurpose.GIG_TAX_PROCESSING);
        Page<GigExpenseEntity> result = expenseRepository.findByUserIdAndFinancialYear(
                user.getId(), fy, support.pageRequest(page, size, Sort.by(Sort.Direction.DESC, "createdAt")));
        return PagedResponse.from(result, GigExpenseResponse::from);
    }

    @Transactional
    public GigExpenseResponse createExpense(AuthenticatedUser principal, GigExpenseRequest request) {
        UserAccount user = support.requireActiveUser(principal);
        String fy = FinanceSupport.requireValidFinancialYear(request.financialYear());
        consentService.requireUserConsent(user.getId(), ConsentPurpose.GIG_TAX_PROCESSING);

        GigExpenseEntity entity = new GigExpenseEntity(user.getId(), fy);
        applyExpenseFields(entity, fy, request);
        GigExpenseEntity saved = expenseRepository.saveAndFlush(entity);
        auditLogService.record(
                user.getId(), null, "GIG_EXPENSE_CREATED", "GIG_EXPENSE", saved.getId().toString(),
                AuditOutcome.SUCCESS, Map.of("financialYear", fy)
        );
        return GigExpenseResponse.from(saved);
    }

    @Transactional
    public GigExpenseResponse updateExpense(AuthenticatedUser principal, UUID id, GigExpenseRequest request) {
        UserAccount user = support.requireActiveUser(principal);
        String fy = FinanceSupport.requireValidFinancialYear(request.financialYear());
        consentService.requireUserConsent(user.getId(), ConsentPurpose.GIG_TAX_PROCESSING);

        GigExpenseEntity existing = expenseRepository.findByIdAndUserId(id, user.getId())
                .orElseThrow(() -> new ResourceNotFoundException("Gig expense record not found."));
        applyExpenseFields(existing, fy, request);
        GigExpenseEntity saved = expenseRepository.saveAndFlush(existing);
        auditLogService.record(
                user.getId(), null, "GIG_EXPENSE_UPDATED", "GIG_EXPENSE", saved.getId().toString(),
                AuditOutcome.SUCCESS, Map.of("financialYear", fy)
        );
        return GigExpenseResponse.from(saved);
    }

    @Transactional
    public void deleteExpense(AuthenticatedUser principal, UUID id) {
        UserAccount user = support.requireActiveUser(principal);
        consentService.requireUserConsent(user.getId(), ConsentPurpose.GIG_TAX_PROCESSING);
        GigExpenseEntity existing = expenseRepository.findByIdAndUserId(id, user.getId())
                .orElseThrow(() -> new ResourceNotFoundException("Gig expense record not found."));
        expenseRepository.delete(existing);
        auditLogService.record(
                user.getId(), null, "GIG_EXPENSE_DELETED", "GIG_EXPENSE", existing.getId().toString(),
                AuditOutcome.SUCCESS, Map.of("financialYear", existing.getFinancialYear())
        );
    }

    private void applyStreamFields(GigIncomeStreamEntity target, String fy, GigIncomeStreamRequest req) {
        target.setFinancialYear(fy);
        target.setClientOrPlatform(req.clientOrPlatform());
        target.setStreamType(req.streamType());
        target.setMonthlyAvgPayout(req.monthlyAvgPayout());
        target.setYtdReceived(req.ytdReceived());
        target.setTdsDeductedRate(req.tdsDeductedRate());
        target.setTdsSection(req.tdsSection());
        target.setGstApplicable(Boolean.TRUE.equals(req.gstApplicable()));
    }

    private void applyExpenseFields(GigExpenseEntity target, String fy, GigExpenseRequest req) {
        target.setFinancialYear(fy);
        target.setCategory(req.category());
        target.setDescription(req.description());
        target.setAnnualAmount(req.annualAmount());
        target.setDeductiblePercent(req.deductiblePercent());
    }
}
