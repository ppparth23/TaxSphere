package com.taxsphere.security;

import com.taxsphere.user.UserAccount;
import io.jsonwebtoken.Claims;
import io.jsonwebtoken.Jwts;
import io.jsonwebtoken.security.Keys;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.stereotype.Service;

import javax.crypto.SecretKey;
import java.nio.charset.StandardCharsets;
import java.time.Clock;
import java.time.Instant;
import java.util.Date;
import java.util.Locale;
import java.util.Set;
import java.util.UUID;

/**
 * Issues and verifies short-lived HMAC-SHA256 signed JWT access tokens.
 * Fails fast on startup if {@code JWT_SECRET} is missing, weak, or a known placeholder.
 */
@Service
public class JwtService {

    private static final int MIN_SECRET_BYTES = 32;
    private static final int MIN_DISTINCT_CHARS = 8;
    private static final long MIN_EXPIRATION_SECONDS = 60;
    private static final long MAX_EXPIRATION_SECONDS = 86_400;
    private static final Set<String> FORBIDDEN_PLACEHOLDERS = Set.of(
            "changeme",
            "change-me",
            "change_me",
            "secret",
            "jwt-secret",
            "dev-secret",
            "default-secret",
            "my-secret-key"
    );

    private final SecretKey signingKey;
    private final long expirationSeconds;
    private final String issuer;
    private final Clock clock;

    @Autowired
    public JwtService(JwtProperties properties) {
        this(properties, Clock.systemUTC());
    }

    JwtService(JwtProperties properties, Clock clock) {
        this.signingKey = validateAndBuildKey(properties.getSecret());
        this.expirationSeconds = validateExpiration(properties.getExpirationSeconds());
        this.issuer = validateIssuer(properties.getIssuer());
        this.clock = clock;
    }

    public IssuedToken issueToken(UserAccount user) {
        Instant issuedAt = clock.instant();
        Instant expiresAt = issuedAt.plusSeconds(expirationSeconds);

        String token = Jwts.builder()
                .id(UUID.randomUUID().toString())
                .issuer(issuer)
                .subject(user.getId().toString())
                .claim("email", user.getEmail())
                .issuedAt(Date.from(issuedAt))
                .expiration(Date.from(expiresAt))
                .signWith(signingKey, Jwts.SIG.HS256)
                .compact();

        return new IssuedToken(token, expirationSeconds, expiresAt);
    }

    public AuthenticatedUser parseAndVerify(String token) {
        Claims claims = Jwts.parser()
                .verifyWith(signingKey)
                .requireIssuer(issuer)
                .clock(() -> Date.from(clock.instant()))
                .build()
                .parseSignedClaims(token)
                .getPayload();

        String subject = claims.getSubject();
        String email = claims.get("email", String.class);
        if (subject == null || subject.isBlank() || email == null || email.isBlank()) {
            throw new IllegalArgumentException("Token missing required identity claims.");
        }
        return new AuthenticatedUser(UUID.fromString(subject), email);
    }

    private static SecretKey validateAndBuildKey(String rawSecret) {
        if (rawSecret == null || rawSecret.isBlank()) {
            throw new IllegalStateException(
                    "JWT_SECRET environment variable is missing or blank. Provide a strong random secret of at least 32 bytes."
            );
        }
        String trimmed = rawSecret.trim();
        String lower = trimmed.toLowerCase(Locale.ROOT);
        if (FORBIDDEN_PLACEHOLDERS.contains(lower) || lower.contains("change_me") || lower.contains("changeme")) {
            throw new IllegalStateException(
                    "JWT_SECRET uses an insecure placeholder value. Configure a strong random secret."
            );
        }
        byte[] secretBytes = trimmed.getBytes(StandardCharsets.UTF_8);
        if (secretBytes.length < MIN_SECRET_BYTES) {
            throw new IllegalStateException(
                    "JWT_SECRET is too weak: must be at least 32 UTF-8 bytes (256 bits) for HS256 signing."
            );
        }
        long distinctChars = trimmed.chars().distinct().count();
        if (distinctChars < MIN_DISTINCT_CHARS) {
            throw new IllegalStateException(
                    "JWT_SECRET lacks entropy: provide a secret with at least 8 distinct characters."
            );
        }
        return Keys.hmacShaKeyFor(secretBytes);
    }

    private static long validateExpiration(long seconds) {
        if (seconds < MIN_EXPIRATION_SECONDS || seconds > MAX_EXPIRATION_SECONDS) {
            throw new IllegalStateException(
                    "taxsphere.security.jwt.expiration-seconds must be between 60 and 86400 seconds."
            );
        }
        return seconds;
    }

    private static String validateIssuer(String issuer) {
        if (issuer == null || issuer.isBlank()) {
            throw new IllegalStateException("taxsphere.security.jwt.issuer must not be blank.");
        }
        return issuer.trim();
    }

    public record IssuedToken(String accessToken, long expiresInSeconds, Instant expiresAt) {
        @Override
        public String toString() {
            return "IssuedToken{accessToken='[REDACTED]', expiresInSeconds=" + expiresInSeconds + ", expiresAt=" + expiresAt + "}";
        }
    }
}
