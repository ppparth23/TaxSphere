package com.taxsphere.consent;

/**
 * Thrown when a protected processing operation lacks active consent for the required purpose.
 */
public class ConsentRequiredException extends RuntimeException {

    private final ConsentPurpose purpose;
    private final ConsentScope scope;

    public ConsentRequiredException(ConsentScope scope, ConsentPurpose purpose) {
        super("Active " + scope + " consent is required for purpose " + purpose + ".");
        this.scope = scope;
        this.purpose = purpose;
    }

    public ConsentPurpose getPurpose() {
        return purpose;
    }

    public ConsentScope getScope() {
        return scope;
    }
}
