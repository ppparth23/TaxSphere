# TaxSphere

TaxSphere is a localhost Indian tax-management Progressive Web App (PWA) built with **React + TypeScript + Vite + Express** (`TaxSphere/`) and a **Java 21 + Spring Boot + PostgreSQL** backend (`backend/`), paired with an explicit deterministic TypeScript rules engine (`TaxSphere/src/utils/indianTaxEngine.ts`) and optional **local Ollama** AI explanations.

> **Prototype & Non-Tax-Advice Disclaimer**  
> TaxSphere is an educational and engineering prototype for running locally on `localhost`. Its tax slab logic, exemption approximations, and AI-generated narratives have **not** been audited by a Chartered Accountant or legal counsel and must **not** be used as legal, financial, or official e-filing advice. Always verify filings on the official Income Tax / GST portals or with a qualified professional.

---

## Supported Personas

1. **Individual (Salaried)**
   - Manages monthly salary components, HRA rent inputs, and Chapter VI-A deductions (`80C`, `80D`, `80CCD(1B)`, `24(b)`, `80TTA/80G`) by Financial Year.
   - Compares Old Tax Regime vs. New Tax Regime (`u/s 115BAC`), HRA exemption, TDS credits, advance/self-assessment tax, and personal finance records (investments, insurance, assets, liabilities, transactions).
2. **Gig Worker / Freelancer**
   - Manages practice profile, client/platform payout streams (with `TDS 194J / 194C / 194O` tracking), deductible expenses, and quarterly advance tax paid.
   - Evaluates **Section 44ADA** (50% presumptive), **Section 44AD** (6% digital), and Regular Books alongside a ₹20L GST turnover monitor.
3. **Corporate**
   - Organization-scoped P&L and corporate tax inputs (`OWNER` / `ADMIN` writes; `MEMBER` reads) with active membership and `OWNER`-only consent controls.
   - Compares **Section 115BAA** (`25.168%` effective rate) vs. Standard Domestic Corporate Tax (`25%` / `30%`), department payroll `TDS u/s 192`, and quarterly GST (`GSTR-1` Output vs. `GSTR-2B` ITC).

---

## Architecture & Technology Stack

```text
TaxSphere/                              # React 19 + Vite 8 + Express 4 PWA (localhost:3000)
├── server.ts                           # Express dev/prod server proxying /api/v1/** -> localhost:8080
└── src/
    ├── utils/indianTaxEngine.ts        # Authoritative deterministic TypeScript tax rules engine
    ├── services/api.ts                 # Authenticated /api/v1 REST client + DTO mappers
    ├── services/taxCalculationCoordinator.ts  # Calculation state, consent, FY & stale-result guards
    ├── context/FinanceContext.tsx      # Session, org/consent, PostgreSQL inputs, backend calculations
    ├── components/AiAssistantDrawer.tsx# Spring Boot Ollama AI drawer + fallback provenance UI
    └── pages/                          # Individual, Gig, and Corporate workspace views

backend/                                # Java 21 + Spring Boot 3.5.16 + PostgreSQL (localhost:8080)
├── pom.xml                             # Spring Web, Security, Data JPA, Validation, Flyway, PostgreSQL, jjwt 0.12.6
├── .env.example                        # Safe environment variable template
├── node-adapter/
│   └── tax-engine-adapter.mjs          # Bounded stateless Node subprocess invoking indianTaxEngine.ts
├── scripts/
│   ├── seed-demo.ps1 / seed-demo.mjs   # Opt-in synthetic demo seeding over /api/v1 REST APIs
│   └── recover-demo-passwords.ps1      # Opt-in password recovery CLI (demo-password-reset profile)
└── src/main/resources/
    ├── application.yml                 # Externalized DB, CORS, JWT, Node adapter & Ollama settings
    └── db/migration/V1..V7__*.sql      # Flyway migrations validated via hibernate.ddl-auto=validate

docs/
├── frontend-backend-plan.md            # Phased integration roadmap (Phases 1–5 wired; Phase 6 deferred)
└── backend-gap-report.md               # Historical Phase 0 codebase & gap inspection report

taxsphere-backend-v2/                   # Legacy Phase 0 H2 prototype (separate; unused at runtime)
```

- **Localhost Proxy Routing**: [TaxSphere/server.ts](TaxSphere/server.ts) (and [TaxSphere/vite.config.ts](TaxSphere/vite.config.ts)) proxies `/api/v1/**` from `http://localhost:3000` to `TAXSPHERE_BACKEND_URL` (default `http://localhost:8080`), returning `503 BACKEND_UNAVAILABLE` when Spring Boot is unreachable.
- **Authoritative Calculation Separation**: `/backend` executes tax calculations through `NodeTaxRulesEngineAdapter` (`backend/node-adapter/tax-engine-adapter.mjs` running `TaxSphere/src/utils/indianTaxEngine.ts`) and returns `CalculationEnvelope<T>` containing `metadata` (`engine`, `ruleVersion`, `financialYear`, `assessmentYear`) alongside numeric outputs. The frontend displays only backend calculation responses and marks uncomputed states clearly rather than substituting local zeroed numbers.

---

## Supported Financial Years

The deterministic rules engine and backend calculation endpoints enforce **explicit consecutive financial-year labels** (`^FY [0-9]{4}-[0-9]{2}$`):

| Financial Year (`financialYear`) | Assessment Year (`assessmentYear`) | Status |
|---|---|---|
| `FY 2023-24` | `AY 2024-25` | Supported |
| `FY 2024-25` | `AY 2025-26` | Supported |
| `FY 2025-26` | `AY 2026-27` | Supported |
| Other values (e.g., `2026-27`, `FY 2026-27`) | `null` (`Unsupported`) | Rejected cleanly (`400 UNSUPPORTED_TAX_YEAR`); frontend shows unavailable notice with no silent year substitution |

---

## PostgreSQL-Backed Features vs. Client-Side & Deferred Workflows

### Persisted in PostgreSQL & Served via `/api/v1/**`
- **Authentication & Sessions**: Registration (`POST /api/v1/auth/register`), login (`POST /api/v1/auth/login`), and token check (`GET /api/v1/auth/me`) using BCrypt and stateless HS256 JWTs.
- **Organizations & RBAC**: Organization creation (creator becomes `OWNER`), listing, and member management (`OWNER`, `ADMIN`, `MEMBER`) with server-verified role checks and last-owner protection.
- **Purpose-Specific Consents & Audit Trail**: Explicit grant/revocation endpoints (`/api/v1/consents/me`, `/api/v1/organizations/{id}/consents`) for `PERSONAL_TAX_ADVISORY`, `GIG_TAX_PROCESSING`, `CORPORATE_RECONCILIATION`, and `AI_FINANCIAL_CONTEXT`, plus atomic `JSONB` records in `audit_logs`.
- **User Profile & Personal Finance**: User profile (`GET/PUT /api/v1/profile`) and full CRUD + pagination for Investments, Insurance Policies, Transactions (with FY/category/type/search/sort), Assets, and Liabilities.
- **Tax Inputs by Explicit FY**: Individual salary & deductions, Gig profile/streams/expenses, and organization-scoped Corporate summary/payroll departments/Q1–Q4 GST quarters.
- **Deterministic Calculations & AI Explanations**: `POST /api/v1/calculations/**` and `GET /api/v1/ai/status` + `POST /api/v1/ai/explanations/**` (plus org-scoped corporate equivalents).

### Remaining Client-Side Features
- **ITR Checklist, Status & History**: Interactive checklist (`itrChecklist`), current ITR status/acknowledgement fields, and `itrHistory` on the Tax & ITR page are stored in browser state only.
- **Form 16 Metadata Validation**: Uploading Form 16 posts file metadata to Express `POST /api/documents/form16-validate` (`TaxSphere/server.ts`) and keeps `form16Uploads` in browser state; `/backend` has no document storage yet.
- **UI Preferences & Derived Charts**: Active non-demo workspace persona switch, `profile.avatarUrl`, notification read IDs (`readNotificationIds`), legacy `localStorage` JSON export (`taxsphere_financial_state_v2_*`), and dashboard portfolio/net-worth/transaction chart series derived from PostgreSQL-fetched records.

### Deferred Workflows (Not Implemented)
- **Corporate Invoice / Ledger CSV Reconciliation** (`ExecutorService` matching, reconciliation runs, batch status)
- **Gig Automated Payout Ingestion & Internal Tax Wallet Ledger**
- **Server-Side JWT Revocation Blocklist / Refresh Token Rotation**
- **Application-Level Column Encryption** for PII columns (`pan`, `uan`, `employer_tan`, `phone`, `date_of_birth`, `policy_number`, `nominee_name`, `cin`, `gstin`, `tan` are redacted from logs/audit metadata but stored unencrypted in PostgreSQL columns)
- **Multi-Turn AI Chat History & Portfolio/Transaction AI Context** (`AiExplanationRequest` is single-turn and attaches verified FY tax calculation results only)

---

## AI Explanations & Deterministic Fallback

1. **Status Check (`GET /api/v1/ai/status`)**: Opening or refreshing the AI Tax Advisor drawer probes the local Ollama server (`/api/tags` at `OLLAMA_BASE_URL`, default `http://localhost:11434`) for the configured model (`OLLAMA_MODEL`, default `llama3.2:1b`) and displays either `Live Ollama` or `Fallback Mode`.
2. **Consent & Context Boundary**: Attaching your FY tax computation requires explicit `AI_FINANCIAL_CONTEXT` consent plus the active persona's tax consent (`PERSONAL_TAX_ADVISORY`, `GIG_TAX_PROCESSING`, or organization `CORPORATE_RECONCILIATION`). PII (`PAN`, `CIN`, `GSTIN`, `TAN`, email, name) is excluded from Ollama prompts. You can also uncheck financial context to ask general educational tax questions without attaching account data.
3. **Strict Authoritative Separation & Fallback (`fallbackUsed`)**:
   - The backend returns `deterministicResult` (`CalculationEnvelope`) separately from the narrative `explanation` so LLM text never overwrites rule-engine numbers.
   - If Ollama is disabled, unreachable, timed out, or missing the pulled model, `/backend` returns `200 OK` with `engine: "DETERMINISTIC_FALLBACK"`, `fallbackUsed: true`, and a `fallbackReason`. The drawer displays an amber **Deterministic Fallback (Ollama Unavailable)** badge and reason rather than presenting fallback text as a live AI answer.

---

## Local Setup (Windows / PowerShell)

### Prerequisites
- **JDK 21** (`java -version`) and **Maven 3.9+** (`mvn -version`)
- **PostgreSQL 16+ / 18** running locally on `localhost:5432`
- **Node.js `v22.18+` or `v24+`** (`node -v`, needed both for Vite/Express and `/backend`'s Node rules-engine adapter with `--experimental-strip-types` / native TS support) and **npm**
- **Ollama (Optional)** installed locally if you want live local LLM phrasing (`ollama pull llama3.2:1b`)

### 1. Create the Local PostgreSQL Database (Non-Destructive)

Using `psql` as your PostgreSQL superuser (do **not** drop or reset an existing database containing data you want to keep):

```sql
CREATE USER taxsphere_dev WITH PASSWORD '<your_local_dev_password>';
CREATE DATABASE taxsphere OWNER taxsphere_dev;
```

*(Optional, for running isolated backend PostgreSQL integration tests)* create a separate disposable database:

```sql
CREATE DATABASE taxsphere_test OWNER taxsphere_dev;
```

### 2. Configure Environment Variables

See [backend/.env.example](backend/.env.example) and [TaxSphere/.env.example](TaxSphere/.env.example). **Never commit real passwords or JWT secrets.**

In your **Backend PowerShell terminal**:

```powershell
$env:SERVER_PORT = "8080"
$env:DB_URL = "jdbc:postgresql://localhost:5432/taxsphere"
$env:DB_USERNAME = "taxsphere_dev"
$env:DB_PASSWORD = "<your_local_dev_password>"
$env:CORS_ALLOWED_ORIGINS = "http://localhost:3000,http://localhost:5173"

# Generate a random >= 32-byte HS256 JWT signing secret in memory for this session
$bytes = New-Object byte[] 48
[System.Security.Cryptography.RandomNumberGenerator]::Fill($bytes)
$env:JWT_SECRET = [Convert]::ToBase64String($bytes)
$env:JWT_EXPIRATION_SECONDS = "900"
```

Optional backend variables (defaults shown in `backend/src/main/resources/application.yml`):
- `TAXSPHERE_NODE_EXECUTABLE` (`node`), `TAXSPHERE_RULES_ADAPTER_PATH` (`node-adapter/tax-engine-adapter.mjs`), `TAXSPHERE_RULES_ENGINE_PATH` (`../TaxSphere/src/utils/indianTaxEngine.ts`), `TAXSPHERE_RULES_TIMEOUT_MS` (`5000`)
- `TAXSPHERE_OLLAMA_ENABLED` (`true`), `OLLAMA_BASE_URL` (`http://localhost:11434`), `OLLAMA_MODEL` (`llama3.2:1b`), `OLLAMA_CONNECT_TIMEOUT_MS` (`1200`), `OLLAMA_READ_TIMEOUT_MS` (`8000`)

In your **Frontend PowerShell terminal** (optional unless overriding defaults):

```powershell
$env:PORT = "3000"
$env:TAXSPHERE_BACKEND_URL = "http://localhost:8080"
```

### 3. Start Services Locally

| Service | Default Port / URL | Command |
|---|---|---|
| PostgreSQL | `localhost:5432` | Windows PostgreSQL service |
| Ollama *(optional)* | `http://localhost:11434` | `ollama serve` *(with `ollama pull llama3.2:1b`)* |
| Spring Boot Backend | `http://localhost:8080` | `cd backend; mvn spring-boot:run` |
| Express + Vite PWA | `http://localhost:3000` | `cd TaxSphere; npm install; npm run dev` |

Open **`http://localhost:3000`** in your browser once both the backend (`GET /api/v1/health` returns `UP`) and frontend are running.

---

## Opt-In Synthetic Demo Seeding & Password Recovery

TaxSphere **never** seeds demo users or transactions on Spring Boot startup. To explore synthetic demo data in PostgreSQL, run the explicit seeding script against the running backend:

```powershell
cd backend
$env:TAXSPHERE_DEMO_PASSWORD = "<choose_a_local_demo_password_min_8_chars>"
.\scripts\seed-demo.ps1
```

- Creates/resumes 3 clearly labeled synthetic accounts (`aarav.demo@taxsphere.local`, `kabir.demo@taxsphere.local`, `cfo.demo@synthetic-corp.local`), a synthetic organization, consents, profiles, personal finance items, and FY tax inputs.
- If `TAXSPHERE_DEMO_PASSWORD` (or per-persona `TAXSPHERE_DEMO_INDIVIDUAL_PASSWORD`, `TAXSPHERE_DEMO_GIG_PASSWORD`, `TAXSPHERE_DEMO_CORP_PASSWORD`) is omitted, `seed-demo.mjs` generates random passwords once at runtime.
- Safe to rerun: skips existing records without overwriting user-edited data or wiping database tables.

If demo accounts already exist in PostgreSQL with forgotten/generated passwords, reset **only** the allowlisted synthetic demo accounts cleanly without touching financial records or other users:

```powershell
cd backend
# Requires DB_URL, DB_USERNAME, DB_PASSWORD, JWT_SECRET in your current shell
$env:TAXSPHERE_DEMO_PASSWORD = "<new_local_demo_password_min_8_chars>"
.\scripts\recover-demo-passwords.ps1
.\scripts\seed-demo.ps1
```

*(Uses the non-web `demo-password-reset` Spring profile and requires explicit `TAXSPHERE_DEMO_RECOVERY_CONFIRM=true`, which `recover-demo-passwords.ps1` sets temporarily.)*

---

## Testing & Verification Commands

### Frontend (`TaxSphere/`)

```powershell
cd TaxSphere

# 1. TypeScript type-check
npm run lint

# 2. Isolated service, DTO, generator, calculation-coordinator, and AI-fallback tests (15 tests)
node --experimental-strip-types --test src/services/api.test.ts src/services/personalFinanceApi.test.ts src/services/taxInputsApi.test.ts src/services/calculationsAndAiApi.test.ts src/data/mockGenerator.test.ts

# 3. UI SSR & unsupported-year/consent/calculation-state tests (7 tests)
.\node_modules\.bin\tsx.cmd --test src/pages/taxPagesUi.test.tsx

# 4. Production bundle build
npm run build
```

### Backend & Seed Scripts (`backend/`)

```powershell
cd backend

# 1. Unit & MockMvc tests (no PostgreSQL required; DB integration tests skip unless TAXSPHERE_TEST_DB_URL is set)
mvn test

# 2. Demo seed script unit tests
node --test scripts/seed-demo.test.mjs

# 3. Isolated PostgreSQL integration tests (ONLY against a separate disposable database like taxsphere_test)
$env:TAXSPHERE_TEST_DB_URL = "jdbc:postgresql://localhost:5432/taxsphere_test"
mvn test "-Dtest=PostgresConsentAndAuditIntegrationTest,PostgresUserProfileIntegrationTest,PostgresPersonalFinanceIntegrationTest,PostgresTaxInputsIntegrationTest,PostgresRulesEngineEndToEndIntegrationTest,PostgresDemoPasswordRecoveryIntegrationTest"
```

### Current Verification Status
- **Verified locally after the latest frontend integration**: `npm run lint`, all 15 Node unit tests, all 7 UI SSR tests, and `npm run build` pass.
- **Pending live verification**: Interactive browser end-to-end testing across `localhost:3000` -> `localhost:8080` -> PostgreSQL + live Ollama (after these final frontend calculation/AI changes) has not yet been executed in a live browser session.

---

## Known Limitations & Troubleshooting

- **`JWT_SECRET` startup failure**: `/backend` fails fast if `JWT_SECRET` is blank, a known placeholder, shorter than 32 UTF-8 bytes, or lacks entropy. Generate a random 48-byte Base64 string in PowerShell as shown above.
- **Individual calculation shows `missing_inputs` (`404`) after saving Salary only**: `POST /api/v1/calculations/individual` requires **both** Salary Structure (`SalaryPage`) and Tax Deductions (`TaxItrPage`) to be saved for the active FY before returning `salarySummary` and `comparison`.
- **Corporate AI without an organization**: `POST /api/v1/organizations/{organizationId}/ai/explanations/corporate` requires an `organizationId`; create or select an organization first even for general Corporate AI questions.
- **`412 CONSENT_REQUIRED`**: Tax input reads/writes, engine calculations, and context-backed AI prompts fail closed until the corresponding purpose consent (`PERSONAL_TAX_ADVISORY`, `GIG_TAX_PROCESSING`, `CORPORATE_RECONCILIATION`, and/or `AI_FINANCIAL_CONTEXT`) is granted.
- **`503 BACKEND_UNAVAILABLE`**: Shown by the frontend proxy when Spring Boot is not listening on `TAXSPHERE_BACKEND_URL` (`http://localhost:8080`).
- **AI shows `Fallback Mode` / `DETERMINISTIC_FALLBACK`**: Expected when local Ollama is stopped or `OLLAMA_MODEL` (`llama3.2:1b`) is not pulled. Run `ollama serve` and `ollama pull llama3.2:1b`, then click **Refresh Status** in the AI drawer.
- **Session token lifecycle**: JWTs expire after `JWT_EXPIRATION_SECONDS` (default 15 minutes) and are stored in `sessionStorage` (`taxsphere_auth_token_v1`) with client-only sign-out.
- **Integration test DB guard**: PostgreSQL integration tests require `TAXSPHERE_TEST_DB_URL` and intentionally reject `/taxsphere` to protect local development data.

---

## Documentation Index

- [Backend Reference & Endpoint Contracts](backend/README.md)
- [Frontend-to-Backend Integration Plan](docs/frontend-backend-plan.md)
- [Historical Backend Gap Report (Phase 0)](docs/backend-gap-report.md)
- [Backend Environment Template](backend/.env.example)
- [Frontend Environment Template](TaxSphere/.env.example)
