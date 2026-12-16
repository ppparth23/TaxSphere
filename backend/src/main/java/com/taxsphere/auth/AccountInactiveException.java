package com.taxsphere.auth;

/**
 * Thrown when a user account is disabled or locked.
 */
public class AccountInactiveException extends RuntimeException {

    public AccountInactiveException(String message) {
        super(message);
    }
}
