package com.taxsphere.gig;

import org.springframework.beans.factory.annotation.Value;
import org.springframework.stereotype.Component;

import javax.crypto.Mac;
import javax.crypto.spec.SecretKeySpec;
import java.nio.charset.StandardCharsets;
import java.security.MessageDigest;
import java.time.Instant;
import java.util.HexFormat;

@Component
public class HmacSignatureVerifier {

    private final String secret;
    private final long maxReplayAgeSeconds;

    public HmacSignatureVerifier(
            @Value("${taxsphere.webhook.hmac-secret}") String secret,
            @Value("${taxsphere.webhook.max-replay-age-seconds:300}") long maxReplayAgeSeconds) {
        this.secret = secret;
        this.maxReplayAgeSeconds = maxReplayAgeSeconds;
    }

    public boolean isValid(String rawPayload, String providedSignature) {
        if (providedSignature == null || providedSignature.isBlank()) {
            return false;
        }
        String expected = computeHmacSha256(rawPayload);
        return MessageDigest.isEqual(
                expected.getBytes(StandardCharsets.UTF_8),
                providedSignature.trim().toLowerCase().getBytes(StandardCharsets.UTF_8)
        );
    }

    public boolean isTimestampFresh(String timestampHeader) {
        if (timestampHeader == null || timestampHeader.isBlank()) {
            return true; // Optional for backwards compatibility; enforced whenever supplied
        }
        try {
            long epochSeconds = Long.parseLong(timestampHeader.trim());
            long skew = Math.abs(Instant.now().getEpochSecond() - epochSeconds);
            return skew <= maxReplayAgeSeconds;
        } catch (NumberFormatException ex) {
            return false;
        }
    }

    public String computeHmacSha256(String data) {
        try {
            Mac mac = Mac.getInstance("HmacSHA256");
            mac.init(new SecretKeySpec(secret.getBytes(StandardCharsets.UTF_8), "HmacSHA256"));
            byte[] rawHmac = mac.doFinal(data.getBytes(StandardCharsets.UTF_8));
            return HexFormat.of().formatHex(rawHmac);
        } catch (Exception e) {
            throw new IllegalStateException("Failed to compute HMAC-SHA256", e);
        }
    }
}
