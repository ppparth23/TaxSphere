package com.taxsphere.error;

import java.time.Instant;
import java.util.List;

/**
 * Consistent global error response payload across all backend endpoints.
 */
public record ApiErrorResponse(
        Instant timestamp,
        int status,
        String error,
        String message,
        String path,
        List<FieldValidationError> details
) {
    public record FieldValidationError(String field, String message) {
    }
}
