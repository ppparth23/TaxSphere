package com.taxsphere.organization;

/**
 * Thrown when an organization unique identifier (such as GSTIN) conflicts with an existing organization.
 */
public class DuplicateOrganizationIdentifierException extends RuntimeException {

    public DuplicateOrganizationIdentifierException(String message) {
        super(message);
    }
}
