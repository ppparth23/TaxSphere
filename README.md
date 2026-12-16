# TaxSphere Backend — Local Ollama NLP Chatbot Edition (Java 21 + Spring AI 1.1.8)

100% local, privacy-first TaxSphere backend combining **Modules A, B, C, Shared Platform**, and a local **NLP Chatbot** powered by **Spring AI 1.1.8 + Ollama** (zero API keys, zero cloud calls).

### What's Inside (`com.taxsphere.chatbot`)
- **Local Ollama Integration (`spring-ai-starter-model-ollama`):** Connects to `http://localhost:11434` using lightweight **`llama3.2:1b`** by default (fast on CPU, ~1.3 GB RAM). Override anytime via `OLLAMA_MODEL` (e.g., `qwen2.5:1.5b` or `llama3.2:3b`).
- **Live Tenant-Scoped DB Grounding:** Automatically injects the authenticated user's live `TaxProfile`, `TaxWallet`, `AuditReportResponse`, and active `TaxRuleConfig` into the prompt via `AccessBoundaryService` so even small 1B local models answer with real database numbers without hallucinating.
- **In-JVM Indian Tax RAG (`TaxKnowledgeRetriever`):** Indexes 13 curated AY 2026–27 Income Tax, Deductions, Gig/44ADA, and Corporate GST/ITC sections in `src/main/resources/tax-docs/*.md`.
- **Optional Spring AI `@Tool` Calling:** Included in `TaxSphereUserTools` and toggleable via `TAXSPHERE_OLLAMA_TOOLS=true` when running 3B+ tool-capable models (`llama3.2:3b`, `qwen2.5:3b`).
- **Live Ollama Health Probe + Offline RAG Fallback:** Checks `/api/tags` automatically; if Ollama is stopped or the model isn't pulled yet, the chatbot immediately serves verified offline RAG answers without crashing.
- **Built-In Browser Chat UI:** Open **`http://localhost:8080/chat.html`** to demo live with persona switching (`salaried`, `corp`, `gig`, `admin`).

---

## Quick Start (Windows + VS Code)

1. **Ensure Ollama is running with `llama3.2:1b`:**
   ```cmd
   ollama pull llama3.2:1b
   ollama list
   ```
   *(Ollama runs automatically in the background on `http://localhost:11434` once opened; if not, run `ollama serve` in a terminal.)*
2. **Open `taxsphere-backend-ollama` in VS Code:**
   - Extract `taxsphere-backend-ollama.zip` and open the inner folder directly containing `pom.xml` (`code .`).
   - Trust the workspace if prompted and wait for **`Java: Ready`** in the bottom-left corner.
3. **Start the backend:**
   - Press `Ctrl + P`, open **`TaxSphereApplication.java`**, and click **`Run`** above `main`.
4. **Open the Chatbot UI:**
   - Visit **`http://localhost:8080/chat.html`**.
   - The top badge turns green (**`Live Ollama (llama3.2:1b) · 13 RAG docs · 100% Local`**) when Ollama is detected.
5. **Inspect Database & Tests:**
   - H2 Console: `http://localhost:8080/h2-console` (`jdbc:h2:mem:taxspheredb`, User: `sa`, Password: blank) — check `CHATBOT_MESSAGES`.
   - Automated Tests: Open `TaxSphereApplicationTests.java` and click **`▶`** next to the class name.

## Switching Models
To test another pulled Ollama model (e.g., `qwen2.5:1.5b` or `llama3.2:3b`), edit `application.yml` (`spring.ai.ollama.chat.options.model`) or set:
```cmd
setx OLLAMA_MODEL "qwen2.5:1.5b"
```
