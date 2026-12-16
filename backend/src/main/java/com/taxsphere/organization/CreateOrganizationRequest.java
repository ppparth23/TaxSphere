package com.taxsphere.organization;

import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Pattern;
import jakarta.validation.constraints.Size;

/**
 * Request body for {@code POST /api/v1/organizations}.
 */
public record CreateOrganizationRequest(
        @NotBlank(message = "Organization name is required.")
        @Size(min = 2, max = 150, message = "Organization name must be between 2 and 150 characters.")
        String name,

        @Pattern(
                regexp = "^$|^[0-9]{2}[A-Z]{5}[0-9]{4}[A-Z][1-9A-Z]Z[0-9A-Z]$",
                message = "GSTIN must be a valid 15-character Indian GSTIN."
        )
        String gstin,

        @Pattern(
                regexp = "^$|^[A-Z]{5}[0-9]{4}[A-Z]$",
                message = "PAN must be a valid 10-character Indian PAN."
        )
        String pan,

        @Pattern(
                regexp = "^$|^[A-Z]{4}[0-9]{5}[A-Z]$",
                message = "TAN must be a valid 10-character Indian TAN."
        )
        String tan
) {
    public CreateOrganizationRequest {
        name = name != null ? name.trim() : null;
        gstin = Organization.normalizeOptionalCode(gstin);
        pan = Organization.normalizeOptionalCode(pan);
        tan = Organization.normalizeOptionalCode(tan);
    }
}
