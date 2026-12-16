package com.taxsphere.profile;

import com.taxsphere.user.UserAccount;

import java.time.Instant;
import java.time.LocalDate;
import java.util.UUID;

/**
 * Current-user profile representation returned by {@code GET /api/v1/profile} and {@code PUT /api/v1/profile}.
 * Account email is surfaced read-only from {@link UserAccount}; password hashes are never exposed.
 */
public record UserProfileResponse(
        UUID userId,
        String email,
        String fullName,
        String phone,
        String pan,
        LocalDate dateOfBirth,
        String city,
        boolean isMetroCity,
        ResidencyStatus residencyStatus,
        TaxRegime preferredRegime,
        String employerName,
        String designation,
        String employeeId,
        String uan,
        String employerTan,
        LocalDate joiningDate,
        boolean profileInitialized,
        Instant updatedAt
) {
    public static UserProfileResponse from(UserAccount account, UserProfile profile) {
        return new UserProfileResponse(
                account.getId(),
                account.getEmail(),
                profile.getFullName(),
                profile.getPhone(),
                profile.getPan(),
                profile.getDateOfBirth(),
                profile.getCity(),
                profile.isMetroCity(),
                profile.getResidencyStatus(),
                profile.getPreferredRegime(),
                profile.getEmployerName(),
                profile.getDesignation(),
                profile.getEmployeeId(),
                profile.getUan(),
                profile.getEmployerTan(),
                profile.getJoiningDate(),
                true,
                profile.getUpdatedAt()
        );
    }

    public static UserProfileResponse defaultFor(UserAccount account) {
        return new UserProfileResponse(
                account.getId(),
                account.getEmail(),
                account.getDisplayName(),
                null,
                null,
                null,
                null,
                false,
                ResidencyStatus.RESIDENT,
                TaxRegime.NEW,
                null,
                null,
                null,
                null,
                null,
                null,
                false,
                account.getUpdatedAt()
        );
    }
}
