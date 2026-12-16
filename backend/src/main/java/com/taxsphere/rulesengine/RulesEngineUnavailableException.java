package com.taxsphere.rulesengine;

public class RulesEngineUnavailableException extends RuntimeException {
    public RulesEngineUnavailableException(String message) {
        super(message);
    }

    public RulesEngineUnavailableException(String message, Throwable cause) {
        super(message, cause);
    }
}
