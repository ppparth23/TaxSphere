package com.taxsphere.profile;

import jakarta.validation.constraints.*;

import java.time.LocalDate;

/**
 * Validated request body for {@code PUT /api/v1/profile}.
 * Intentionally excludes userId, email, password, and corporate entity identifiers (GSTIN/CIN).
 */
public record UpdateUserProfileRequest(
        @NotBlank(message = "Full name is required.")
        @Size(min = 2, max = 120, message = "Full name must be between 2 and 120 characters.")
        String fullName,

        @Pattern(
                regexp = "^$|^\\+?[0-9][0-9\\s-]{8,18}[0-9]$",
                message = "Phone number must be 10 to 20 valid characters."
        )
        String phone,

        @Pattern(
                regexp = "^$|^[A-Z]{5}[0-9]{4}[A-Z]$",
                message = "PAN must be a valid 10-character Indian PAN."
        )
        String pan,

        @Past(message = "Date of birth must be in the past.")
        LocalDate dateOfBirth,

        @Size(max = 100, message = "City must not exceed 100 characters.")
        String city,

        Boolean isMetroCity,

        @NotNull(message = "Residency status is required.")
        ResidencyStatus residencyStatus,

        @NotNull(message = "Preferred tax regime is required.")
        TaxRegime preferredRegime,

        @Size(max = 150, message = "Employer or entity name must not exceed 150 characters.")
        String employerName,

        @Size(max = 120, message = "Designation must not exceed 120 characters.")
        String designation,

        @Size(max = 64, message = "Employee ID must not exceed 64 characters.")
        String employeeId,

        @Pattern(
                regexp = "^$|^[0-9]{12}$",
                message = "UAN must be a 12-digit number."
        )
        String uan,

        @Pattern(
                regexp = "^$|^[A-Z]{4}[0-9]{5}[A-Z]$",
                message = "Employer TAN must be a valid 10-character Indian TAN."
        )
        String employerTan,

        @PastOrPresent(message = "Joining date cannot be in the future.")
        LocalDate joiningDate
) {
    public UpdateUserProfileRequest {
        fullName = UserProfile.normalizeOptionalText(fullName);
        phone = UserProfile.normalizeOptionalText(phone);
        pan = UserProfile.normalizeOptionalCode(pan);
        city = UserProfile.normalizeOptionalText(city);
        employerName = UserProfile.normalizeOptionalText(employerName);
        designation = UserProfile.normalizeOptionalText(designation);
        employeeId = UserProfile.normalizeOptionalText(employeeId);
        uan = UserProfile.normalizeOptionalText(uan);
        employerTan = UserProfile.normalizeOptionalCode(employerTan);
    }
}
