package com.taxsphere.chatbot;

import com.fasterxml.jackson.databind.JsonNode;
import com.fasterxml.jackson.databind.ObjectMapper;
import com.taxsphere.advisor.TaxAdvisorService;
import com.taxsphere.advisor.TaxProfile;
import com.taxsphere.corporate.AuditReportResponse;
import com.taxsphere.corporate.CorporateReconciliationService;
import com.taxsphere.gig.GigAutopilotService;
import com.taxsphere.platform.AccessBoundaryService;
import com.taxsphere.platform.PlatformAlert;
import com.taxsphere.platform.PlatformAlertService;
import com.taxsphere.platform.TaxRuleConfig;
import com.taxsphere.platform.TaxRuleRepository;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.ai.chat.client.ChatClient;
import org.springframework.ai.chat.messages.AssistantMessage;
import org.springframework.ai.chat.messages.Message;
import org.springframework.ai.chat.messages.UserMessage;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.security.core.Authentication;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.net.URI;
import java.net.http.HttpClient;
import java.net.http.HttpRequest;
import java.net.http.HttpResponse;
import java.time.Duration;
import java.time.Instant;
import java.util.*;

/**
 * TaxSphere NLP Chatbot (Option B: Spring AI + Local Ollama + In-JVM Indian Tax RAG + Live Tenant Context).
 * Runs 100% offline with zero API keys, and falls back gracefully to grounded offline RAG if Ollama is stopped.
 */
@Service
public class ChatbotService {

    private static final Logger log = LoggerFactory.getLogger(ChatbotService.class);
    private static final int MAX_HISTORY_MESSAGES = 6;

    private final ChatClient chatClient;
    private final ChatMessageRepository messageRepository;
    private final TaxKnowledgeRetriever knowledgeRetriever;
    private final TaxAdvisorService advisorService;
    private final GigAutopilotService gigService;
    private final CorporateReconciliationService corporateService;
    private final PlatformAlertService alertService;
    private final TaxRuleRepository taxRuleRepository;
    private final AccessBoundaryService accessBoundary;
    private final ObjectMapper objectMapper;
    private final HttpClient probeClient;
    private final String ollamaBaseUrl;
    private final String modelName;
    private final boolean toolCallingEnabled;

    public ChatbotService(
            ChatClient.Builder chatClientBuilder,
            ChatMessageRepository messageRepository,
            TaxKnowledgeRetriever knowledgeRetriever,
            TaxAdvisorService advisorService,
            GigAutopilotService gigService,
            CorporateReconciliationService corporateService,
            PlatformAlertService alertService,
            TaxRuleRepository taxRuleRepository,
            AccessBoundaryService accessBoundary,
            ObjectMapper objectMapper,
            @Value("${spring.ai.ollama.base-url:http://localhost:11434}") String ollamaBaseUrl,
            @Value("${spring.ai.ollama.chat.options.model:llama3.2:1b}") String modelName,
            @Value("${taxsphere.chatbot.enable-tool-calling:false}") boolean toolCallingEnabled) {
        this.chatClient = chatClientBuilder.build();
        this.messageRepository = messageRepository;
        this.knowledgeRetriever = knowledgeRetriever;
        this.advisorService = advisorService;
        this.gigService = gigService;
        this.corporateService = corporateService;
        this.alertService = alertService;
        this.taxRuleRepository = taxRuleRepository;
        this.accessBoundary = accessBoundary;
        this.objectMapper = objectMapper;
        this.ollamaBaseUrl = ollamaBaseUrl.replaceAll("/+$", "");
        this.modelName = modelName;
        this.toolCallingEnabled = toolCallingEnabled;
        this.probeClient = HttpClient.newBuilder()
                .connectTimeout(Duration.ofMillis(1200))
                .build();
    }

    public record OllamaProbe(boolean reachable, boolean modelInstalled, List<String> installedModels) {}

    public OllamaProbe probeOllama() {
        try {
            HttpRequest req = HttpRequest.newBuilder()
                    .uri(URI.create(ollamaBaseUrl + "/api/tags"))
                    .timeout(Duration.ofMillis(1500))
                    .GET()
                    .build();
            HttpResponse<String> resp = probeClient.send(req, HttpResponse.BodyHandlers.ofString());
            if (resp.statusCode() != 200) {
                return new OllamaProbe(false, false, List.of());
            }
            JsonNode root = objectMapper.readTree(resp.body());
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
                            || m.toLowerCase().startsWith(modelName.toLowerCase() + ":"));
            return new OllamaProbe(true, installed, models);
        } catch (Exception ex) {
            return new OllamaProbe(false, false, List.of());
        }
    }

    public Map<String, Object> getStatus() {
        OllamaProbe probe = probeOllama();
        String mode = (probe.reachable() && probe.modelInstalled()) ? "LIVE_OLLAMA" : "OFFLINE_RAG_FALLBACK";
        Map<String, Object> status = new LinkedHashMap<>();
        status.put("mode", mode);
        status.put("provider", "OLLAMA_LOCAL");
        status.put("ollamaBaseUrl", ollamaBaseUrl);
        status.put("model", modelName);
        status.put("ollamaReachable", probe.reachable());
        status.put("modelInstalled", probe.modelInstalled());
        status.put("installedModels", probe.installedModels());
        status.put("ragKnowledgeChunksLoaded", knowledgeRetriever.getChunkCount());
        status.put("liveContextGroundingEnabled", true);
        status.put("toolCallingEnabled", toolCallingEnabled);
        return status;
    }

    @Transactional
    public ChatResponse chat(Authentication auth, ChatRequest request) {
        String tenantId = accessBoundary.resolveTenantId(auth);
        String role = accessBoundary.resolvePrimaryRole(auth);
        String sessionId = (request.sessionId() != null && !request.sessionId().isBlank())
                ? request.sessionId().trim()
                : "session-" + UUID.randomUUID().toString().substring(0, 8);
        String userText = request.message().trim();

        // 1. Retrieve grounded Indian tax passages (RAG)
        List<TaxKnowledgeRetriever.KnowledgeChunk> retrieved = knowledgeRetriever.retrieve(userText, 2);
        List<String> sourcesUsed = new ArrayList<>(retrieved.stream()
                .map(c -> c.sourceFile() + " -> " + c.heading())
                .distinct()
                .toList());

        // 2. Build live tenant-scoped DB snapshot so even lightweight 1B models answer accurately
        String liveTenantSnapshot = buildLiveTenantContext(tenantId, role, sourcesUsed);

        // 3. Load recent conversation history BEFORE saving current turn
        List<ChatMessage> prior = messageRepository.findByUserIdAndSessionIdOrderByCreatedAtAsc(tenantId, sessionId);
        List<Message> historyMessages = buildHistoryMessages(prior);

        // 4. Persist incoming user turn
        messageRepository.save(new ChatMessage(tenantId, sessionId, "USER", userText, "USER_INPUT"));

        String reply;
        String engine;
        boolean fallbackUsed;

        OllamaProbe probe = probeOllama();
        if (probe.reachable() && probe.modelInstalled()) {
            try {
                String systemPrompt = buildSystemPrompt(tenantId, role, liveTenantSnapshot, retrieved);
                String generated = invokeOllama(systemPrompt, historyMessages, userText, tenantId, role);

                if (generated == null || generated.isBlank()) {
                    throw new IllegalStateException("Empty response returned by Ollama");
                }
                reply = generated.trim();
                engine = "SPRING_AI_OLLAMA";
                fallbackUsed = false;
            } catch (Exception ex) {
                log.warn("Local Ollama call failed ({}); falling back to offline RAG + rules.", ex.getMessage());
                reply = buildOfflineFallbackReply(tenantId, userText, retrieved,
                        "Ollama error: " + ex.getMessage());
                engine = "OFFLINE_RAG_FALLBACK";
                fallbackUsed = true;
            }
        } else {
            String reason = !probe.reachable()
                    ? "Ollama is not running at " + ollamaBaseUrl + ". Start Ollama (`ollama serve`) for live local LLM answers."
                    : "Model '" + modelName + "' is not pulled yet. Run `ollama pull " + modelName + "` in Command Prompt.";
            reply = buildOfflineFallbackReply(tenantId, userText, retrieved, reason);
            engine = "OFFLINE_RAG_FALLBACK";
            fallbackUsed = true;
        }

        // 5. Persist assistant reply
        messageRepository.save(new ChatMessage(tenantId, sessionId, "ASSISTANT", reply, engine));

        return new ChatResponse(
                sessionId,
                reply,
                engine,
                !fallbackUsed ? modelName : "taxsphere-local-rag-v1",
                sourcesUsed,
                fallbackUsed,
                Instant.now()
        );
    }

    private String invokeOllama(
            String systemPrompt,
            List<Message> historyMessages,
            String userText,
            String tenantId,
            String role) {
        if (toolCallingEnabled) {
            try {
                TaxSphereUserTools userTools = new TaxSphereUserTools(
                        tenantId, role, advisorService, gigService,
                        corporateService, alertService, taxRuleRepository, objectMapper
                );
                return chatClient.prompt()
                        .system(systemPrompt)
                        .messages(historyMessages)
                        .user(userText)
                        .tools(userTools)
                        .call()
                        .content();
            } catch (Exception toolEx) {
                log.info("Model {} could not execute tool calling ({}); retrying with pre-injected live context.",
                        modelName, toolEx.getMessage());
            }
        }
        return chatClient.prompt()
                .system(systemPrompt)
                .messages(historyMessages)
                .user(userText)
                .call()
                .content();
    }

    @Transactional(readOnly = true)
    public List<ChatMessage> getHistory(Authentication auth, String sessionId) {
        String tenantId = accessBoundary.resolveTenantId(auth);
        return messageRepository.findByUserIdAndSessionIdOrderByCreatedAtAsc(tenantId, sessionId);
    }

    @Transactional
    public void clearHistory(Authentication auth, String sessionId) {
        String tenantId = accessBoundary.resolveTenantId(auth);
        messageRepository.deleteByUserIdAndSessionId(tenantId, sessionId);
    }

    private String buildLiveTenantContext(String tenantId, String role, List<String> sourcesUsed) {
        StringBuilder ctx = new StringBuilder();
        TaxRuleConfig rules = taxRuleRepository.findFirstByActiveTrueOrderByAssessmentYearDesc()
                .orElseGet(TaxRuleConfig::defaultRules);
        ctx.append("Active Tax Rules (").append(rules.getAssessmentYear()).append("): ")
           .append("Old Std Deduction=Rs.").append(rules.getOldRegimeStandardDeduction())
           .append(", New Std Deduction=Rs.").append(rules.getNewRegimeStandardDeduction())
           .append(", 80C Limit=Rs.").append(rules.getSection80CLimit())
           .append(", 80D Limit=Rs.").append(rules.getSection80DLimit())
           .append(" (Senior Rs.").append(rules.getSection80DSeniorLimit()).append(")")
           .append(", New Regime 87A Rebate Limit=Rs.").append(rules.getNewRegimeRebateLimit())
           .append(".\n");

        if ("ADVISOR".equalsIgnoreCase(role) || "ADMIN".equalsIgnoreCase(role)) {
            Optional<TaxProfile> profileOpt = advisorService.getSavedProfile(tenantId);
            if (profileOpt.isPresent()) {
                TaxProfile p = profileOpt.get();
                ctx.append("Saved TaxProfile for ").append(tenantId).append(": ")
                   .append("Salary=Rs.").append(p.getAnnualSalaryIncome())
                   .append(", Secondary=Rs.").append(p.getSecondaryIncome())
                   .append(", Age=").append(p.getAge())
                   .append(", Risk=").append(p.getRiskComfort())
                   .append(", 80C=Rs.").append(p.getSection80CInvestments())
                   .append(", 80D=Rs.").append(p.getSection80DHealthInsurance())
                   .append(", HRA=Rs.").append(p.getHraExemption())
                   .append(", LastRecommendedRegime=").append(p.getLastRecommendedRegime()).append(".\n");
                sourcesUsed.add("LIVE_DB -> advisor_tax_profiles (" + tenantId + ")");
            }
        }

        if ("GIG".equalsIgnoreCase(role) || "ADMIN".equalsIgnoreCase(role)) {
            String gigUser = "ADMIN".equalsIgnoreCase(role) ? "gig-user-01" : tenantId;
            Map<String, Object> wallet = gigService.getWalletSummary(gigUser, null);
            ctx.append("Live Gig Tax Wallet (").append(gigUser).append("): ")
               .append("MergedGrossIncome=Rs.").append(wallet.get("totalMergedGrossIncome"))
               .append(", ParkedTaxBalance=Rs.").append(wallet.get("parkedTaxBalance"))
               .append(", AdvanceTaxPaid=Rs.").append(wallet.get("totalAdvanceTaxPaid"))
               .append(", PayoutCount=").append(wallet.get("payoutCount"))
               .append(", PlatformBreakdown=").append(wallet.get("platformBreakdown")).append(".\n");
            sourcesUsed.add("LIVE_DB -> gig_tax_wallets (" + gigUser + ")");
        }

        if ("CORPORATE".equalsIgnoreCase(role) || "ADMIN".equalsIgnoreCase(role)) {
            String companyId = "ADMIN".equalsIgnoreCase(role) ? "ACME-IND" : tenantId;
            AuditReportResponse report = corporateService.generateAuditReport(companyId);
            List<PlatformAlert> alerts = alertService.getAlertsForModuleTenant("CORPORATE", companyId);
            ctx.append("Live Corporate GST Audit (").append(companyId).append("): ")
               .append("TotalInvoices=").append(report.totalInvoicesProcessed())
               .append(", Matched=").append(report.matchedCount())
               .append(", Duplicates=").append(report.duplicateCount())
               .append(", GstMismatches=").append(report.gstMismatchCount())
               .append(", Gstr2bGaps=").append(report.gstr2bGapCount())
               .append(", TotalGstAtRisk=Rs.").append(report.totalGstAtRisk())
               .append(", OpenAlerts=").append(alerts.size()).append(".\n");
            sourcesUsed.add("LIVE_DB -> corporate_invoices (" + companyId + ")");
        }
        return ctx.toString();
    }

    private List<Message> buildHistoryMessages(List<ChatMessage> prior) {
        if (prior.isEmpty()) {
            return List.of();
        }
        int start = Math.max(0, prior.size() - MAX_HISTORY_MESSAGES);
        List<Message> result = new ArrayList<>();
        for (int i = start; i < prior.size(); i++) {
            ChatMessage m = prior.get(i);
            if (m.getContent() == null || m.getContent().isBlank()) {
                continue;
            }
            if ("USER".equalsIgnoreCase(m.getRole())) {
                result.add(new UserMessage(m.getContent()));
            } else {
                result.add(new AssistantMessage(m.getContent()));
            }
        }
        return result;
    }

    private String buildSystemPrompt(
            String tenantId,
            String role,
            String liveTenantSnapshot,
            List<TaxKnowledgeRetriever.KnowledgeChunk> chunks) {
        StringBuilder sb = new StringBuilder();
        sb.append("You are TaxSphere AI, a concise, accurate Indian tax assistant running locally via Ollama.\n");
        sb.append("Logged-in scope: tenantId=").append(tenantId).append(", role=").append(role).append(".\n");
        sb.append("Strict Instructions:\n");
        sb.append("1. Answer strictly using the Live User Data and Indian Tax Reference passages below.\n");
        sb.append("2. Use INR (Rs.) and keep responses crisp (3-6 bullet points or a short paragraph).\n");
        sb.append("3. Never invent numbers or claim access to any other user's or company's records.\n\n");
        sb.append("=== LIVE USER DATA ===\n").append(liveTenantSnapshot).append("\n");

        if (!chunks.isEmpty()) {
            sb.append("=== INDIAN TAX REFERENCE PASSAGES ===\n");
            for (TaxKnowledgeRetriever.KnowledgeChunk c : chunks) {
                sb.append("[").append(c.heading()).append("]\n").append(c.text()).append("\n\n");
            }
        }
        return sb.toString();
    }

    private String buildOfflineFallbackReply(
            String tenantId,
            String question,
            List<TaxKnowledgeRetriever.KnowledgeChunk> retrieved,
            String note) {
        StringBuilder sb = new StringBuilder();
        if (!retrieved.isEmpty()) {
            TaxKnowledgeRetriever.KnowledgeChunk top = retrieved.get(0);
            sb.append(top.heading()).append(":\n").append(top.text());
        } else {
            Map<String, String> ruleAns = advisorService.answerTaxQuestion(tenantId, question);
            sb.append(ruleAns.get("answer"));
        }
        if (note != null && !note.isBlank()) {
            sb.append("\n\n[Offline RAG Fallback: ").append(note).append("]");
        }
        return sb.toString();
    }
}
