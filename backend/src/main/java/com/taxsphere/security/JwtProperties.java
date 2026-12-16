package com.taxsphere.security;

import org.springframework.boot.context.properties.ConfigurationProperties;

/**
 * Externalized JWT configuration properties.
 */
@ConfigurationProperties(prefix = "taxsphere.security.jwt")
public class JwtProperties {

    private String secret;
    private long expirationSeconds = 900;
    private String issuer = "taxsphere-backend";

    public String getSecret() {
        return secret;
    }

    public void setSecret(String secret) {
        this.secret = secret;
    }

    public long getExpirationSeconds() {
        return expirationSeconds;
    }

    public void setExpirationSeconds(long expirationSeconds) {
        this.expirationSeconds = expirationSeconds;
    }

    public String getIssuer() {
        return issuer;
    }

    public void setIssuer(String issuer) {
        this.issuer = issuer;
    }

    @Override
    public String toString() {
        return "JwtProperties{secret='[REDACTED]', expirationSeconds=" + expirationSeconds + ", issuer='" + issuer + "'}";
    }
}
