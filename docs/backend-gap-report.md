# TaxSphere Backend Inspection & Gap Report

> **Historical Baseline Notice:** This report captures the Phase 0 pre-implementation inspection before `/backend` and the frontend–backend integration were built. For current implementation details, see [root README](../README.md), [Backend README](../backend/README.md), and [Frontend–Backend Integration Plan](frontend-backend-plan.md).

**Date:** 2026-12-16  
**Scope:** Inspection of existing TaxSphere repository, identification of integration and capability gaps, ambiguity analysis, and dependency-aware Java / Spring Boot / PostgreSQL implementation roadmap.  
**Execution Status:** Read-only repository inspection only. No code was modified, no dependencies were installed, and neither the frontend, Express server, `taxsphere-backend-v2` prototype, PostgreSQL server, nor test suites were executed during this phase.

---

## 1. Executive Summary

The repository (`<repo-root>`) contains:

1. **Frontend PWA + Lightweight Express Proxy (`TaxSphere/`)**: A React 19 + TypeScript + Vite 8 + Tailwind CSS PWA covering three personas (`individual`, `gig`, `corporate`). Almost all state and tax calculations run locally in the browser using `localStorage` and a TypeScript deterministic tax engine (`TaxSphere/src/utils/indianTaxEngine.ts`). Only two backend endpoints exist in `TaxSphere/server.ts`: `/api/ai/chat` (Gemini proxy) and `/api/documents/form16-validate` (metadata-only demo validator).
2. **Existing Prototype Backend (`taxsphere-backend-v2/taxsphere-backend-v2/` + `taxsphere-backend-v2.zip`)**: A standalone Java 21 / Spring Boot 3.5.16 Maven project already present in the workspace. While it demonstrates basic REST endpoints for Corporate, Advisor, Gig, and Platform concerns, it is **not connected** to the `TaxSphere/` frontend, defaults to **H2 in-memory** with `hibernate.ddl-auto: update` (no migrations, no JSONB), uses **HTTP Basic Auth** with hardcoded demo users, lacks **Organization / Membership** modeling and **Ledger Entry vs. Invoice** reconciliation (`ExecutorService`), duplicates and diverges from `indianTaxEngine.ts`, and leaves significant functional and security gaps against the target requirements.
3. **Missing Artifacts**: There is no `docs/` folder, no project synopsis file in the repo, no database migrations, no sample CSV files, no OpenAPI specification, and no frontend test suite.

Per architecture constraints, the target backend will use **Java 21, Spring Boot, PostgreSQL (with `JSONB` replacing any proposed MongoDB usage)**, and **Java `ExecutorService` (replacing any proposed C++ reconciliation component)**, running locally on `localhost`.

---

## 2. Verified Repository Inventory

### 2.1 Directory Structure (Verified)

```text
<repo-root>/
├── TaxSphere\                                # Frontend PWA + Express server
│   ├── package.json                          # React 19, Vite 8, Express 4, @google/genai, tsx
│   ├── vite.config.ts                        # Vite + Tailwind + VitePWA config (no /api proxy)
│   ├── tsconfig.json                         # TypeScript config
│   ├── server.ts                             # Express server + Vite middleware + /api/ai/chat + /api/documents/form16-validate
│   ├── .env.example                          # GEMINI_API_KEY, APP_URL placeholders
│   ├── index.html                            # SPA HTML entry
│   ├── metadata.json                         # App metadata
│   ├── bun.lock                              # Lockfile (bun is not installed locally)
│   ├── public\                               # PWA icons and static assets
│   └── src\
│       ├── App.tsx                           # Router & AuthView gate
│       ├── types\finance.ts                  # Canonical frontend TypeScript domain types
│       ├── context\FinanceContext.tsx        # State provider backed by localStorage + demoData
│       ├── data\demoData.ts                  # Seed datasets for individual, gig, corporate
│       ├── services\api.ts                   # storageApi (localStorage) + backendApi (2 endpoints)
│       ├── utils\indianTaxEngine.ts          # Deterministic TypeScript rules engine (659 lines)
│       ├── utils\formatters.ts               # INR, date, PAN masking, client CSV export
│       ├── components\                       # AuthView, AiAssistantDrawer, TopNavLayout, Modal, etc.
│       └── pages\                            # 10 routed SPA pages
└── taxsphere-backend-v2\                     # Existing Java 21 / Spring Boot 3.5.16 prototype
    ├── taxsphere-backend-v2.zip              # Archive alongside extracted folder
    └── taxsphere-backend-v2\
        ├── pom.xml                           # Spring Boot 3.5.16, Java 21, web, jpa, security, validation, actuator, h2, postgresql
        ├── README.md                         # Prototype documentation & demo credentials
        ├── sdk\taxsphere-gig-sdk.js          # Node.js HMAC-SHA256 webhook signer client
        ├── src\main\resources\application.yml
        ├── src\main\java\com\taxsphere\
        │   ├── TaxSphereApplication.java     # @EnableAsync, @EnableScheduling
        │   ├── corporate\                    # CorporateController, CorporateReconciliationService, InvoiceRecord, ReconciliationJobService, etc.
        │   ├── advisor\                      # TaxAdvisorController, TaxAdvisorService, TaxProfile, etc.
        │   ├── gig\                          # GigAutopilotController, GigAutopilotService, TaxWallet, PayoutTransaction, WalletLedgerEntry, HmacSignatureVerifier, AdvanceTaxReminderScheduler
        │   └── platform\                     # SecurityConfig, AccessBoundaryService, PlatformAdminController, PlatformUser, ConsentLog, TaxRuleConfig, PlatformAlert, DataSeeder, GlobalExceptionHandler
        └── src\test\java\com\taxsphere\TaxSphereApplicationTests.java
```

### 2.2 Local Tooling & Environment (Verified)

| Tool / Runtime | Verified Version / Status | Source |
| :--- | :--- | :--- |
| Java | `21.0.11` (Oracle JDK) | `java -version` |
| Apache Maven | `3.9.16` | `mvn -version` |
| Node.js | `v24.20.0` | `node -v` |
| npm | `11.19.0` | `npm -v` |
| PostgreSQL CLI | `psql (PostgreSQL) 18.6` (server status not checked) | `psql --version` |
| Bun | Not installed (`bun` command not found) | `bun --version` |

---

## 3. Frontend Inspection (`TaxSphere/`)

### 3.1 Authentication, Personas & State Persistence

- **Auth UI (`src/components/AuthView.tsx`)**:
  - Two top-level tracks: `personal` (`01A Salaried Individual`, `01B Gig Worker`) and `corporate` (`02 Corporate Login`).
  - Supports `login` and `register` mode toggle and instant demo launch.
  - **Gap**: Authentication is **not backed by any server call**. `AuthView.tsx` only checks `email.includes('@')`, `fullName.length >= 2` (for signup), and `password.length >= 6`, then writes `UserSession` (`signedIn`, `persona`, `email`, `fullName`, `isDemoAccount`) to `localStorage` (`taxsphere_session_v2`). Demo passwords in `src/data/demoData.ts` (`Demo@2026`, `Corp@2026`) are never verified.
- **State Management (`src/context/FinanceContext.tsx`)**:
  - Loads and persists the full `TaxSphereState` object per persona under `localStorage` key `taxsphere_financial_state_v2_<persona>`.
  - Falls back to `createInitialDemoState(persona)` from `src/data/demoData.ts` when `localStorage` is empty.

### 3.2 Pages and Module Workflows

| Route | Page Component | Module Mapping & Verified Capabilities |
| :--- | :--- | :--- |
| _(gate)_ | `AuthView.tsx` | Persona selection (`individual`, `gig`, `corporate`), mock login/register, instant demo launch. |
| `/` | `HomeDashboard.tsx` | Persona-adaptive executive dashboard (6 KPI cards + sparklines, charts, tax snapshot, quick salary edit modal for `individual`). |
| `/statements` | `StatementsPage.tsx` | FY-filtered statement view over `transactions`, category tabs, totals, client-side CSV export (`downloadCSV`), browser print/PDF. |
| `/transactions` | `TransactionsPage.tsx` | Client-side CRUD, text search, category/type filters, date/amount sorting on `TransactionRecord[]`. |
| `/search` | `SearchPage.tsx` | Client-side cross-entity search over investments, insurance, transactions, assets, liabilities. |
| `/salary` | `SalaryPage.tsx` | **Individual**: `SalaryStructure` + `isMetroCity` editor, income bar chart, payslip preview, CSV export.<br>**Gig**: `GigIncomeStream` & `GigExpenseRecord` CRUD, GST ₹20L threshold watch bar, CSV export.<br>**Corporate**: P&L inputs (`annualGrossRevenue`, `annualOperatingExpenses`, `annualDepreciationITAct`, `annualInterestExpense`), `CorporateDepartmentPayroll` CRUD, CSV export. |
| `/investments` | `InvestmentsPage.tsx` | `InvestmentRecord` CRUD (10 Indian categories, `80C` / `80CCD(1B)` / `None` tax tags), growth & allocation charts. |
| `/insurance` | `InsurancePage.tsx` | `InsurancePolicy` CRUD (`80D (Self)`, `80D (Parents)`, `80C`, `None`), upcoming renewal watch. |
| `/tax` | `TaxItrPage.tsx` | **Individual**: Old vs. New comparison + slab breakdown, Chapter VI-A & advance/self-assessment tracker, ITR checklist, Form 16 validation upload, Form 26AS/AIS summary, ITR history.<br>**Gig**: `44ADA`/`44AD`/`regular` switcher, `new`/`old` regime toggle, Advance Tax schedule + quarterly paid inputs (`q1Jun`–`q4Mar`) + 80C/80D/80CCD(1B), ITR-4 & Form 16A upload.<br>**Corporate**: `115BAA` vs `standard25` vs `standard30` comparison, advance tax & 26AS inputs, quarterly GST Output vs. GSTR-2B ITC table (`CorporateGstQuarter`), monthly TDS u/s 192 summary, ITR-6 & Form 3CD/26AS/GSTR-9 upload. |
| `/assets` | `AssetsPage.tsx` | `AssetRecord` and `LiabilityRecord` CRUD, net worth summary. |
| `/profile` | `ProfilePage.tsx` | `UserProfile` editor, PAN masking toggle, persona switcher, JSON state backup export, demo reset, sign out. |
| _(drawer)_ | `AiAssistantDrawer.tsx` | Persona-specific suggested prompts, `includeContext` privacy toggle, calls `backendApi.sendAiMessage`. |

### 3.3 Existing API Calls & Express Server Endpoints

Only two API endpoints are called by the frontend (`TaxSphere/src/services/api.ts`), both served by `TaxSphere/server.ts` on port `3000`:

1. **`POST /api/ai/chat`** (called by `AiAssistantDrawer.tsx`)
   - **Request JSON**:
     ```json
     {
       "message": "string (1..4000 chars)",
       "history": [{ "role": "user | assistant", "content": "string (<=4000 chars)" }],
       "includeContext": true,
       "financialContext": { "...": "snapshot from FinanceContext.buildAiFinancialContext()" }
     }
     ```
   - **Response JSON (`200 OK`)**: `{ "reply": "string", "advisoryNotice": "string" }`
   - **Errors**: `400`, `403`, `429`, `500`, `502`, `503` with `{ "error": "string" }`.
   - **Implementation in `server.ts`**: Calls `@google/genai` with model `'gemini-4-hydrogen'`, `ThinkingLevel.LOW`, and `GEMINI_API_KEY`.
2. **`POST /api/documents/form16-validate`** (called by `TaxItrPage.tsx`)
   - **Request JSON**:
     ```json
     {
       "fileName": "string (<=180 chars)",
       "fileSize": 428510,
       "mimeType": "application/pdf | application/json | text/plain",
       "financialYear": "FY 2025-26 | FY 2024-25 | FY 2023-24"
     }
     ```
   - **Response JSON (`200 OK`)**: `{ "id": "f16-...", "fileName": "string", "fileSize": number, "financialYear": "string", "uploadedAt": "ISO-8601", "partADetected": true, "partBDetected": true, "status": "Validated & Indexed (Demo Parser)" }`
   - **Gap**: Only metadata is sent—no actual file bytes (`multipart/form-data`) are uploaded or parsed.
3. **`GET /api/health`** (defined in `server.ts`, unused by frontend)
   - **Response JSON (`200 OK`)**: `{ "status": "ok", "aiConfigured": boolean, "timestamp": "ISO-8601" }`.

### 3.4 Mocked / Hardcoded Frontend Data & Missing UI Flows

- **Hardcoded Demo Datasets (`src/data/demoData.ts`)**: All profile, salary, gig streams/expenses, corporate P&L/departments/GST quarters, investments, insurance, assets, liabilities, transactions, tax deductions, Form 16 uploads, ITR checklist, and ITR history are seeded in TypeScript and stored in `localStorage`.
- **Synthetic Dashboard Curves (`src/pages/HomeDashboard.tsx`)**:
  - Sparkline arrays (`[182, 182, 188, 192, 196, 200]`, `[128, 134, 142, 139, 151, ...]`, `[52, 56, 61, 65, 68, ...]`) are hardcoded constants.
  - `monthlyCashflowData`, `gigMonthlyChartData` (`multipliers`), and `corpQuarterlyChartData` (`weights = [0.22, 0.25, 0.26, 0.27]`) synthesize time-series charts rather than querying historical backend records.
  - `individualOverviewCards` uses hardcoded fallback estimates (`monthlyHousehold = max(rent + 21500, 48000)`, `monthlyInvestment = max(sip, 28000)`).
- **Hardcoded Notification Dates (`src/context/FinanceContext.tsx`)**: Tax and compliance reminders use fixed date strings (`'2027-03-15'`, `'2026-11-21'`, `'2026-12-07'`, `'2026-12-20'`, `'2026-12-15'`, `'2026-10-31'`).
- **Missing UI Workflows Required by Backend Scope**:
  - **Module A (Corporate)**: No UI for uploading invoice CSVs or ledger entry CSVs, viewing import-batch validation errors, triggering reconciliation runs, polling run status, or browsing paginated mismatches/duplicates/risk scores.
  - **Module C (Gig)**: No UI for viewing individual platform payout records, internal accounting-only Tax Wallet balance & transaction ledger, or triggering/recording tax-wallet advance-tax allocations.
  - **Consent**: No UI for explicit purpose-specific consent capture or revocation (beyond the ephemeral `includeContext` checkbox in `AiAssistantDrawer.tsx`).

---

## 4. Deterministic Rules Engine Inspection (`indianTaxEngine.ts`)

### 4.1 Location, Language & Runtime

- **File**: `TaxSphere/src/utils/indianTaxEngine.ts` (659 lines).
- **Language**: TypeScript (pure functions; imports only TypeScript interfaces from `TaxSphere/src/types/finance.ts`).
- **Runtime Dependencies**: Zero third-party runtime packages. Can be bundled to pure ES/CommonJS JavaScript using `esbuild` or `tsc` (both present in `TaxSphere/package.json`) and executed on **Node.js `v24.20.0`** (verified installed locally).

### 4.2 Exported Entry Points, Inputs & Outputs

1. **`calculateHraExemption(annualBasic, annualHra, annualRentPaid, isMetroCity): number`**
   - Computes min of `(annualHra, max(0, annualRentPaid - 0.10 * annualBasic), annualBasic * (isMetroCity ? 0.50 : 0.40))`, rounded to nearest rupee.
2. **`calculateSalarySummary(salary: SalaryStructure)`**
   - Returns `{ grossMonthlySalary, annualFixedSalary, annualEmployerPf, annualCtc, grossAnnualIncome, monthlyDeductions, monthlyTakeHome }`.
3. **`calculateTaxComparison(financialYear, salary, deductions, isMetroCity, preferredRegime = 'new'): TaxComparisonResult`**
   - **Old Regime**: ₹50,000 standard deduction, HRA + LTA (capped at `ltaMonthly * 12`) + PT (capped at ₹2,500), Chapter VI-A (`80C` <= ₹1.5L, `80DSelf` <= ₹25k, `80DParents` <= ₹25k or ₹50k if senior, `80CCD1B` <= ₹50k, `homeLoanInterest24b` <= ₹2L, `otherDeductions80TTA_80G` uncapped), slabs (0–2.5L: 0%, 2.5–5L: 5%, 5–10L: 20%, >10L: 30%), Sec 87A rebate <= ₹5L (max ₹12,500), surcharge (10%/15%/25%/37% above ₹50L/1Cr/2Cr/5Cr), 4% cess.
   - **New Regime (u/s 115BAC)**: Standard deduction ₹75,000 (`FY 2025-26`, `FY 2024-25`) or ₹50,000 (`FY 2023-24`); FY-specific slabs; Sec 87A rebate threshold ₹12L (max ₹60k) for `FY 2025-26` or ₹7L (max ₹25k) for `FY 2024-25` / `FY 2023-24`, with marginal relief above threshold; surcharge capped at 25% > ₹5Cr; 4% cess.
   - Returns full `TaxComparisonResult` including `slabBreakdown`, `recommendedRegime`, `savingsAmount`, `tdsDeductedAnnual`, `advanceAndSelfTaxPaid`, `totalTaxPaidSoFar`, `netTaxPayableOrRefund`.
4. **`calculateGigTaxSummary(financialYear, gig: GigProfileData, deductions, preferredRegime): GigTaxSummary`**
   - Computes `annualGrossReceipts = sum(monthlyAvgPayout * 12)`, `totalDeductibleExpenses`, `netActualProfit`, `presumptive44ADATaxable` (50%), `presumptive44ADTaxable` (6%), `tds194Credit`, GST ₹20L utilization %, Old vs. New regime tax via `computeIndividualTaxForTaxableIncome`, and `advanceSchedule` (single 15 Mar installment for `44ADA`/`44AD`; 4 quarterly installments 15%/45%/75%/100% for `regular`).
5. **`calculateCorporateTaxSummary(corp: CorporateData): CorporateTaxSummary`**
   - Computes payroll totals, `ebitda`, `taxableCorporateProfit`, Section 115BAA (22% + 10% surcharge + 4% cess = 25.168% effective) vs. Standard Domestic (25% or 30% + 7% > ₹1Cr / 12% > ₹10Cr surcharge + 4% cess), `recommendedSection`, `netCorporateTaxPayable`, and `gstSummary` (`totalOutputGst`, `totalInputCredit`, `netGstPayable`).

### 4.3 Tax-Year Conventions in `indianTaxEngine.ts`

```ts
const FY_ASSESSMENT_MAP: Record<FinancialYear, string> = {
  'FY 2025-26': 'AY 2026-27',
  'FY 2024-25': 'AY 2025-26',
  'FY 2023-24': 'AY 2024-25',
};
```
- **Crucial observation**: In `indianTaxEngine.ts`, `"2026-27"` is **`AY 2026-27`**, which corresponds to **`FY 2025-26`** (1 April 2025 – 31 March 2026, Union Budget 2025 slabs). There are **no** `FY 2026-27` / `AY 2027-28` slabs in `indianTaxEngine.ts`.

### 4.4 Discrepancies vs. Prototype `taxsphere-backend-v2` Java Engine

| Rule / Feature | `indianTaxEngine.ts` (Frontend) | `taxsphere-backend-v2/TaxAdvisorService.java` |
| :--- | :--- | :--- |
| Supported Years | `FY 2025-26` (`AY 2026-27`), `FY 2024-25`, `FY 2023-24` | `AY-2026-27` only (single active `TaxRuleConfig`) |
| Old Regime Age Slabs | General (₹2.5L exemption) only | General (₹2.5L), Senior 60–79 (₹3L), Super Senior 80+ (₹5L) |
| Old Regime Std Deduction | Always ₹50,000 | ₹50,000 only if `annualSalaryIncome > 0` |
| New Regime Std Deduction | Always ₹75,000 (FY 24-25 / 25-26) | ₹75,000 only if `annualSalaryIncome > 0` |
| HRA / LTA / PT | Computed from salary/rent/metro | Passed as precomputed `hraExemption` number; no LTA/PT |
| Rental & Capital Gains | Not separated (`otherAnnualIncome`) | 30% Sec 24(a) rental deduction; 12.5% flat capital gains excluded from 87A |
| 80D Limit | Self ₹25k + Parents ₹25k/₹50k | Single `section80DHealthInsurance` capped at ₹25k (<60) or ₹50k (>=60) |
| Gig (44ADA/44AD) & Corp (115BAA) | Implemented in `indianTaxEngine.ts` | Not implemented in `TaxAdvisorService` (Gig only has gross-income reserve brackets) |

### 4.5 Practical Ways Spring Boot Can Invoke the Existing Rules Engine

Isolate calculation behind a Java interface, e.g. `TaxRulesEngineAdapter`, with explicit `ruleVersion` and `financialYear`/`assessmentYear` metadata:

1. **Option 1 — Bundled Node.js Subprocess / Local Worker Bridge (Recommended if `indianTaxEngine.ts` is authoritative)**:
   - Bundle `indianTaxEngine.ts` to a standalone `.mjs` file at build/startup using `esbuild` (or TypeScript compiler) and invoke via `ProcessBuilder` (`node`) or a lightweight persistent stdin/stdout / localhost Node worker managed by Spring Boot.
   - **Pros**: Zero tax-logic duplication; 100% deterministic parity with the frontend engine.
   - **Cons**: Requires Node.js on PATH (verified `v24.20.0` is installed); small IPC/process latency unless pooled/persistent.
2. **Option 2 — Pure Java Port Behind `TaxRulesEngineAdapter` + Parity Test Suite**:
   - Implement deterministic `BigDecimal` calculators in Java covering all functions of `indianTaxEngine.ts`, verified against shared JSON golden test vectors exported from `indianTaxEngine.ts`.
   - **Pros**: Native JVM speed, no cross-process boundary, easy transactional integration.
   - **Cons**: Must keep TypeScript and Java rules synchronized (or switch frontend to fetch computations from backend).
3. **Option 3 — GraalVM Polyglot (`graaljs`) In-JVM Execution**:
   - Execute compiled JS inside Java. Avoids OS process spawning, but adds large GraalJS runtime dependencies to `pom.xml`.

---

## 5. CSV Samples & Expected Schemas

### 5.1 Repository Check

- **Verified**: **Zero `.csv` files exist** anywhere in `TaxSphere/` or `taxsphere-backend-v2/`.
- Frontend `downloadCSV` helpers in `StatementsPage.tsx`, `SalaryPage.tsx`, and `TaxItrPage.tsx` only **export** reports; they do not define upload/ingestion formats.

### 5.2 Existing CSV Parser in `taxsphere-backend-v2`

`CorporateReconciliationService.reconcileCsvUpload(...)` parses one ERP invoice CSV format (`line.split(",", -1)`):

| Col # | Field Name | Expected Type / Format | Required? | Notes / Gap |
| :--- | :--- | :--- | :--- | :--- |
| 0 | `vendorGstin` | 15-char String (`^[0-9]{2}[A-Z]{5}[0-9]{4}[A-Z][1-9A-Z]Z[0-9A-Z]$`) | Checked later (flagged if blank/invalid) | Blank allowed in CSV, flagged as `MISSING_OR_INVALID_GSTIN` |
| 1 | `invoiceNumber` | Non-blank String | Yes | Trimmed; no normalization (e.g. case/leading zeros/slashes) |
| 2 | `financialYear` | String | Yes | Not format-validated (`"2026-27"` used in tests/ERP sync) |
| 3 | `invoiceDate` | ISO `LocalDate` (`yyyy-MM-dd`) | Optional (defaults `LocalDate.now()`) | Throws on non-ISO formats like `dd-MM-yyyy` |
| 4 | `taxableAmount` | `BigDecimal` (>= 0) | Yes | Throws `NumberFormatException` on currency symbols/commas |
| 5 | `gstRatePercent` | `BigDecimal` (>= 0) | Yes | — |
| 6 | `billedGstAmount` | `BigDecimal` (>= 0) | Yes | — |
| 7 | `totalAmount` | `BigDecimal` (>= 0) | Yes | — |
| 8 | `description` | String | Optional | Used for keyword categorization |
| 9 | `hsnSacCode` | String | Optional | Used for HSN/SAC categorization |
| 10 | `gstr2bFiled` | Boolean (`true`/`false`) | Optional (defaults `true`) | `Boolean.parseBoolean` silently returns `false` for invalid strings |

**Critical CSV Gaps**:
- **No Ledger Entry CSV schema or parser exists** anywhere in the repository.
- `reconcileCsvUpload` uses `line.split(",", -1)` (breaks on quoted commas inside descriptions), expects positional columns rather than validating header names, and aborts the entire upload on the first bad row instead of returning row-level validation errors.
- No sample CSV fixtures exist for testing or user download.

---

## 6. Configuration, Testing & Local Run Commands

### 6.1 Frontend (`TaxSphere/`)

- **Configuration**:
  - `TaxSphere/.env.example`: `GEMINI_API_KEY`, `APP_URL`.
  - `TaxSphere/vite.config.ts`: React + Tailwind v4 + `VitePWA` (`registerType: 'autoUpdate'`, Workbox cache <= 5MB). No dev proxy (`server.proxy`) configured for Spring Boot (`8080`).
- **Commands (`TaxSphere/package.json`)**:
  - `npm run dev` -> `tsx server.ts` (starts Express + Vite middleware on `http://localhost:3000`).
  - `npm run build` -> `vite build`.
  - `npm run lint` -> `tsc --noEmit`.
  - **Note**: `bun.lock` is present, but `bun` is not installed; use `npm`.
- **Testing**: **None** (no test framework or test files exist in `TaxSphere/`).

### 6.2 Prototype Backend (`taxsphere-backend-v2/taxsphere-backend-v2/`)

- **Configuration (`src/main/resources/application.yml`)**:
  - Port `8080`.
  - Default profile: H2 in-memory (`jdbc:h2:mem:taxspheredb;DB_CLOSE_DELAY=-1;MODE=PostgreSQL`), `hibernate.ddl-auto: update`, `jdbc.batch_size: 500`, `/h2-console` enabled.
  - `prod` profile: PostgreSQL at `jdbc:postgresql://localhost:5432/taxsphere` (`DB_USER`/`DB_PASSWORD` defaulting to `taxsphere`/`taxsphere`).
  - Multipart limits: `25MB` max file/request size.
  - CORS allowed origins: `http://localhost:3000,http://localhost:5173`.
  - Webhook secret: `${TAXSPHERE_WEBHOOK_SECRET:dev-hmac-secret-change-in-prod}`.
- **Commands**: `mvn spring-boot:run`, `mvn test`.
- **Testing**: `TaxSphereApplicationTests.java` (4 tests using H2 and `MockMvc`). Not run during this inspection.

---

## 7. Gap Analysis Against Target Backend Requirements

| Area | Verified in Repo (`TaxSphere` / `taxsphere-backend-v2`) | Missing / Gap vs. Target Requirements |
| :--- | :--- | :--- |
| **1. Auth, RBAC, Orgs & Consent** | • Frontend `AuthView.tsx` has mock login/signup & 3 personas.<br>• `taxsphere-backend-v2` has HTTP Basic Auth (`ADMIN`, `CORPORATE`, `ADVISOR`, `GIG`), `AccessBoundaryService` (single `tenantId` string), and append-only `ConsentLog`. | • **No SPA login/register/refresh token (JWT or session) API**; frontend passwords are unchecked.<br>• **No `organizations` or `organization_memberships` tables** (only a single `tenantId` string on `PlatformUser`).<br>• **No consent enforcement** on data processing endpoints (consent is only logged passively; AI/ERP/advisor/gig flows don't require active consent).<br>• **No dedicated `audit_logs` table** for security & financial events.<br>• Hardcoded default secrets (`dev-hmac-secret-change-in-prod`, `taxsphere`) and `DataSeeder` inserting demo passwords in app startup. |
| **2. PostgreSQL Schema & Migrations** | • `taxsphere-backend-v2` has JPA entities (`PlatformUser`, `ConsentLog`, `TaxRuleConfig`, `PlatformAlert`, `InvoiceRecord`, `TaxProfile`, `TaxWallet`, `PayoutTransaction`, `WalletLedgerEntry`) using `ddl-auto: update` on H2. | • **No Flyway or Liquibase migrations** (relies on `ddl-auto: update`).<br>• **No `JSONB` columns** used anywhere.<br>• **Missing required entities**: `organizations`, `roles`, `organization_memberships`, `ledger_entries`, `import_batches`, `reconciliation_runs`, `reconciliation_results`, `investments`, `advance_tax_schedules`, `audit_logs` (plus personal salary/deduction/ITR entities if persisted).<br>• `DataSeeder` seeds business/tax rule records via app startup logic; target forbids seeding business transactions in app logic. |
| **3. Corporate Ingestion & Reconciliation (Module A)** | • `taxsphere-backend-v2` has `InvoiceRecord`, `POST /invoices/upload-csv`, `POST /invoices/reconcile-async`, `GET /jobs/{jobId}`, `GET /invoices/{companyId}`, `GET /audit-report/{companyId}`, `GET /audit-report/{companyId}/export`, HSN/keyword categorization, GST math/total/duplicate/GSTR-2B checks.<br>• Frontend has P&L/Payroll/GST quarterly summary only. | • **No `ledger_entries` entity or CSV upload**.<br>• **No invoice-to-ledger matching** (GSTIN, invoice number normalization, date tolerance, amount tolerance; exact/probable/mismatch/duplicate/unmatched classification; 1-to-1 exclusive ledger assignment).<br>• **No `import_batches`** or row-level CSV error reporting (currently aborts on line error and uses naive `split(",")`).<br>• **No `reconciliation_runs` / `reconciliation_results` DB persistence** (jobs are in-memory `ConcurrentHashMap`).<br>• **No bounded `ExecutorService`** (uses Spring `@Async` default executor) and no deterministic parallel tie-breaking.<br>• **No configurable explainable risk score** or missing-data limitation notes for GST/ITC.<br>• **No 15,000-invoice benchmark test**.<br>• `syncFromErpConnector` fabricates dummy invoices in code.<br>• Frontend has **no UI** for CSV upload or reconciliation results. |
| **4. Personal Tax Advisor (Module B)** | • Frontend has full `indianTaxEngine.ts` + UI for Salary, Investments, Insurance, Assets, Liabilities, Deductions, ITR checklist/history.<br>• `taxsphere-backend-v2` has `TaxProfile`, `POST /compare-regimes`, `GET /profile/me`, `POST /ask`. | • **No `TaxRulesEngineAdapter`** calling `indianTaxEngine.ts`; Java `TaxAdvisorService` re-implements diverging rules.<br>• **No `investments` CRUD endpoints/table** (nor salary/deductions/ITR persistence).<br>• **No scenario modeling endpoints** or rule-version + FY/AY metadata returned consistently.<br>• Frontend still stores everything in `localStorage` and calls nothing on `:8080`. |
| **5. Gig Worker Module (Module C)** | • Frontend has `GigIncomeStream`, `GigExpenseRecord`, 44ADA/44AD/Regular calculation, quarterly advance-tax UI.<br>• `taxsphere-backend-v2` has `PayoutTransaction`, `TaxWallet` (`@Version`), `WalletLedgerEntry`, HMAC webhook + replay check, `/wallet/{userId}/pay-advance-tax`, dynamic `/deadlines`, `@Scheduled` reminder. | • **No `advance_tax_schedules` persisted entity** (recomputed dynamically from `LocalDate.now()`).<br>• **No Gig income-stream/expense/44ADA-tax-summary endpoints** connected to the rules engine.<br>• Hardcoded reserve brackets in `computeDynamicReserveRate` rather than configurable/rules-engine-driven calculation.<br>• Frontend has **no UI** for payout history, Tax Wallet balance, or wallet ledger transactions. |
| **6. Dashboard, Gemini, Docs & Testing** | • `TaxSphere/server.ts` has `POST /api/ai/chat` (`gemini-4-hydrogen`).<br>• `taxsphere-backend-v2` has `GlobalExceptionHandler`, Actuator health, 4 H2 tests. | • **No backend dashboard aggregation APIs** per persona.<br>• **No Gemini integration or deterministic fallback** in Spring Boot (`/ask` is static `if/else` keywords).<br>• **No OpenAPI / Swagger UI** (`springdoc-openapi`).<br>• **No PostgreSQL / Testcontainers / performance / parity tests**.<br>• **No Vite proxy** or unified frontend API client (`api.ts`). |

---

## 8. Ambiguities & Open Decisions Needed

1. **CRITICAL — Meaning of `"2026–27"` (Financial Year vs. Assessment Year)**:
   - In `indianTaxEngine.ts`, **`FY 2025-26` maps to `AY 2026-27`** (Union Budget 2025 New Regime slabs with ₹12L 87A rebate).
   - In `taxsphere-backend-v2`, `TaxRuleConfig.defaultRules()` labels those rules `AY-2026-27`, **but** `CorporateReconciliationService`, `GigAutopilotService`, `TaxSphereApplicationTests`, and `taxsphere-gig-sdk.js` pass `"2026-27"` as **`financialYear`**.
   - Meanwhile, `demoData.ts` contains transaction dates in Oct/Nov 2026 (which belong to **FY 2026-27 / AY 2027-28**) while tagging them `'FY 2025-26'`.
   - **Decision Required**: Confirm whether target scope `"2026–27"` means **AY 2026-27 (= FY 2025-26)** using the existing Budget 2025 slabs in `indianTaxEngine.ts`, or **FY 2026-27 (= AY 2027-28)**. We recommend storing explicit `financialYear` (`FY 2025-26`) and `assessmentYear` (`AY 2026-27`) on every tax rule/record and never using an unlabeled `"2026-27"` string.
2. **Disposition of `taxsphere-backend-v2/`**:
   - Confirm whether to build a clean greenfield Spring Boot project (e.g. `backend/`), selectively reusing verified patterns (like `HmacSignatureVerifier` and `GlobalExceptionHandler`) while replacing H2/`ddl-auto` and incompatible models, OR to refactor `taxsphere-backend-v2/` in place. (Given the requirement "The backend must be built from scratch" and substantial schema/architecture differences, a clean `backend/` module with Flyway + PostgreSQL is cleaner and avoids legacy H2/seed-data debt.)
3. **Deterministic Rules Engine Integration Mechanism**:
   - Confirm whether Spring Boot should invoke the existing `indianTaxEngine.ts` via a bundled Node.js adapter (preserving a single source of truth) or port its exact rules to Java behind a `TaxRulesEngineAdapter` with golden-vector parity tests, and confirm how to reconcile the extra rules present only in `taxsphere-backend-v2` (senior citizen Old Regime slabs, Sec 24(a) 30% rental deduction, capital gains).
4. **CSV Input Columns for Invoices & Ledger Entries**:
   - Because no sample CSVs exist in the repo, confirm the exact required/optional headers for both **Invoices CSV** (e.g., `vendor_gstin, invoice_number, invoice_date, taxable_amount, gst_rate, gst_amount, total_amount, hsn_sac, description, gstr2b_filed, financial_year`) and **Ledger Entries CSV** (e.g., `entry_id, vendor_gstin, reference_number, entry_date, amount, gst_amount, description, voucher_type`), as well as accepted date formats (`yyyy-MM-dd` vs `dd-MM-yyyy`).
5. **Frontend Modification Scope**:
   - Confirm whether later phases should also update `TaxSphere/` (`vite.config.ts`, `src/services/api.ts`, `AuthView.tsx`, and add Corporate Reconciliation / Gig Wallet / Consent UIs) so the PWA works end-to-end against `localhost:8080`, and retire `TaxSphere/server.ts` in favor of Spring Boot.
6. **AI Q&A Provider & Fallback**:
   - Confirm whether Spring Boot should replicate `server.ts`'s Gemini call (`gemini-4-hydrogen` via REST using `GEMINI_API_KEY`) with a deterministic explanation fallback when `GEMINI_API_KEY` is unset, and require explicit user consent before attaching financial context.

---

## 9. Recommendations & Dependency-Aware Implementation Roadmap

### Key Architectural Recommendations

- **Clean PostgreSQL-First Backend (`backend/`)**: Use Spring Boot 3.5.x (Java 21), PostgreSQL 18 (local), Flyway migrations (`V1__...`), `spring-boot-starter-data-jpa`, `spring-boot-starter-security` (stateless JWT + BCrypt), `springdoc-openapi-starter-webmvc-ui`, and Hibernate 6 `@JdbcTypeCode(SqlTypes.JSON)` for `JSONB` columns. Do **not** include H2 in production/runtime config or seed business transactions in Java startup code (reference tax rule configs belong in Flyway migrations or explicit rule definitions).
- **Rules Engine Isolation**: Wrap tax computations behind a `TaxRulesEngineAdapter` port so calculation authority never lives in controllers or Gemini prompts, and every response carries `ruleVersion`, `financialYear`, and `assessmentYear`.
- **Deterministic Parallel Reconciliation**: Partition invoices deterministically by `(organizationId, normalizedVendorGstin)` or deterministic chunking, execute via a bounded `ExecutorService`, perform indexed candidate lookup on `(organizationId, normalizedInvoiceNo)` / `(organizationId, vendorGstin, amountRange, dateRange)` in `ledger_entries`, and resolve 1-to-1 ledger-entry claims in a deterministic sorted order so parallel runs yield identical `reconciliation_results`.
- **Accounting-Only Gig Tax Wallet**: Explicitly document and enforce that `tax_wallet_transactions` is an internal double-entry accounting reserve (no payment-rail integration), protected by `@Version` optimistic locking and idempotency keys.

### Dependency-Aware Implementation Roadmap

| Phase | Goal | Deliverables | Dependencies | Acceptance Checks |
| :--- | :--- | :--- | :--- | :--- |
| **Phase 1: Core Platform, PostgreSQL Schema & Security** | Establish clean Spring Boot project, Flyway PostgreSQL schema, JWT auth, RBAC, org membership, consent & audit logs. | • `backend/` Maven project (Spring Boot 3.5.x, Java 21, Flyway, PostgreSQL, OpenAPI).<br>• Flyway `V1` schema for `users`, `roles`, `organizations`, `organization_memberships`, `consents`, `audit_logs`, plus base tables.<br>• Auth endpoints (`/api/v1/auth/register`, `/login`, `/me`) with BCrypt & externalized JWT secret.<br>• `ConsentService` (grant/revoke/enforce) & `AuditLogService` (`JSONB` metadata, PII-redacted).<br>• Global `@RestControllerAdvice` error envelope & localhost CORS. | Local PostgreSQL instance & DB created; Java 21 & Maven 3.9+. | • `mvn flyway:migrate` / boot cleanly creates all tables in PostgreSQL.<br>• Cross-org/cross-user requests return `403`.<br>• Revoked/missing consent blocks protected processing with `403`/`412`.<br>• Security & audit unit/MockMvc tests pass. |
| **Phase 2: Corporate CSV Ingestion (`invoices`, `ledger_entries`, `import_batches`)** | Ingest, validate, and persist corporate invoice and ledger CSVs with row-level error reporting. | • Flyway migration & JPA entities for `import_batches`, `invoices`, `ledger_entries` (org-scoped, `NUMERIC(18,2)`, `JSONB` raw/errors, lookup indexes).<br>• Streaming RFC-4180 CSV parser (quoted fields, header validation, file size limits).<br>• Endpoints: `POST /api/v1/corporate/orgs/{orgId}/imports/invoices`, `.../imports/ledger`, `GET .../imports/{batchId}`.<br>• Sample valid/invalid CSV fixtures in `docs/samples/` or `backend/src/test/resources/`. | Phase 1 (auth, org membership, consent check). | • Valid CSV persists records & batch `COMPLETED` summary.<br>• Malformed rows return structured row-level error details without crashing.<br>• Oversized/bad-MIME files return `400`/`413`.<br>• Cross-org upload blocked (`403`). |
| **Phase 3: Parallel Corporate Reconciliation (`ExecutorService`)** | Reconcile invoices against ledger entries deterministically with risk scoring and benchmarked 15k scale. | • Flyway migration & entities for `reconciliation_runs`, `reconciliation_results` (`JSONB` match reasons, risk factors, missing-data notes).<br>• Normalization (GSTIN, invoice number, date, amount) + configurable date/amount tolerances & risk-score weights.<br>• Bounded `ExecutorService` + indexed candidate lookup + deterministic 1-to-1 ledger assignment (`EXACT`, `PROBABLE`, `MISMATCH`, `DUPLICATE`, `UNMATCHED`).<br>• GST/ITC flag logic with explicit missing-data caveats.<br>• Endpoints: `POST .../reconcile`, `GET .../runs/{runId}`, `GET .../runs/{runId}/results` (paginated), `GET .../export`. | Phase 2 (`invoices`, `ledger_entries` & indexes). | • Same ledger entry is never assigned to two invoices.<br>• Repeated parallel runs produce identical results.<br>• 15,000-invoice integration/benchmark test runs & reports measured elapsed time & throughput.<br>• Missing `gstr2b_filed`/GST fields produce explicit limitation notes instead of false legal claims. |
| **Phase 4: Rules-Engine Adapter & Personal Tax Advisor (Module B)** | Integrate existing deterministic engine and provide personal profile/investment CRUD, comparison & Q&A. | • `TaxRulesEngineAdapter` interface + Node.js bridge (or parity-tested implementation) to `indianTaxEngine.ts` preserving `ruleVersion`, `financialYear`, `assessmentYear`.<br>• Flyway migration & CRUD for `personal_tax_profiles` (`JSONB` salary/deductions or typed columns) & `investments`.<br>• Endpoints: profile CRUD, investment CRUD, `POST .../tax/compare` (Old vs. New + scenarios when inputs support it).<br>• Gemini REST adapter + consent gate + deterministic fallback for `POST /api/v1/ai/chat` (or `/advisor/explain`). | Phase 1 + Decision on FY/AY `"2026-27"` & engine adapter strategy. | • Output matches `indianTaxEngine.ts` to the rupee on test vectors.<br>• Gemini never alters deterministic tax numbers.<br>• Fallback explanation works without `GEMINI_API_KEY`. |
| **Phase 5: Gig Worker Tax Autopilot (Module C)** | Implement payout ingestion, internal accounting-only Tax Wallet, and advance-tax schedules. | • Flyway migration & entities for `gig_profiles`, `payouts`, `tax_wallet_transactions`, `advance_tax_schedules`.<br>• Signed webhook (`HMAC-SHA256` + replay check + idempotency) & authenticated payout API.<br>• Optimistic-locked Tax Wallet reserve & advance-tax allocation ledger.<br>• Presumptive (`44ADA`/`44AD`) vs. Regular books calculation via `TaxRulesEngineAdapter` + schedule generation/persistence. | Phase 1, Phase 4 (`TaxRulesEngineAdapter`). | • Duplicate payout webhooks are idempotent.<br>• Concurrent payouts do not lose wallet updates.<br>• Advance-tax schedules match engine installment rules (15 Mar vs. quarterly). |
| **Phase 6: Dashboard Aggregation, Frontend Integration & E2E Verification** | Connect `TaxSphere/` PWA to Spring Boot on `localhost:8080` and verify end-to-end locally. | • Persona dashboard summary endpoints (`/api/v1/dashboard/{persona}`).<br>• `TaxSphere/vite.config.ts` `/api` proxy to `localhost:8080`; update `src/services/api.ts`, `AuthView.tsx`, and add missing UI panels (Corporate Reconciliation, Gig Wallet, Consent).<br>• Local startup guide (`README.md`) & end-to-end PostgreSQL test suite. | Phases 1–5 + frontend integration approval. | • Full SPA workflows run against local Spring Boot + PostgreSQL without `localStorage` mocks.<br>• OpenAPI UI accessible at `/swagger-ui.html`.<br>• All unit, integration, and 15k performance tests pass. |

---

## 10. Recommended First Implementation Phase

**Recommend starting with Phase 1 (Core Platform, PostgreSQL Schema & Security)** once the open decisions in Section 8—especially the `"2026–27"` FY vs. AY convention and the `taxsphere-backend-v2` vs. greenfield `backend/` choice—are confirmed. Phase 1 establishes the PostgreSQL migrations, `organizations` & `organization_memberships`, JWT/RBAC security, consent enforcement, and audit logging that every subsequent module depends on.
