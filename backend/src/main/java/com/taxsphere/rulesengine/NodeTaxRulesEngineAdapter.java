package com.taxsphere.rulesengine;

import com.fasterxml.jackson.databind.JsonNode;
import com.fasterxml.jackson.databind.ObjectMapper;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.boot.context.properties.EnableConfigurationProperties;
import org.springframework.stereotype.Component;

import java.io.ByteArrayOutputStream;
import java.io.IOException;
import java.io.InputStream;
import java.io.OutputStream;
import java.nio.charset.StandardCharsets;
import java.nio.file.Files;
import java.nio.file.Path;
import java.util.LinkedHashMap;
import java.util.Map;
import java.util.concurrent.CompletableFuture;
import java.util.concurrent.TimeUnit;

/**
 * Invokes the existing unmodified {@code TaxSphere/src/utils/indianTaxEngine.ts}
 * via a bounded stateless Node.js subprocess using stdin/stdout JSON.
 */
@Component
@EnableConfigurationProperties(RulesEngineProperties.class)
public class NodeTaxRulesEngineAdapter implements TaxRulesEngine {

    private static final Logger log = LoggerFactory.getLogger(NodeTaxRulesEngineAdapter.class);
    private static final int MAX_OUTPUT_BYTES = 1_048_576;
    private static final String DEFAULT_ADAPTER = "node-adapter/tax-engine-adapter.mjs";
    private static final String DEFAULT_ENGINE = "../TaxSphere/src/utils/indianTaxEngine.ts";
    private static final String DISCLAIMER =
            "Calculated via existing TaxSphere deterministic TypeScript engine; advisory output only, not verified tax-filing advice.";

    public static final Map<String, String> SUPPORTED_FINANCIAL_YEARS = Map.of(
            "FY 2025-26", "AY 2026-27",
            "FY 2024-25", "AY 2025-26",
            "FY 2023-24", "AY 2024-25"
    );

    private final RulesEngineProperties properties;
    private final ObjectMapper objectMapper;

    public NodeTaxRulesEngineAdapter(RulesEngineProperties properties, ObjectMapper objectMapper) {
        this.properties = properties;
        this.objectMapper = objectMapper;
    }

    @Override
    public CalculationEnvelope<EngineModels.IndividualEngineOutput> calculateIndividual(
            String financialYear,
            EngineModels.IndividualEngineInput input) {
        return execute("INDIVIDUAL_COMPARISON", financialYear, input, EngineModels.IndividualEngineOutput.class);
    }

    @Override
    public CalculationEnvelope<EngineModels.GigEngineOutput> calculateGig(
            String financialYear,
            EngineModels.GigEngineInput input) {
        return execute("GIG_SUMMARY", financialYear, input, EngineModels.GigEngineOutput.class);
    }

    @Override
    public CalculationEnvelope<EngineModels.CorporateEngineOutput> calculateCorporate(
            String financialYear,
            EngineModels.CorporateEngineInput input) {
        return execute("CORPORATE_SUMMARY", financialYear, input, EngineModels.CorporateEngineOutput.class);
    }

    private <T> CalculationEnvelope<T> execute(
            String operation,
            String financialYear,
            Object payload,
            Class<T> outputClass) {
        String normalizedFy = validateSupportedYear(financialYear);
        if (payload == null) {
            throw new IllegalArgumentException("Rules engine input payload is required.");
        }

        String executable = properties.getExecutable();
        if (executable == null || executable.isBlank()) {
            throw new RulesEngineUnavailableException("Node.js executable path is not configured.");
        }
        long timeoutMs = properties.getTimeoutMs();
        if (timeoutMs <= 0) {
            throw new RulesEngineUnavailableException("Rules engine timeout must be positive.");
        }

        Path adapterPath = resolveExistingFile(
                properties.getAdapterScript(),
                DEFAULT_ADAPTER,
                Path.of("backend", "node-adapter", "tax-engine-adapter.mjs"),
                "Node rules-engine adapter script"
        );
        Path enginePath = resolveExistingFile(
                properties.getEngineScript(),
                DEFAULT_ENGINE,
                Path.of("TaxSphere", "src", "utils", "indianTaxEngine.ts"),
                "TaxSphere deterministic TypeScript engine"
        );

        Map<String, Object> requestBody = new LinkedHashMap<>();
        requestBody.put("enginePath", enginePath.toString());
        requestBody.put("operation", operation);
        requestBody.put("financialYear", normalizedFy);
        requestBody.put("payload", payload);

        byte[] stdinBytes;
        try {
            stdinBytes = objectMapper.writeValueAsBytes(requestBody);
        } catch (IOException ex) {
            throw new IllegalArgumentException("Failed to serialize rules engine request payload.", ex);
        }

        long startedNanos = System.nanoTime();
        Process process;
        try {
            ProcessBuilder pb = new ProcessBuilder(executable.trim(), adapterPath.toString());
            pb.directory(adapterPath.getParent().toFile());
            process = pb.start();
        } catch (IOException ex) {
            throw new RulesEngineUnavailableException(
                    "Unable to launch local Node.js rules-engine adapter process.", ex);
        }

        try {
            CompletableFuture<byte[]> stdoutFuture = CompletableFuture.supplyAsync(() ->
                    readBoundedStream(process.getInputStream()));
            CompletableFuture<byte[]> stderrFuture = CompletableFuture.supplyAsync(() ->
                    readBoundedStream(process.getErrorStream()));

            try (OutputStream os = process.getOutputStream()) {
                os.write(stdinBytes);
                os.flush();
            }

            boolean finished = process.waitFor(timeoutMs, TimeUnit.MILLISECONDS);
            if (!finished) {
                process.destroyForcibly();
                process.waitFor(500, TimeUnit.MILLISECONDS);
                throw new RulesEngineUnavailableException(
                        "Deterministic rules engine timed out after " + timeoutMs + " ms.");
            }

            int exitCode = process.exitValue();
            String stdoutText = new String(stdoutFuture.get(1, TimeUnit.SECONDS), StandardCharsets.UTF_8).trim();
            stderrFuture.get(1, TimeUnit.SECONDS);

            if (stdoutText.isEmpty()) {
                throw new RulesEngineUnavailableException(
                        "Rules engine exited with code " + exitCode + " without output.");
            }

            JsonNode root = objectMapper.readTree(stdoutText);
            boolean ok = root.path("ok").asBoolean(false);
            if (!ok) {
                String code = root.path("code").asText("ENGINE_EXECUTION_FAILED");
                String message = root.path("message").asText("Rules engine execution failed.");
                if ("UNSUPPORTED_FINANCIAL_YEAR".equals(code)) {
                    throw new UnsupportedTaxYearException(message);
                }
                if ("INVALID_ENGINE_INPUT".equals(code)) {
                    throw new IllegalArgumentException(message);
                }
                throw new RulesEngineUnavailableException(message);
            }

            if (exitCode != 0) {
                throw new RulesEngineUnavailableException(
                        "Rules engine returned unexpected non-zero exit code " + exitCode + ".");
            }

            JsonNode metaNode = root.path("metadata");
            String resultFy = metaNode.path("financialYear").asText("");
            String resultAy = metaNode.path("assessmentYear").asText("");
            if (!normalizedFy.equals(resultFy) || resultAy.isBlank()) {
                throw new RulesEngineUnavailableException(
                        "Rules engine returned inconsistent year metadata.");
            }

            RuleMetadata metadata = new RuleMetadata(
                    metaNode.path("engine").asText("INDIAN_TAX_ENGINE_TS_NODE"),
                    metaNode.path("ruleVersion").asText("indianTaxEngine.ts@frontend-v1"),
                    resultFy,
                    resultAy,
                    "TaxSphere/src/utils/indianTaxEngine.ts",
                    DISCLAIMER
            );

            T output = objectMapper.treeToValue(root.path("result"), outputClass);
            long elapsedMs = TimeUnit.NANOSECONDS.toMillis(System.nanoTime() - startedNanos);
            log.info("Executed deterministic TS rules engine operation={} financialYear={} durationMs={}",
                    operation, normalizedFy, elapsedMs);
            return new CalculationEnvelope<>(metadata, output);
        } catch (UnsupportedTaxYearException | IllegalArgumentException | RulesEngineUnavailableException ex) {
            throw ex;
        } catch (InterruptedException ex) {
            Thread.currentThread().interrupt();
            process.destroyForcibly();
            throw new RulesEngineUnavailableException("Interrupted while waiting for rules engine.", ex);
        } catch (Exception ex) {
            throw new RulesEngineUnavailableException(
                    "Invalid response from local Node.js rules-engine adapter.", ex);
        }
    }

    private String validateSupportedYear(String financialYear) {
        String trimmed = financialYear != null ? financialYear.trim() : null;
        if (trimmed == null || !SUPPORTED_FINANCIAL_YEARS.containsKey(trimmed)) {
            throw new UnsupportedTaxYearException(
                    "Unsupported financialYear '" + financialYear
                            + "'. Supported values: FY 2023-24, FY 2024-25, FY 2025-26.");
        }
        return trimmed;
    }

    private Path resolveExistingFile(
            String configuredRaw,
            String defaultRaw,
            Path repoRootFallback,
            String label) {
        if (configuredRaw == null || configuredRaw.isBlank()) {
            throw new RulesEngineUnavailableException(label + " path is not configured.");
        }
        Path primary = Path.of(configuredRaw.trim()).toAbsolutePath().normalize();
        if (Files.isRegularFile(primary)) {
            return primary;
        }
        if (defaultRaw.equals(configuredRaw.trim())) {
            Path fallback = repoRootFallback.toAbsolutePath().normalize();
            if (Files.isRegularFile(fallback)) {
                return fallback;
            }
        }
        throw new RulesEngineUnavailableException(label + " was not found at configured path.");
    }

    private static byte[] readBoundedStream(InputStream in) {
        try (InputStream stream = in; ByteArrayOutputStream out = new ByteArrayOutputStream()) {
            byte[] buf = new byte[4096];
            int read;
            int total = 0;
            while ((read = stream.read(buf)) != -1) {
                if (total < MAX_OUTPUT_BYTES) {
                    int toWrite = Math.min(read, MAX_OUTPUT_BYTES - total);
                    out.write(buf, 0, toWrite);
                    total += toWrite;
                }
            }
            return out.toByteArray();
        } catch (IOException ex) {
            return new byte[0];
        }
    }
}
