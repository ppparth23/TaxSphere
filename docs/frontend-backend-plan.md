# TaxSphere Frontend-to-Backend Integration Plan

> **Status:** Integration roadmap created at the start of **Phase 1**. Phases **1–5** (Auth, Profile/Org/Consent, Personal Finance CRUD, Tax Inputs + Authoritative `/api/v1/calculations/**`, and Local Ollama `/api/v1/ai/**`) are now implemented in code and verified with isolated unit/SSR checks (live localhost browser end-to-end verification is still pending). **Phase 6** items remain deferred. See [root README](../README.md) and [Backend README](../backend/README.md).
> **Frontend Host:** `http://localhost:3000` (`TaxSphere/server.ts` Express + Vite)  
> **Backend Host:** `http://localhost:8080` (`backend/` Spring Boot 3.5 + PostgreSQL + Flyway `V1`–`V7`)

---

## 1. Current Inventory: Frontend vs. Backend

### 1.1 Implemented in `/backend` (`http://localhost:8080/api/v1`)

| Capability | Verified Backend Endpoints | Auth & Consent |
|---|---|---|
| Health | `GET /api/v1/health` | Public |
| Auth | `POST /api/v1/auth/register`, `POST /api/v1/auth/login`, `GET /api/v1/auth/me` | Register/Login public; `/me` Bearer JWT |
| Organizations | `POST/GET /api/v1/organizations`, `GET /organizations/{id}`, `GET/POST /members`, `DELETE /members/{userId}` | Bearer JWT + active membership (`OWNER`/`ADMIN`/`MEMBER`) |
| Consents & Audit | `POST/GET /api/v1/consents/me`, `POST /consents/me/revoke`, org consent equivalents (`CORPORATE_RECONCILIATION`, `PERSONAL_TAX_ADVISORY`, `GIG_TAX_PROCESSING`, `AI_FINANCIAL_CONTEXT`) | Bearer JWT + user or org `OWNER`/`ADMIN` |
| Profile | `GET/PUT /api/v1/profile` | Bearer JWT (user-owned) |
| Personal Finance | CRUD `/api/v1/investments`, `/api/v1/insurance`, `/api/v1/transactions` (paginated + `financialYear` filter), `/api/v1/assets`, `/api/v1/liabilities` | Bearer JWT (user-owned) |
| Individual Tax Inputs | `GET/PUT /api/v1/tax-inputs/individual/salary`, `GET/PUT /api/v1/tax-inputs/individual/deductions` | Bearer JWT + `PERSONAL_TAX_ADVISORY` consent |
| Gig Tax Inputs | `GET/PUT /api/v1/tax-inputs/gig/profile`, CRUD `/streams`, CRUD `/expenses` | Bearer JWT + `GIG_TAX_PROCESSING` consent |
| Corporate Tax Inputs | `GET/PUT /api/v1/organizations/{id}/tax-inputs/summary`, CRUD `/departments`, `GET/PUT /gst-quarters` | Bearer JWT + active org membership + `CORPORATE_RECONCILIATION` |
| Deterministic Engine | `POST /api/v1/calculations/individual`, `POST /api/v1/calculations/gig`, `POST /api/v1/organizations/{id}/calculations/corporate` | Bearer JWT + module consent + Node adapter -> `indianTaxEngine.ts` |
| Local Ollama AI | `GET /api/v1/ai/status`, `POST /api/v1/ai/explanations/individual`, `/gig`, `/organizations/{id}/ai/explanations/corporate` | Bearer JWT + module consent + `AI_FINANCIAL_CONTEXT` (when context attached) |

### 1.2 Missing Backend APIs & Field Gaps (Frontend Workflows Without Backend Equivalent)

1. **Form 16 / Tax Certificate Upload & Persistence**:
   - Frontend (`TaxItrPage.tsx`) currently posts metadata to Express stub `POST /api/documents/form16-validate` (`TaxSphere/server.ts`) and appends `form16Uploads` into `TaxSphereState`.
   - `/backend` has no `/api/v1/documents/**` upload or persistence table.
2. **ITR Checklist, Current ITR Status/Acknowledgement & ITR History**:
   - `itrChecklist`, `itrHistory`, `currentItrStatus`, and `currentItrAckNumber` in `TaxSphereState` have no `/backend` endpoints or Flyway tables yet.
3. **Notification Read State**:
   - `readNotificationIds` has no backend endpoint or table yet.
4. **User Persona Persistence**:
   - `users` (`UserResponse`) stores `id`, `email`, `displayName`, `status`, `createdAt`; it does not store `individual | gig | corporate` workspace persona.
5. **Profile Field Mappings / Validation Differences**:
   - `UserProfile.avatarUrl` is UI-only and absent from `/api/v1/profile`.
   - `UserProfile.gstin` and `UserProfile.cin` belong to `organizations` and `corporate_tax_summaries` in `/backend`, not `user_profiles`.
   - Backend validates `pan` (`^[A-Z]{5}[0-9]{4}[A-Z]$`), `uan` (`^[0-9]{12}$`), and `employerTan` (`^[A-Z]{4}[0-9]{5}[A-Z]$`) strictly, rejecting placeholder text like `"N/A (Self-Employed)"` or `"Multiple Clients"` used by older mock profiles.
   - `TaxDeductionsRequest.otherDeductions80TTA_80G` uses `@JsonProperty("otherDeductions80TTA_80G")` (matches frontend), while `CorporateGstQuarterRequest` uses `PUT` per quarter (`Q1`–`Q4`) rather than replacing the array in one call.
6. **AI Route Contract & Context Scope (Resolved in Phase 5, with Scope Limits)**:
   - `AiAssistantDrawer.tsx` now calls `GET /api/v1/ai/status` and `/api/v1/ai/explanations/{individual|gig}` + `/organizations/{id}/ai/explanations/corporate` instead of the legacy Express `/api/ai/chat` Gemini route.
   - **Remaining AI & Calculation Endpoint Constraints**: `AiExplanationRequest` accepts `{ financialYear, question, includeFinancialContext }` only (single-turn, tax calculations only; no conversation `history` and no portfolio/investment/transaction data). Corporate AI calls require an `organizationId` even when `includeFinancialContext: false`. Individual `/api/v1/calculations/individual` requires both salary structure and tax deductions saved for the FY (`404` if either is missing).
7. **Server-Side Logout / Refresh Tokens / Multi-Account Password Recovery**:
   - `/backend` issues stateless HS256 JWTs (`JWT_EXPIRATION_SECONDS`, default `900`s) with no token revocation blocklist or refresh-token rotation endpoint.
8. **Corporate CSV Invoice/Ledger Reconciliation & Gig Tax Wallet**:
   - Deferred in `/backend` (per earlier phased roadmap) and currently absent from the active frontend UI as well.

---

## 2. Persona-to-Account Mapping Strategy

- **Registered Accounts (`POST /api/v1/auth/register`)**: Stored in PostgreSQL `users`. A newly registered account starts with empty financial data (`isDemoData: false`). Users select their workspace mode (`individual`, `gig`, or `corporate`) in the UI; in later phases, `corporate` binds to `GET/POST /api/v1/organizations`.
- **Synthetic Demo Accounts (Opt-In Seeded in PostgreSQL)**:
  - `aarav.demo@taxsphere.local` -> `individual` workspace
  - `kabir.demo@taxsphere.local` -> `gig` workspace
  - `cfo.demo@synthetic-corp.local` -> `corporate` workspace + `OWNER` of seeded synthetic organization
  - **No hardcoded demo passwords** in source code or frontend bundles; passwords come from environment variables or one-time local generation during explicit seeding.

---

## 3. Routing & Auth Architecture (Express + Vite -> Spring Boot)

- **Same-Origin Proxy on `localhost:3000`**: `TaxSphere/server.ts` proxies all `/api/v1/**` requests to `TAXSPHERE_BACKEND_URL` (default `http://localhost:8080`), preserving HTTP methods, `Authorization` headers, JSON payloads, and status codes, and returning `503 BACKEND_UNAVAILABLE` if Spring Boot is unreachable.
- **CORS**: `backend/src/main/resources/application.yml` already permits `http://localhost:3000,http://localhost:5173`.
- **Token Storage (Localhost Prototype Limitation)**:
  - Access JWT stored in browser `sessionStorage` (`taxsphere_auth_token_v1`) so reloads within the same tab verify via `GET /api/v1/auth/me` while closing the tab clears the token.
  - **Security Limitation**: `sessionStorage` is accessible to same-origin JavaScript (XSS exposure) unlike `HttpOnly; SameSite=Strict` cookies, and logout only discards the client token until its short-lived `exp` expires because `/backend` has no revocation blocklist yet.

---

## 4. Phased Implementation Roadmap

### Phase 1 — Authentication, Proxy Routing & Opt-In Demo Seeding *(Implemented)*
- **Scope**:
  - Express `/api/v1` proxy in `TaxSphere/server.ts` (+ Vite proxy fallback).
  - Backend auth client (`register`, `login`, `me`) + loading, validation, expired-session (`401`), and backend-unavailable (`503`) states in `AuthView` & `FinanceContext`.
  - Remove client-side mock auth / passwordless demo bypass; replace with backend `/api/v1/auth/*` calls.
  - Empty financial workspace initialization on new registrations (`createEmptyUserState`).
  - Preserve legacy browser `localStorage` (`taxsphere_financial_state_v2_*`) untouched with manual JSON export.
  - Add explicit, idempotent backend seed script (`backend/scripts/seed-demo.mjs` + PowerShell wrapper) creating synthetic demo users, organization, consents, profile, finance records, and tax inputs without startup auto-seeding or overwriting existing data.

### Phase 2 — Profile, Organization Binding & Consent Center *(Implemented)*
- Connect `ProfilePage` to `GET/PUT /api/v1/profile` and organization selector/creation (`/api/v1/organizations`) for corporate users.
- Surface explicit consent grant/revoke controls (`/api/v1/consents/me` and `/organizations/{id}/consents`) required before tax-input saves, engine calculations, and AI context sharing.
- Validate PAN/UAN/TAN format constraints in the UI before submission.

### Phase 3 — Personal Finance Persistence (`Investments`, `Insurance`, `Transactions`, `Assets`, `Liabilities`) *(Implemented)*
- Connect `InvestmentsPage`, `InsurancePage`, `TransactionsPage`, `AssetsPage`, `StatementsPage`, `SearchPage`, and `HomeDashboard` metrics/charts to `/api/v1/investments`, `/api/v1/insurance`, `/api/v1/transactions`, `/api/v1/assets`, and `/api/v1/liabilities` (handling pagination for transactions).
- Migrate CRUD flows cleanly off `localStorage` once loaded from PostgreSQL.

### Phase 4 — Tax Inputs & Authoritative Rules Engine Calculations *(Implemented; live browser verification pending)*
- Connect `SalaryPage`, `TaxItrPage`, and `HomeDashboard` calculation displays to `/api/v1/tax-inputs/**` and `/api/v1/calculations/**`.
- Keep `indianTaxEngine.ts` authoritative via `/backend`'s Node adapter (`CalculationEnvelope<T>` metadata + `financialYear`/`assessmentYear`/`ruleVersion` surfaced in UI) and display explicit unavailable/consent/missing-inputs/error states rather than zeroed or stale numbers.

### Phase 5 — Local Ollama AI Explanations (`AiAssistantDrawer`) *(Implemented; live browser verification pending)*
- Switch `AiAssistantDrawer` from Express `/api/ai/chat` to `/api/v1/ai/status` and `/api/v1/ai/explanations/{individual|gig}` + `/organizations/{id}/ai/explanations/corporate`.
- Gate `includeFinancialContext` behind `AI_FINANCIAL_CONTEXT` consent and display `LOCAL_OLLAMA` vs. `DETERMINISTIC_FALLBACK` badges clearly, keeping `deterministicResult` visually separate from narrative explanations.

### Phase 6 — Deferred Persistence Gaps *(Deferred)*
- Add backend endpoints/migrations if needed for Form 16 upload metadata, ITR checklist/history persistence, notification read flags, server-side logout/refresh tokens, and corporate CSV reconciliation / gig Tax Wallet workflows.
