package com.taxsphere.security;

import com.taxsphere.user.UserAccount;
import io.jsonwebtoken.ExpiredJwtException;
import io.jsonwebtoken.JwtException;
import org.junit.jupiter.api.Test;

import java.time.Clock;
import java.time.Instant;
import java.time.ZoneOffset;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;

class JwtServiceTest {

    private static final String STRONG_SECRET =
            "test-only-hmac-sha256-key-with-sufficient-length-and-entropy-0123456789";

    @Test
    void failsClearlyWhenSecretIsMissingOrWeak() {
        JwtProperties blank = new JwtProperties();
        blank.setSecret("   ");
        assertThatThrownBy(() -> new JwtService(blank))
                .isInstanceOf(IllegalStateException.class)
                .hasMessageContaining("JWT_SECRET");

        JwtProperties placeholder = new JwtProperties();
        placeholder.setSecret("change_me_to_something_longer_than_32_bytes");
        assertThatThrownBy(() -> new JwtService(placeholder))
                .isInstanceOf(IllegalStateException.class)
                .hasMessageContaining("placeholder");

        JwtProperties tooShort = new JwtProperties();
        tooShort.setSecret("short-key-123");
        assertThatThrownBy(() -> new JwtService(tooShort))
                .isInstanceOf(IllegalStateException.class)
                .hasMessageContaining("32 UTF-8 bytes");

        JwtProperties lowEntropy = new JwtProperties();
        lowEntropy.setSecret("aaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaa");
        assertThatThrownBy(() -> new JwtService(lowEntropy))
                .isInstanceOf(IllegalStateException.class)
                .hasMessageContaining("entropy");
    }

    @Test
    void issuesAndVerifiesShortLivedTokenAndRejectsExpiredOrTamperedTokens() {
        Instant t0 = Instant.parse("2026-12-16T10:00:00Z");
        JwtProperties props = new JwtProperties();
        props.setSecret(STRONG_SECRET);
        props.setExpirationSeconds(900);
        props.setIssuer("taxsphere-backend");

        JwtService issuingService = new JwtService(props, Clock.fixed(t0, ZoneOffset.UTC));
        UserAccount user = new UserAccount("User@Example.com", "hashed", "Test User");
        user.getId(); // assigned in constructor

        JwtService.IssuedToken issued = issuingService.issueToken(user);
        assertThat(issued.expiresInSeconds()).isEqualTo(900);
        assertThat(issued.expiresAt()).isEqualTo(t0.plusSeconds(900));
        assertThat(issued.toString()).doesNotContain(issued.accessToken());

        AuthenticatedUser verified = issuingService.parseAndVerify(issued.accessToken());
        assertThat(verified.userId()).isEqualTo(user.getId());
        assertThat(verified.email()).isEqualTo("user@example.com");

        String tampered = issued.accessToken().substring(0, issued.accessToken().length() - 2) + "xx";
        assertThatThrownBy(() -> issuingService.parseAndVerify(tampered))
                .isInstanceOf(JwtException.class);

        JwtService laterService = new JwtService(props, Clock.fixed(t0.plusSeconds(901), ZoneOffset.UTC));
        assertThatThrownBy(() -> laterService.parseAndVerify(issued.accessToken()))
                .isInstanceOf(ExpiredJwtException.class);
    }
}
