package com.taxsphere.rulesengine;

public class UnsupportedTaxYearException extends RuntimeException {
    public UnsupportedTaxYearException(String message) {
        super(message);
    }
}
