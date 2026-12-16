package com.taxsphere.consent;

import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Size;

public record GrantConsentRequest(
        @NotNull(message = "Consent purpose is required.")
        ConsentPurpose purpose,

        @Size(max = 32, message = "Policy version must not exceed 32 characters.")
        String policyVersion,

        @Size(max = 500, message = "Note must not exceed 500 characters.")
        String note
) {
}
