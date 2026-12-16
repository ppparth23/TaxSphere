package com.taxsphere.chatbot;

import java.time.Instant;
import java.util.List;

public record ChatResponse(
        String sessionId,
        String reply,
        String engine,
        String model,
        List<String> sourcesUsed,
        boolean fallbackUsed,
        Instant timestamp
) {}
