package com.taxsphere.finance.networth;

import com.taxsphere.audit.AuditLogService;
import com.taxsphere.audit.AuditOutcome;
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
public class NetWorthService {

    private final AssetRepository assetRepository;
    private final LiabilityRepository liabilityRepository;
    private final FinanceSupport support;
    private final AuditLogService auditLogService;

    public NetWorthService(
            AssetRepository assetRepository,
            LiabilityRepository liabilityRepository,
            FinanceSupport support,
            AuditLogService auditLogService) {
        this.assetRepository = assetRepository;
        this.liabilityRepository = liabilityRepository;
        this.support = support;
        this.auditLogService = auditLogService;
    }

    @Transactional(readOnly = true)
    public PagedResponse<AssetResponse> listAssets(AuthenticatedUser principal, int page, int size) {
        UserAccount user = support.requireActiveUser(principal);
        Page<AssetRecord> result = assetRepository.findByUserId(
                user.getId(),
                support.pageRequest(page, size, Sort.by(Sort.Direction.DESC, "createdAt"))
        );
        return PagedResponse.from(result, AssetResponse::from);
    }

    @Transactional(readOnly = true)
    public AssetResponse getAsset(AuthenticatedUser principal, UUID id) {
        UserAccount user = support.requireActiveUser(principal);
        AssetRecord entity = assetRepository.findByIdAndUserId(id, user.getId())
                .orElseThrow(() -> new ResourceNotFoundException("Asset record not found."));
        return AssetResponse.from(entity);
    }

    @Transactional
    public AssetResponse createAsset(AuthenticatedUser principal, AssetRequest request) {
        UserAccount user = support.requireActiveUser(principal);
        AssetRecord entity = new AssetRecord(user.getId());
        applyAssetFields(entity, request);
        AssetRecord saved = assetRepository.saveAndFlush(entity);
        auditLogService.record(
                user.getId(), null, "ASSET_CREATED", "ASSET", saved.getId().toString(),
                AuditOutcome.SUCCESS,
                Map.of("category", saved.getCategory().name())
        );
        return AssetResponse.from(saved);
    }

    @Transactional
    public AssetResponse updateAsset(AuthenticatedUser principal, UUID id, AssetRequest request) {
        UserAccount user = support.requireActiveUser(principal);
        AssetRecord existing = assetRepository.findByIdAndUserId(id, user.getId())
                .orElseThrow(() -> new ResourceNotFoundException("Asset record not found."));
        applyAssetFields(existing, request);
        AssetRecord saved = assetRepository.saveAndFlush(existing);
        auditLogService.record(
                user.getId(), null, "ASSET_UPDATED", "ASSET", saved.getId().toString(),
                AuditOutcome.SUCCESS,
                Map.of("category", saved.getCategory().name())
        );
        return AssetResponse.from(saved);
    }

    @Transactional
    public void deleteAsset(AuthenticatedUser principal, UUID id) {
        UserAccount user = support.requireActiveUser(principal);
        AssetRecord existing = assetRepository.findByIdAndUserId(id, user.getId())
                .orElseThrow(() -> new ResourceNotFoundException("Asset record not found."));
        assetRepository.delete(existing);
        auditLogService.record(
                user.getId(), null, "ASSET_DELETED", "ASSET", existing.getId().toString(),
                AuditOutcome.SUCCESS,
                Map.of("category", existing.getCategory().name())
        );
    }

    @Transactional(readOnly = true)
    public PagedResponse<LiabilityResponse> listLiabilities(AuthenticatedUser principal, int page, int size) {
        UserAccount user = support.requireActiveUser(principal);
        Page<LiabilityRecord> result = liabilityRepository.findByUserId(
                user.getId(),
                support.pageRequest(page, size, Sort.by(Sort.Direction.DESC, "createdAt"))
        );
        return PagedResponse.from(result, LiabilityResponse::from);
    }

    @Transactional(readOnly = true)
    public LiabilityResponse getLiability(AuthenticatedUser principal, UUID id) {
        UserAccount user = support.requireActiveUser(principal);
        LiabilityRecord entity = liabilityRepository.findByIdAndUserId(id, user.getId())
                .orElseThrow(() -> new ResourceNotFoundException("Liability record not found."));
        return LiabilityResponse.from(entity);
    }

    @Transactional
    public LiabilityResponse createLiability(AuthenticatedUser principal, LiabilityRequest request) {
        UserAccount user = support.requireActiveUser(principal);
        LiabilityRecord entity = new LiabilityRecord(user.getId());
        applyLiabilityFields(entity, request);
        LiabilityRecord saved = liabilityRepository.saveAndFlush(entity);
        auditLogService.record(
                user.getId(), null, "LIABILITY_CREATED", "LIABILITY", saved.getId().toString(),
                AuditOutcome.SUCCESS,
                Map.of("category", saved.getCategory().name())
        );
        return LiabilityResponse.from(saved);
    }

    @Transactional
    public LiabilityResponse updateLiability(AuthenticatedUser principal, UUID id, LiabilityRequest request) {
        UserAccount user = support.requireActiveUser(principal);
        LiabilityRecord existing = liabilityRepository.findByIdAndUserId(id, user.getId())
                .orElseThrow(() -> new ResourceNotFoundException("Liability record not found."));
        applyLiabilityFields(existing, request);
        LiabilityRecord saved = liabilityRepository.saveAndFlush(existing);
        auditLogService.record(
                user.getId(), null, "LIABILITY_UPDATED", "LIABILITY", saved.getId().toString(),
                AuditOutcome.SUCCESS,
                Map.of("category", saved.getCategory().name())
        );
        return LiabilityResponse.from(saved);
    }

    @Transactional
    public void deleteLiability(AuthenticatedUser principal, UUID id) {
        UserAccount user = support.requireActiveUser(principal);
        LiabilityRecord existing = liabilityRepository.findByIdAndUserId(id, user.getId())
                .orElseThrow(() -> new ResourceNotFoundException("Liability record not found."));
        liabilityRepository.delete(existing);
        auditLogService.record(
                user.getId(), null, "LIABILITY_DELETED", "LIABILITY", existing.getId().toString(),
                AuditOutcome.SUCCESS,
                Map.of("category", existing.getCategory().name())
        );
    }

    private void applyAssetFields(AssetRecord target, AssetRequest request) {
        target.setName(request.name());
        target.setCategory(request.category());
        target.setPurchaseValue(request.purchaseValue());
        target.setCurrentValue(request.currentValue());
        target.setPurchaseDate(request.purchaseDate());
        target.setValuationMethod(request.valuationMethod());
        target.setLocationOrInstitution(request.locationOrInstitution());
    }

    private void applyLiabilityFields(LiabilityRecord target, LiabilityRequest request) {
        target.setName(request.name());
        target.setLender(request.lender());
        target.setCategory(request.category());
        target.setOutstandingBalance(request.outstandingBalance());
        target.setOriginalPrincipal(request.originalPrincipal());
        target.setMonthlyEmi(request.monthlyEmi());
        target.setInterestRate(request.interestRate());
        target.setRemainingTenureMonths(request.remainingTenureMonths());
        target.setAnnualInterestPaid(request.annualInterestPaid());
    }
}
