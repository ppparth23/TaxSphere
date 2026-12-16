package com.taxsphere.organization;

/**
 * Thrown when attempting to add a user who already holds an active membership in the organization.
 */
public class DuplicateMembershipException extends RuntimeException {

    public DuplicateMembershipException(String message) {
        super(message);
    }
}
