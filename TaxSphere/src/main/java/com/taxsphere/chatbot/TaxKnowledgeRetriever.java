package com.taxsphere.chatbot;

import jakarta.annotation.PostConstruct;
import org.springframework.core.io.Resource;
import org.springframework.core.io.support.PathMatchingResourcePatternResolver;
import org.springframework.stereotype.Component;

import java.nio.charset.StandardCharsets;
import java.util.*;
import java.util.regex.Pattern;

/**
 * Lightweight in-JVM RAG retriever over curated Indian tax knowledge files in classpath:/tax-docs/*.md.
 * Uses IDF-weighted lexical overlap so retrieval works reliably with zero external vector database setup.
 */
@Component
public class TaxKnowledgeRetriever {

    private static final Pattern NON_ALNUM = Pattern.compile("[^a-z0-9]+");
    private static final Set<String> STOP_WORDS = Set.of(
            "the", "is", "are", "was", "were", "a", "an", "and", "or", "to", "of", "in", "on", "for",
            "with", "what", "how", "does", "do", "can", "i", "my", "me", "if", "under", "about", "it",
            "be", "this", "that", "from", "by", "as", "at", "have", "has", "should", "tell"
    );

    public record KnowledgeChunk(String sourceFile, String heading, String text, Set<String> tokens) {}

    private final List<KnowledgeChunk> chunks = new ArrayList<>();
    private final Map<String, Double> idfScores = new HashMap<>();

    @PostConstruct
    public void loadKnowledgeBase() {
        try {
            PathMatchingResourcePatternResolver resolver = new PathMatchingResourcePatternResolver();
            Resource[] resources = resolver.getResources("classpath:tax-docs/*.md");
            for (Resource res : resources) {
                String filename = res.getFilename() != null ? res.getFilename() : "tax-doc.md";
                String content = new String(res.getInputStream().readAllBytes(), StandardCharsets.UTF_8);
                parseIntoChunks(filename, content);
            }
            computeIdf();
        } catch (Exception e) {
            throw new IllegalStateException("Failed to load TaxSphere RAG knowledge base", e);
        }
    }

    public List<KnowledgeChunk> retrieve(String query, int topK) {
        Set<String> queryTokens = tokenize(query);
        if (queryTokens.isEmpty() || chunks.isEmpty()) {
            return List.of();
        }

        List<Map.Entry<KnowledgeChunk, Double>> scored = new ArrayList<>();
        for (KnowledgeChunk chunk : chunks) {
            double score = 0.0;
            for (String token : queryTokens) {
                if (chunk.tokens().contains(token)) {
                    score += idfScores.getOrDefault(token, 1.0);
                }
            }
            if (score > 0.0) {
                scored.add(Map.entry(chunk, score));
            }
        }

        scored.sort((a, b) -> Double.compare(b.getValue(), a.getValue()));
        return scored.stream()
                .limit(topK)
                .map(Map.Entry::getKey)
                .toList();
    }

    public int getChunkCount() {
        return chunks.size();
    }

    private void parseIntoChunks(String filename, String markdown) {
        String normalized = markdown.replace("\r\n", "\n");
        String[] sections = normalized.split("(?m)(?=^##\\s+)", -1);
        for (String sec : sections) {
            String trimmed = sec.trim();
            if (trimmed.isEmpty() || !trimmed.startsWith("##")) {
                continue;
            }
            int newline = trimmed.indexOf('\n');
            String heading = newline > 0 ? trimmed.substring(2, newline).trim() : trimmed.substring(2).trim();
            String body = newline > 0 ? trimmed.substring(newline + 1).trim() : "";
            Set<String> tokens = tokenize(heading + " " + body);
            chunks.add(new KnowledgeChunk(filename, heading, body, tokens));
        }
    }

    private void computeIdf() {
        int totalDocs = Math.max(chunks.size(), 1);
        Map<String, Integer> docFreq = new HashMap<>();
        for (KnowledgeChunk chunk : chunks) {
            for (String token : chunk.tokens()) {
                docFreq.merge(token, 1, Integer::sum);
            }
        }
        for (Map.Entry<String, Integer> entry : docFreq.entrySet()) {
            double idf = Math.log((totalDocs + 1.0) / (entry.getValue() + 1.0)) + 1.0;
            idfScores.put(entry.getKey(), idf);
        }
    }

    private Set<String> tokenize(String text) {
        if (text == null || text.isBlank()) {
            return Set.of();
        }
        String[] parts = NON_ALNUM.split(text.toLowerCase());
        Set<String> tokens = new HashSet<>();
        for (String p : parts) {
            if (p.length() >= 2 && !STOP_WORDS.contains(p)) {
                tokens.add(p);
            }
        }
        return tokens;
    }
}
