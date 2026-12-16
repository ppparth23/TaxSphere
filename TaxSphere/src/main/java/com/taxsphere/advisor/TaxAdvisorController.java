package com.taxsphere.advisor;

import com.taxsphere.chatbot.ChatRequest;
import com.taxsphere.chatbot.ChatResponse;
import com.taxsphere.chatbot.ChatbotService;
import com.taxsphere.platform.AccessBoundaryService;
import jakarta.validation.Valid;
import org.springframework.http.ResponseEntity;
import org.springframework.security.core.Authentication;
import org.springframework.web.bind.annotation.*;

import java.util.LinkedHashMap;
import java.util.Map;

@RestController
@RequestMapping("/api/v1/advisor")
public class TaxAdvisorController {

    private final TaxAdvisorService taxAdvisorService;
    private final ChatbotService chatbotService;
    private final AccessBoundaryService accessBoundary;

    public TaxAdvisorController(
            TaxAdvisorService taxAdvisorService,
            ChatbotService chatbotService,
            AccessBoundaryService accessBoundary) {
        this.taxAdvisorService = taxAdvisorService;
        this.chatbotService = chatbotService;
        this.accessBoundary = accessBoundary;
    }

    @PostMapping("/compare-regimes")
    public ResponseEntity<RegimeComparisonResponse> compareRegimes(
            @RequestBody @Valid TaxProfileRequest request,
            Authentication auth) {
        String userId = accessBoundary.resolveTenantId(auth);
        return ResponseEntity.ok(taxAdvisorService.compareAndSaveProfile(userId, request));
    }

    @GetMapping("/profile/me")
    public ResponseEntity<?> getMyProfile(Authentication auth) {
        String userId = accessBoundary.resolveTenantId(auth);
        return taxAdvisorService.getSavedProfile(userId)
                .<ResponseEntity<?>>map(ResponseEntity::ok)
                .orElseGet(() -> ResponseEntity.status(404).body(Map.of("message", "No saved tax profile found for " + userId)));
    }

    @PostMapping("/ask")
    public ResponseEntity<Map<String, Object>> askTaxQuestion(
            @RequestBody Map<String, String> payload,
            Authentication auth) {
        String question = payload.getOrDefault("question", "").trim();
        if (question.isEmpty()) {
            throw new IllegalArgumentException("Field 'question' must not be blank.");
        }
        String sessionId = payload.getOrDefault("sessionId", "advisor-default");
        ChatResponse chatResp = chatbotService.chat(auth, new ChatRequest(question, sessionId));

        Map<String, Object> result = new LinkedHashMap<>();
        result.put("question", question);
        result.put("answer", chatResp.reply());
        result.put("sessionId", chatResp.sessionId());
        result.put("engine", chatResp.engine());
        result.put("model", chatResp.model());
        result.put("sourcesUsed", chatResp.sourcesUsed());
        result.put("fallbackUsed", chatResp.fallbackUsed());
        return ResponseEntity.ok(result);
    }
}
