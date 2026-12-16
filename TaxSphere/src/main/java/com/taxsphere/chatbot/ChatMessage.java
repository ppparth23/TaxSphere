package com.taxsphere.chatbot;

import jakarta.persistence.*;
import java.time.Instant;

/**
 * Persists multi-turn conversation history per authenticated user and session.
 */
@Entity
@Table(name = "chatbot_messages", indexes = {
    @Index(name = "idx_chat_user_session", columnList = "user_id, session_id, created_at")
})
public class ChatMessage {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @Column(nullable = false, length = 80)
    private String userId;

    @Column(nullable = false, length = 80)
    private String sessionId;

    @Column(nullable = false, length = 20)
    private String role; // USER or ASSISTANT

    @Column(nullable = false, length = 4000)
    private String content;

    @Column(length = 40)
    private String engine; // SPRING_AI_OLLAMA or OFFLINE_RAG_FALLBACK

    @Column(nullable = false, updatable = false)
    private Instant createdAt = Instant.now();

    public ChatMessage() {}

    public ChatMessage(String userId, String sessionId, String role, String content, String engine) {
        this.userId = userId;
        this.sessionId = sessionId;
        this.role = role;
        this.content = content;
        this.engine = engine;
    }

    public Long getId() { return id; }
    public String getUserId() { return userId; }
    public void setUserId(String userId) { this.userId = userId; }
    public String getSessionId() { return sessionId; }
    public void setSessionId(String sessionId) { this.sessionId = sessionId; }
    public String getRole() { return role; }
    public void setRole(String role) { this.role = role; }
    public String getContent() { return content; }
    public void setContent(String content) { this.content = content; }
    public String getEngine() { return engine; }
    public void setEngine(String engine) { this.engine = engine; }
    public Instant getCreatedAt() { return createdAt; }
}
