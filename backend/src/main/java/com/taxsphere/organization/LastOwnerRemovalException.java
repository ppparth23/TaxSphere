package com.taxsphere.organization;

/**
 * Thrown when attempting to remove the last remaining active OWNER of an organization.
 */
public class LastOwnerRemovalException extends RuntimeException {

    public LastOwnerRemovalException(String message) {
        super(message);
    }
}
