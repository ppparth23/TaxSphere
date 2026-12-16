package com.taxsphere.profile;

import com.taxsphere.audit.AuditLogService;
import com.taxsphere.audit.AuditOutcome;
import com.taxsphere.auth.AccountInactiveException;
import com.taxsphere.security.AuthenticatedUser;
import com.taxsphere.user.AccountStatus;
import com.taxsphere.user.UserAccount;
import com.taxsphere.user.UserAccountRepository;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.security.access.AccessDeniedException;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.util.LinkedHashMap;
import java.util.Map;

/**
 * Authenticated current-user profile retrieval and update service.
 * Authorization is bound strictly to the authenticated JWT principal; client-supplied user IDs are never accepted.
 */
@Service
public class UserProfileService {

    private static final Logger log = LoggerFactory.getLogger(UserProfileService.class);

    private final UserProfileRepository userProfileRepository;
    private final UserAccountRepository userAccountRepository;
    private final AuditLogService auditLogService;

    public UserProfileService(
            UserProfileRepository userProfileRepository,
            UserAccountRepository userAccountRepository,
            AuditLogService auditLogService) {
        this.userProfileRepository = userProfileRepository;
        this.userAccountRepository = userAccountRepository;
        this.auditLogService = auditLogService;
    }

    @Transactional(readOnly = true)
    public UserProfileResponse getMyProfile(AuthenticatedUser principal) {
        if (principal == null || principal.userId() == null) {
            throw new AccessDeniedException("Authentication is required.");
        }
        UserAccount account = userAccountRepository.findById(principal.userId())
                .orElseThrow(() -> new AccessDeniedException("Authenticated user account was not found."));
        if (account.getStatus() != AccountStatus.ACTIVE) {
            throw new AccountInactiveException("User account is not active.");
        }

        return userProfileRepository.findByUserId(account.getId())
                .map(profile -> UserProfileResponse.from(account, profile))
                .orElseGet(() -> UserProfileResponse.defaultFor(account));
    }

    @Transactional
    public UserProfileResponse updateMyProfile(AuthenticatedUser principal, UpdateUserProfileRequest request) {
        if (principal == null || principal.userId() == null) {
            throw new AccessDeniedException("Authentication is required.");
        }
        UserAccount account = userAccountRepository.findByIdForUpdate(principal.userId())
                .orElseThrow(() -> new AccessDeniedException("Authenticated user account was not found."));
        if (account.getStatus() != AccountStatus.ACTIVE) {
            throw new AccountInactiveException("User account is not active.");
        }

        UserProfile existing = userProfileRepository.findByUserId(account.getId()).orElse(null);
        boolean isNew = existing == null;
        UserProfile profile = isNew
                ? new UserProfile(account.getId(), request.fullName())
                : existing;

        profile.setFullName(request.fullName());
        profile.setPhone(request.phone());
        profile.setPan(request.pan());
        profile.setDateOfBirth(request.dateOfBirth());
        profile.setCity(request.city());
        profile.setMetroCity(Boolean.TRUE.equals(request.isMetroCity()));
        profile.setResidencyStatus(request.residencyStatus());
        profile.setPreferredRegime(request.preferredRegime());
        profile.setEmployerName(request.employerName());
        profile.setDesignation(request.designation());
        profile.setEmployeeId(request.employeeId());
        profile.setUan(request.uan());
        profile.setEmployerTan(request.employerTan());
        profile.setJoiningDate(request.joiningDate());

        UserProfile saved = userProfileRepository.saveAndFlush(profile);

        Map<String, Object> auditMetadata = new LinkedHashMap<>();
        auditMetadata.put("created", isNew);
        auditMetadata.put("residencyStatus", saved.getResidencyStatus().name());
        auditMetadata.put("preferredRegime", saved.getPreferredRegime().name());
        auditMetadata.put("isMetroCity", saved.isMetroCity());
        auditMetadata.put("taxIdProvided", saved.getPan() != null);
        auditMetadata.put("uanProvided", saved.getUan() != null);
        auditMetadata.put("tanProvided", saved.getEmployerTan() != null);

        auditLogService.record(
                account.getId(),
                null,
                "USER_PROFILE_UPDATED",
                "USER_PROFILE",
                saved.getId().toString(),
                AuditOutcome.SUCCESS,
                auditMetadata
        );

        log.info("Saved user profile userId={} created={}", account.getId(), isNew);
        return UserProfileResponse.from(account, saved);
    }
}
