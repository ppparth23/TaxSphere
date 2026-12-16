package com.taxsphere.organization;

/**
 * Thrown when a requested target resource within an authorized scope does not exist.
 */
public class ResourceNotFoundException extends RuntimeException {

    public ResourceNotFoundException(String message) {
        super(message);
    }
}
