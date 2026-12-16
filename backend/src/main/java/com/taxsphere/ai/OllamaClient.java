package com.taxsphere.ai;

import com.fasterxml.jackson.databind.JsonNode;
import com.fasterxml.jackson.databind.ObjectMapper;
import org.springframework.boot.context.properties.EnableConfigurationProperties;
import org.springframework.stereotype.Component;

import java.net.URI;
import java.net.http.HttpClient;
import java.net.http.HttpRequest;
import java.net.http.HttpResponse;
import java.net.http.HttpTimeoutException;
import java.time.Duration;
import java.util.*;

/**
 * Bounded JDK {@link HttpClient} wrapper for a local Ollama server ({@code /api/tags}, {@code /api/chat}).
 * Never leaks prompt contents to logs and surfaces structured unavailable/timeout outcomes.
 */
@Component
@EnableConfigurationProperties(OllamaProperties.class)
public class OllamaClient {

    public record ProbeResult(boolean reachable, boolean modelInstalled, List<String> installedModels, String reason) {
    }

    public record ChatCompletionResult(boolean succeeded, String content, String failureReason) {
    }

    private final OllamaProperties properties;
    private final ObjectMapper objectMapper;

    public OllamaClient(OllamaProperties properties, ObjectMapper objectMapper) {
        this.properties = properties;
        this.objectMapper = objectMapper;
    }

    public ProbeResult probe() {
        if (!properties.isEnabled()) {
            return new ProbeResult(false, false, List.of(), "Local Ollama integration is disabled.");
        }
        String baseUrl = normalizeBaseUrl(properties.getBaseUrl());
        String modelName = properties.getModel();
        if (baseUrl == null || modelName == null || modelName.isBlank()) {
            return new ProbeResult(false, false, List.of(), "Ollama baseUrl or model is not configured.");
        }

        try {
            HttpClient client = newClient();
            HttpRequest request = HttpRequest.newBuilder()
                    .uri(URI.create(baseUrl + "/api/tags"))
                    .timeout(Duration.ofMillis(Math.max(200, properties.getConnectTimeoutMs())))
                    .GET()
                    .build();

            HttpResponse<String> response = client.send(request, HttpResponse.BodyHandlers.ofString());
            if (response.statusCode() != 200) {
                return new ProbeResult(false, false, List.of(),
                        "Ollama returned HTTP " + response.statusCode() + " from /api/tags.");
            }

            JsonNode root = objectMapper.readTree(response.body());
            List<String> models = new ArrayList<>();
            if (root.has("models") && root.get("models").isArray()) {
                for (JsonNode m : root.get("models")) {
                    if (m.has("name")) {
                        models.add(m.get("name").asText());
                    }
                }
            }

            boolean installed = models.stream().anyMatch(m ->
                    m.equalsIgnoreCase(modelName)
                            || m.equalsIgnoreCase(modelName + ":latest")
                            || m.toLowerCase(Locale.ROOT).startsWith(modelName.toLowerCase(Locale.ROOT) + ":"));

            if (!installed) {
                return new ProbeResult(true, false, List.copyOf(models),
                        "Configured model '" + modelName + "' is not pulled in local Ollama.");
            }
            return new ProbeResult(true, true, List.copyOf(models), null);
        } catch (HttpTimeoutException ex) {
            return new ProbeResult(false, false, List.of(),
                    "Timed out probing local Ollama at " + baseUrl + ".");
        } catch (InterruptedException ex) {
            Thread.currentThread().interrupt();
            return new ProbeResult(false, false, List.of(), "Interrupted while probing local Ollama.");
        } catch (Exception ex) {
            return new ProbeResult(false, false, List.of(),
                    "Local Ollama is unreachable at " + baseUrl + ".");
        }
    }

    public ChatCompletionResult chat(String systemPrompt, String userQuestion) {
        ProbeResult probe = probe();
        if (!probe.reachable() || !probe.modelInstalled()) {
            return new ChatCompletionResult(false, null, probe.reason());
        }

        String baseUrl = normalizeBaseUrl(properties.getBaseUrl());
        long readTimeout = Math.max(200, properties.getReadTimeoutMs());

        Map<String, Object> body = new LinkedHashMap<>();
        body.put("model", properties.getModel());
        body.put("stream", false);
        body.put("options", Map.of(
                "temperature", properties.getTemperature(),
                "num_predict", properties.getNumPredict()
        ));
        body.put("messages", List.of(
                Map.of("role", "system", "content", systemPrompt),
                Map.of("role", "user", "content", userQuestion)
        ));

        try {
            String json = objectMapper.writeValueAsString(body);
            HttpClient client = newClient();
            HttpRequest request = HttpRequest.newBuilder()
                    .uri(URI.create(baseUrl + "/api/chat"))
                    .header("Content-Type", "application/json")
                    .timeout(Duration.ofMillis(readTimeout))
                    .POST(HttpRequest.BodyPublishers.ofString(json))
                    .build();

            HttpResponse<String> response = client.send(request, HttpResponse.BodyHandlers.ofString());
            if (response.statusCode() != 200) {
                return new ChatCompletionResult(false, null,
                        "Ollama /api/chat returned HTTP " + response.statusCode() + ".");
            }

            JsonNode root = objectMapper.readTree(response.body());
            String content = root.path("message").path("content").asText("");
            if (content.isBlank()) {
                return new ChatCompletionResult(false, null, "Ollama returned an empty explanation.");
            }
            return new ChatCompletionResult(true, content.trim(), null);
        } catch (HttpTimeoutException ex) {
            return new ChatCompletionResult(false, null,
                    "Ollama explanation timed out after " + readTimeout + " ms.");
        } catch (InterruptedException ex) {
            Thread.currentThread().interrupt();
            return new ChatCompletionResult(false, null, "Interrupted while waiting for Ollama response.");
        } catch (Exception ex) {
            return new ChatCompletionResult(false, null, "Failed to invoke local Ollama.");
        }
    }

    private HttpClient newClient() {
        return HttpClient.newBuilder()
                .connectTimeout(Duration.ofMillis(Math.max(200, properties.getConnectTimeoutMs())))
                .build();
    }

    private static String normalizeBaseUrl(String raw) {
        if (raw == null || raw.isBlank()) {
            return null;
        }
        return raw.trim().replaceAll("/+$", "");
    }
}
