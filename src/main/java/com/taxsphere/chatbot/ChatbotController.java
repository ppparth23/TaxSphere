package com.taxsphere.chatbot;

import jakarta.validation.Valid;
import org.springframework.http.ResponseEntity;
import org.springframework.security.core.Authentication;
import org.springframework.web.bind.annotation.*;

import java.util.List;
import java.util.Map;

@RestController
@RequestMapping("/api/v1/chat")
public class ChatbotController {

    private final ChatbotService chatbotService;

    public ChatbotController(ChatbotService chatbotService) {
        this.chatbotService = chatbotService;
    }

    @PostMapping
    public ResponseEntity<ChatResponse> sendMessage(
            @RequestBody @Valid ChatRequest request,
            Authentication auth) {
        return ResponseEntity.ok(chatbotService.chat(auth, request));
    }

    @GetMapping("/history/{sessionId}")
    public ResponseEntity<List<ChatMessage>> getSessionHistory(
            @PathVariable String sessionId,
            Authentication auth) {
        return ResponseEntity.ok(chatbotService.getHistory(auth, sessionId));
    }

    @DeleteMapping("/history/{sessionId}")
    public ResponseEntity<Map<String, String>> clearSessionHistory(
            @PathVariable String sessionId,
            Authentication auth) {
        chatbotService.clearHistory(auth, sessionId);
        return ResponseEntity.ok(Map.of("status", "CLEARED", "sessionId", sessionId));
    }

    @GetMapping("/status")
    public ResponseEntity<Map<String, Object>> status() {
        return ResponseEntity.ok(chatbotService.getStatus());
    }
}
