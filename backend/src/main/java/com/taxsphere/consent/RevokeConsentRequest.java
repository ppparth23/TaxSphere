package com.taxsphere.consent;

import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Size;

public record RevokeConsentRequest(
        @NotNull(message = "Consent purpose is required.")
        ConsentPurpose purpose,

        @Size(max = 500, message = "Revocation reason must not exceed 500 characters.")
        String reason
) {
}
