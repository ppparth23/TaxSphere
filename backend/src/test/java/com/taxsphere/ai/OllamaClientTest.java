package com.taxsphere.ai;

import com.fasterxml.jackson.databind.ObjectMapper;
import com.sun.net.httpserver.HttpServer;
import org.junit.jupiter.api.AfterEach;
import org.junit.jupiter.api.Test;

import java.io.IOException;
import java.io.OutputStream;
import java.net.InetSocketAddress;
import java.nio.charset.StandardCharsets;

import static org.assertj.core.api.Assertions.assertThat;

class OllamaClientTest {

    private final ObjectMapper objectMapper = new ObjectMapper();
    private HttpServer server;

    @AfterEach
    void tearDown() {
        if (server != null) {
            server.stop(0);
        }
    }

    @Test
    void returnsChatContentWhenLocalOllamaAndModelAreAvailable() throws Exception {
        server = HttpServer.create(new InetSocketAddress("127.0.0.1", 0), 0);
        server.createContext("/api/tags", exchange -> respondJson(exchange, 200,
                "{\"models\":[{\"name\":\"llama3.2:1b\"}]}"));
        server.createContext("/api/chat", exchange -> respondJson(exchange, 200,
                "{\"message\":{\"role\":\"assistant\",\"content\":\"New Regime saves Rs. 24,000.\"}}"));
        server.start();

        OllamaProperties props = new OllamaProperties();
        props.setBaseUrl("http://127.0.0.1:" + server.getAddress().getPort());
        props.setModel("llama3.2:1b");
        OllamaClient client = new OllamaClient(props, objectMapper);

        OllamaClient.ProbeResult probe = client.probe();
        assertThat(probe.reachable()).isTrue();
        assertThat(probe.modelInstalled()).isTrue();

        OllamaClient.ChatCompletionResult chat = client.chat("system", "question");
        assertThat(chat.succeeded()).isTrue();
        assertThat(chat.content()).isEqualTo("New Regime saves Rs. 24,000.");
    }

    @Test
    void detectsMissingModelAndHandlesReadTimeoutAndUnreachableServer() throws Exception {
        server = HttpServer.create(new InetSocketAddress("127.0.0.1", 0), 0);
        server.createContext("/api/tags", exchange -> respondJson(exchange, 200,
                "{\"models\":[{\"name\":\"other-model:3b\"}]}"));
        server.createContext("/api/chat", exchange -> {
            try {
                Thread.sleep(800);
            } catch (InterruptedException ignored) {
                Thread.currentThread().interrupt();
            }
            respondJson(exchange, 200, "{\"message\":{\"content\":\"late\"}}");
        });
        server.start();

        int port = server.getAddress().getPort();

        // Missing model
        OllamaProperties missingProps = new OllamaProperties();
        missingProps.setBaseUrl("http://127.0.0.1:" + port);
        missingProps.setModel("llama3.2:1b");
        OllamaClient missingClient = new OllamaClient(missingProps, objectMapper);
        assertThat(missingClient.probe().modelInstalled()).isFalse();
        assertThat(missingClient.chat("sys", "q").succeeded()).isFalse();

        // Read timeout
        OllamaProperties timeoutProps = new OllamaProperties();
        timeoutProps.setBaseUrl("http://127.0.0.1:" + port);
        timeoutProps.setModel("other-model:3b");
        timeoutProps.setConnectTimeoutMs(500);
        timeoutProps.setReadTimeoutMs(200);
        OllamaClient timeoutClient = new OllamaClient(timeoutProps, objectMapper);
        OllamaClient.ChatCompletionResult timeoutRes = timeoutClient.chat("sys", "q");
        assertThat(timeoutRes.succeeded()).isFalse();
        assertThat(timeoutRes.failureReason()).contains("timed out");

        // Unreachable server after stop
        server.stop(0);
        server = null;
        OllamaClient downClient = new OllamaClient(missingProps, objectMapper);
        OllamaClient.ProbeResult downProbe = downClient.probe();
        assertThat(downProbe.reachable()).isFalse();
        assertThat(downClient.chat("sys", "q").succeeded()).isFalse();
    }

    private static void respondJson(com.sun.net.httpserver.HttpExchange exchange, int status, String json) throws IOException {
        byte[] bytes = json.getBytes(StandardCharsets.UTF_8);
        exchange.getResponseHeaders().set("Content-Type", "application/json");
        exchange.sendResponseHeaders(status, bytes.length);
        try (OutputStream os = exchange.getResponseBody()) {
            os.write(bytes);
        }
    }
}
