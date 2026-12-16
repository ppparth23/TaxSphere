# TaxSphere Backend (`/backend`)

Clean Java 21 / Spring Boot 3.x + PostgreSQL backend for TaxSphere (Phase 1 Foundation + Phase 2 Auth + Phase 3 Organizations + Phase 4 Consent & Audit + Phase 5A Profile + Phase 5B Personal Finance + Phase 6A Tax-Page Inputs + Phase 6B Local Node Rules-Engine Adapter + Phase 6C Local Ollama Explanations).

> **Current Phase Scope & Security Notice:**  
> Phase 6C adds local Ollama explanations (`/api/v1/ai/status`, `/api/v1/ai/explanations/individual`, `/api/v1/ai/explanations/gig`, `/api/v1/organizations/{organizationId}/ai/explanations/corporate`) gated behind `ConsentPurpose.AI_FINANCIAL_CONTEXT` and deterministic `DETERMINISTIC_FALLBACK` responses when Ollama or the configured model is unavailable. `GET /api/v1/health`, `POST /api/v1/auth/register`, and `POST /api/v1/auth/login` are public; all other endpoints require a valid Bearer JWT.  
> **Frontend Status:** The React + Express frontend in `TaxSphere/` is wired to auth, profile, personal finance, FY tax inputs, calculations (`/api/v1/calculations/**`), and AI endpoints (`/api/v1/ai/**`); live browser end-to-end verification across all flows is still pending. Form 16 upload/ITR checklist persistence, corporate CSV reconciliation, and gig tax wallet workflows remain deferred. See also the [root README](../README.md).

## Prerequisites

- **Java**: JDK 21 (`java -version`)
- **Maven**: 3.9+ (`mvn -version`)
- **PostgreSQL**: Local PostgreSQL 16+ / 18 server running on `localhost:5432` (no cloud deployment or external tunneling required)
- **Node.js**: Node.js `v22.18+` / `v24+` with built-in TypeScript type-stripping (`node -v`) on `PATH` (or configured via `TAXSPHERE_NODE_EXECUTABLE`); no extra `npm install` is required inside `TaxSphere/` to run the Phase 6B adapter.
- **Ollama (Optional, for live LLM phrasing in Phase 6C)**: Local Ollama server on `http://localhost:11434` with the configured model pulled (default `llama3.2:1b`: `ollama pull llama3.2:1b`). If Ollama is stopped or the model is missing, explanation endpoints automatically return a clearly marked `DETERMINISTIC_FALLBACK` response without failing the calculation.

## Local PostgreSQL & Environment Setup

Create a local database and role using `psql` (run as your PostgreSQL superuser, e.g., `postgres`):

```sql
CREATE USER taxsphere_dev WITH PASSWORD '<your_local_password>';
CREATE DATABASE taxsphere OWNER taxsphere_dev;
```

Set the required environment variables (see `.env.example`, never commit real secrets):

**PowerShell:**
```powershell
$env:DB_URL = "jdbc:postgresql://localhost:5432/taxsphere"
$env:DB_USERNAME = "taxsphere_dev"
$env:DB_PASSWORD = "<your_local_password>"
$env:CORS_ALLOWED_ORIGINS = "http://localhost:3000,http://localhost:5173"

# Generate a random >= 32-byte JWT secret for local development
$bytes = New-Object byte[] 48
[System.Security.Cryptography.RandomNumberGenerator]::Fill($bytes)
$env:JWT_SECRET = [Convert]::ToBase64String($bytes)
$env:JWT_EXPIRATION_SECONDS = "900"
```

> **Fail-fast JWT Secret Validation:** The application refuses to start if `JWT_SECRET` is missing, blank, a known placeholder, shorter than 32 UTF-8 bytes (256 bits), or lacks character diversity.

## Build, Test, and Run Commands

From `<repo-root>/backend`:

- **Run automated unit and MockMvc tests** (does not require a running PostgreSQL server; PostgreSQL integration tests skip cleanly unless isolated test DB / DB environment variables are set):
  ```powershell
  mvn test
  ```
- **Run isolated PostgreSQL integration tests** (against a separate disposable database such as `taxsphere_test`, never the `taxsphere` dev database):
  ```powershell
  $env:TAXSPHERE_TEST_DB_URL = "jdbc:postgresql://localhost:5432/taxsphere_test"
  mvn test "-Dtest=PostgresUserProfileIntegrationTest,PostgresPersonalFinanceIntegrationTest,PostgresTaxInputsIntegrationTest,PostgresRulesEngineEndToEndIntegrationTest"
  ```
- **Build package**:
  ```powershell
  mvn package
  ```
- **Run locally against PostgreSQL** (executes Flyway `V1`–`V7` migrations and validates Hibernate schema via `ddl-auto: validate`):
  ```powershell
  mvn spring-boot:run
  ```

## Endpoints (Phase 1 – Phase 6C)

### `GET /api/v1/health` (Public)

Checks application status and live JDBC connectivity to PostgreSQL (`Connection.isValid(2)`). Returns `200 OK` (`status: UP`, `database: UP`) or `503 Service Unavailable` (`status: DEGRADED`, `database: DOWN`).

### `POST /api/v1/auth/register` (Public)

Registers a new user account with normalized lowercase email and BCrypt-hashed password. Does **not** return a JWT token.

- **Request**: `{ "email": "user@example.com", "password": "<min 8 chars>", "displayName": "Priya Nair" }`
- **`201 Created`**: `{ "id": "<uuid>", "email": "user@example.com", "displayName": "Priya Nair", "status": "ACTIVE", "createdAt": "..." }`
- **`409 Conflict`**: `{ "error": "EMAIL_ALREADY_REGISTERED", ... }` on duplicate email.

### `POST /api/v1/auth/login` (Public)

Authenticates email/password against BCrypt hash and issues a short-lived HS256-signed JWT.

- **Request**: `{ "email": "user@example.com", "password": "..." }`
- **`200 OK`**: `{ "accessToken": "<jwt>", "tokenType": "Bearer", "expiresInSeconds": 900, "expiresAt": "...", "user": { ... } }`
- **`401 Unauthorized`**: `{ "error": "INVALID_CREDENTIALS", ... }` on wrong email or password.

### `GET /api/v1/auth/me` (Authenticated — Bearer JWT Required)

- **Header**: `Authorization: Bearer <accessToken>`
- **`200 OK`**: Returns the authenticated `UserResponse` (`id`, `email`, `displayName`, `status`, `createdAt`) without passwords or tokens.
- **`401 Unauthorized`**: Returns `UNAUTHORIZED`, `INVALID_TOKEN`, or `TOKEN_EXPIRED`.

### `POST /api/v1/organizations` (Authenticated — Bearer JWT Required)

Creates a new organization and assigns the creator `OWNER` membership in the same transaction.

- **Request**: `{ "name": "TechVista Cloud Pvt Ltd", "gstin": "29AABCT8492K1Z4", "pan": "AABCT8492K", "tan": "BLRT10492F" }` (`gstin`, `pan`, `tan` are optional)
- **`201 Created`**: `{ "id": "<uuid>", "name": "...", "gstin": "...", "pan": "...", "tan": "...", "status": "ACTIVE", "myRole": "OWNER", "createdAt": "..." }`
- **`409 Conflict`**: `{ "error": "ORGANIZATION_CONFLICT", ... }` if `gstin` is already registered.

### `GET /api/v1/organizations` (Authenticated — Bearer JWT Required)

- **`200 OK`**: Lists active organizations where the authenticated user holds an active membership, including `myRole` (`OWNER`, `ADMIN`, or `MEMBER`).

### `GET /api/v1/organizations/{organizationId}` (Active Member Required)

- **`200 OK`**: Returns the organization details and the caller's server-verified `myRole`.
- **`403 Forbidden`**: Returned if the caller is not an active member (or the organization does not exist).

### `GET /api/v1/organizations/{organizationId}/members` (`OWNER` or `ADMIN` Required)

- **`200 OK`**: Lists active members (`membershipId`, `organizationId`, `userId`, `email`, `displayName`, `role`, `status`, `createdAt`).
- **`403 Forbidden`**: Returned for non-members or callers with `MEMBER` role.

### `POST /api/v1/organizations/{organizationId}/members` (`OWNER` Only)

Adds an existing active user to the organization by email. Does not expose unrestricted user search.

- **Request**: `{ "email": "colleague@example.com", "role": "ADMIN" }` (`role` must be `OWNER`, `ADMIN`, or `MEMBER`)
- **`201 Created`**: Returns `MemberResponse`
- **`403 Forbidden`**: Caller is not an active `OWNER`
- **`404 Not Found`**: No active user exists for the supplied email
- **`409 Conflict`**: `{ "error": "MEMBERSHIP_ALREADY_EXISTS", ... }` if the user already holds an active membership

### `DELETE /api/v1/organizations/{organizationId}/members/{userId}` (`OWNER` Only)

Revokes a member's active membership. Locks the organization row (`SELECT ... FOR UPDATE`) to serialize concurrent membership changes and block removal of the last remaining active `OWNER`.

- **`204 No Content`**: Membership revoked
- **`403 Forbidden`**: Caller is not an active `OWNER`
- **`409 Conflict`**: `{ "error": "LAST_OWNER_CANNOT_BE_REMOVED", ... }` when attempting to remove the last active owner

### Explicit Purpose-Specific Consent (Phase 4)

Supported `ConsentPurpose` values and allowed scopes:

| Purpose | Allowed Scope(s) | Intended Future Module |
|---|---|---|
| `PERSONAL_TAX_ADVISORY` | `USER` | Personal tax profile & deterministic engine advisory |
| `GIG_TAX_PROCESSING` | `USER` | Gig payout tracking, internal tax wallet & advance-tax schedules |
| `CORPORATE_RECONCILIATION` | `ORGANIZATION` | Corporate invoice/ledger CSV ingestion & GST/ITC reconciliation |
| `AI_FINANCIAL_CONTEXT` | `USER`, `ORGANIZATION` | Including verified financial/tax context in AI explanation prompts |

**Authorization & State Transition Rules:**
- **User-scoped consents (`/api/v1/consents/me/**`)**: Only the authenticated `ACTIVE` user may grant, view, or revoke their own `USER`-compatible consents. Supplying `CORPORATE_RECONCILIATION` returns `400 Bad Request`.
- **Organization-scoped consents (`/api/v1/organizations/{organizationId}/consents/**`)**: **Only an active `OWNER` may grant or revoke organization consent** (`ADMIN`, `MEMBER`, and non-members receive `403 Forbidden`). Any active organization member (`OWNER`, `ADMIN`, or `MEMBER`) may view organization consents. Supplying `PERSONAL_TAX_ADVISORY` or `GIG_TAX_PROCESSING` returns `400 Bad Request`.
- **Repeat grants**: Granting when no record exists, when previously `REVOKED`, or when updating `policyVersion` creates/updates the record to `GRANTED` (`201 Created`) and appends a `CONSENT_GRANTED` audit entry. Repeating a grant while already `GRANTED` with the same `policyVersion` returns `200 OK` idempotently without modifying timestamps or writing duplicate audit entries.
- **Repeat revocations**: Revoking a purpose that was never granted returns `404 Not Found`. Revoking an active `GRANTED` record marks it `REVOKED`, records `CONSENT_REVOKED`, returns `200 OK`, and causes subsequent `ConsentService.requireUserConsent(...)` / `requireOrganizationConsent(...)` calls to fail closed with `412 Precondition Failed` (`error: "CONSENT_REQUIRED"`). Repeating a revocation when already `REVOKED` returns `200 OK` idempotently without duplicate audit entries.

#### `POST /api/v1/consents/me` and `POST /api/v1/organizations/{organizationId}/consents`
- **Request**: `{ "purpose": "PERSONAL_TAX_ADVISORY", "policyVersion": "v1", "note": "optional" }` (`policyVersion` defaults to `"v1"`, max 32 chars)
- **`201 Created` / `200 OK`**: `ConsentResponse` (`id`, `scope`, `subjectUserId`, `subjectOrganizationId`, `purpose`, `status`, `policyVersion`, `grantedBy`, `grantedAt`, `revokedBy`, `revokedAt`, `createdAt`, `updatedAt`)

#### `GET /api/v1/consents/me` and `GET /api/v1/consents/me/{purpose}`
- **`200 OK`**: Lists or retrieves the caller's consent records (`404 Not Found` if `{purpose}` has never been recorded).

#### `GET /api/v1/organizations/{organizationId}/consents` and `GET /api/v1/organizations/{organizationId}/consents/{purpose}`
- **`200 OK`**: Lists or retrieves organization consent records (active member required).

#### `POST /api/v1/consents/me/revoke` and `POST /api/v1/organizations/{organizationId}/consents/revoke`
- **Request**: `{ "purpose": "CORPORATE_RECONCILIATION", "reason": "optional" }`
- **`200 OK`**: Updated `ConsentResponse` with `status: "REVOKED"` and `revokedAt` timestamp.

### Transactional Audit Logging (`audit_logs`)

- Important organization, membership, consent, and user-profile mutations (`ORGANIZATION_CREATED`, `ORGANIZATION_MEMBER_ADDED`, `ORGANIZATION_MEMBER_REACTIVATED`, `ORGANIZATION_MEMBER_REMOVED`, `CONSENT_GRANTED`, `CONSENT_REVOKED`, `USER_PROFILE_UPDATED`) participate in the domain transaction (`Propagation.REQUIRED`) so domain changes and audit logs commit or roll back atomically.
- Structured metadata is stored in PostgreSQL `JSONB` and automatically redacted for sensitive keys (`password`, `token`, `secret`, `authorization`, `hash`, `pan`, `salary`, `income`, `amount`, `gstin`, `bank`). Profile audit entries store structural flags only (no PAN, UAN, phone, DOB, TAN, or free-text values).
- **Limitation**: No REST endpoint to query `audit_logs` is exposed; inspect records directly via PostgreSQL or repository/integration tests.

### Current-User Profile Persistence (Phase 5A)

Authorization is bound strictly to `@AuthenticationPrincipal AuthenticatedUser` (`principal.userId()`). There is no `/api/v1/profile/{userId}` route, and any client-supplied `userId`, `id`, `email`, or account-status fields in JSON payloads are ignored.

#### `GET /api/v1/profile` (Authenticated — Bearer JWT Required)
- Returns `UserProfileResponse` for the authenticated `ACTIVE` user.
- If the user has not saved a profile row yet, returns defaults populated from `users` (`email`, `fullName = displayName`, `residencyStatus = "RESIDENT"`, `preferredRegime = "NEW"`, `isMetroCity = false`, `profileInitialized = false`) without creating a DB row on `GET`.

#### `PUT /api/v1/profile` (Authenticated — Bearer JWT Required)
- Creates or updates the `user_profiles` row for the authenticated user (`profileInitialized = true`) without mutating `users.email`, `users.password_hash`, or `users.status`.
- Normalizes `pan` and `employerTan` to trimmed uppercase and validates `fullName` (`2..120`), Indian `phone`, 10-char `pan`, `@Past` `dateOfBirth`, 12-digit `uan`, 10-char `employerTan`, `@PastOrPresent` `joiningDate`, `residencyStatus` (`RESIDENT`/`RNOR`/`NRI`, case-insensitive on input), and `preferredRegime` (`NEW`/`OLD`, case-insensitive on input).
- **Sensitive Data At Rest vs Logging**: In Phase 5A, `pan`, `uan`, `employer_tan`, `phone`, and `date_of_birth` are **not encrypted at rest** at the application/column level (stored as standard PostgreSQL `VARCHAR`/`DATE` columns in `user_profiles`); they are redacted from `UserProfile.toString()`, omitted from application info logs, and excluded from `audit_logs` JSONB metadata.

#### Frontend `UserProfile` Mapping & Integration Blockers

Frontend source inspected: `TaxSphere/src/types/finance.ts`, `TaxSphere/src/pages/ProfilePage.tsx`, `TaxSphere/src/context/FinanceContext.tsx`, `TaxSphere/src/pages/SalaryPage.tsx`, and `TaxSphere/src/data/demoData.ts`.

| Frontend `UserProfile` Field | Where Used in Frontend | Backend API / Column | Status / Notes |
|---|---|---|---|
| `fullName` | `ProfilePage`, `TopNavLayout`, `HomeDashboard`, `StatementsPage`, `AiAssistantDrawer` | `user_profiles.full_name` | Supported (`@NotBlank`, 2–120 chars); defaults from `users.display_name` before first save |
| `email` | `ProfilePage`, `TopNavLayout`, `FinanceContext` | `users.email` (read-only in response) | Returned from `users`; intentionally **not** editable via `PUT /api/v1/profile` |
| `phone` | `ProfilePage` | `user_profiles.phone` | Supported (optional, validated 10–20 chars) |
| `pan` | `ProfilePage`, `StatementsPage`, `TaxItrPage` | `user_profiles.pan` | Supported (optional, uppercase, `^[A-Z]{5}[0-9]{4}[A-Z]$`, redacted from logs) |
| `dateOfBirth` | `ProfilePage` | `user_profiles.date_of_birth` | Supported (optional ISO `YYYY-MM-DD`, must be in the past) |
| `city` | `ProfilePage`, `FinanceContext` (`buildAiFinancialContext`) | `user_profiles.city` | Supported (optional, max 100 chars) |
| `isMetroCity` | `SalaryPage`, `FinanceContext` (`calculateTaxComparison`) | `user_profiles.is_metro_city` | Supported (boolean, default `false`; not yet exposed on `ProfilePage.tsx`) |
| `residencyStatus` | `ProfilePage` (`'Resident' \| 'RNOR' \| 'NRI'`) | `user_profiles.residency_status` | Supported (`RESIDENT` / `RNOR` / `NRI`; accepts `'Resident'` on input) |
| `preferredRegime` | `ProfilePage`, `HomeDashboard`, `TaxItrPage`, `FinanceContext` (`'new' \| 'old'`) | `user_profiles.preferred_regime` | Supported (`NEW` / `OLD`; accepts `'new'` / `'old'` on input) |
| `employerName` | `ProfilePage`, `HomeDashboard`, `SalaryPage`, `FinanceContext` | `user_profiles.employer_name` | Supported (optional, max 150 chars) |
| `designation` | `ProfilePage` | `user_profiles.designation` | Supported (optional, max 120 chars) |
| `employeeId` | `UserProfile` type & `demoData.ts` | `user_profiles.employee_id` | Supported (optional, max 64 chars; not currently rendered in `ProfilePage.tsx`) |
| `uan` | `ProfilePage` (non-corporate) | `user_profiles.uan` | Supported (optional, 12 digits `^[0-9]{12}$`, redacted from logs) |
| `employerTan` | `ProfilePage`, `TaxItrPage` | `user_profiles.employer_tan` | Supported (optional, strict 10-char TAN `^[A-Z]{4}[0-9]{5}[A-Z]$`) |
| `joiningDate` | `UserProfile` type & `demoData.ts` | `user_profiles.joining_date` | Supported (optional ISO `YYYY-MM-DD`, past/present; not rendered in `ProfilePage.tsx`) |
| `gstin` | `ProfilePage` (when `persona === 'corporate'`), `demoData.ts` | **Not on `/api/v1/profile`** | Belongs on `/api/v1/organizations` (`organizations.gstin`) |
| `cin` | `UserProfile` type & `demoData.ts` | **Not on `/api/v1/profile`** | Corporate entity identifier; not modeled on personal `user_profiles` |
| `avatarUrl` | `ProfilePage`, `TopNavLayout` | **Not supported** | Currently points to local PWA bundle assets (`/src/assets/images/...`) |

**Phase 5A Integration Notes (subsequently addressed during Frontend–Backend Integration, except UI-only `avatarUrl`):**
1. **Editable email field on `ProfilePage.tsx`**: `ProfilePage.tsx` lets the user edit `form.email`, whereas `users.email` is the authentication credential identifier and is read-only in `PUT /api/v1/profile`.
2. **Corporate entity fields mixed into personal profile**: When `persona === 'corporate'`, `ProfilePage.tsx` edits `gstin` inside the same form and shows `state.corporate.cin`/`gstin`; entity fields need to route to `/api/v1/organizations` rather than `/api/v1/profile`.
3. **Non-TAN demo text in `demoData.ts`**: The gig persona defaults `employerTan` to `'Multiple Clients (194J / 194O)'`, which will fail strict 10-character TAN validation if submitted verbatim to `PUT /api/v1/profile`.
4. **Local-only session and storage**: `FinanceContext` and `storageApi` still persist profiles in `localStorage` under demo persona keys rather than authenticating via `/api/v1/auth` JWTs and calling `/api/v1/profile`.

### Personal Finance Persistence APIs (Phase 5B)

All Phase 5B endpoints require an `ACTIVE` authenticated user (`@AuthenticationPrincipal AuthenticatedUser`). Ownership is enforced server-side on every query (`findByIdAndUserId`); cross-user lookups/updates/deletes return `404 Not Found`. All list endpoints return `PagedResponse<T>` (`items`, `page`, `size`, `totalElements`, `totalPages`, `hasNext`) with default `size=20` and max `size=100`. Enum inputs accept both canonical uppercase names (e.g. `MUTUAL_FUNDS`) and exact frontend display labels (e.g. `"Mutual Funds"`, `"80D (Self)"`, `"Bank Transfer (NEFT)"`).

| Resource | Endpoints | Optional Filters / Sort |
|---|---|---|
| Investments | `GET /api/v1/investments`, `GET /api/v1/investments/{id}`, `POST /api/v1/investments`, `PUT /api/v1/investments/{id}`, `DELETE /api/v1/investments/{id}` | `?category=...&page=0&size=20` |
| Insurance Policies | `GET /api/v1/insurance`, `GET /api/v1/insurance/{id}`, `POST /api/v1/insurance`, `PUT /api/v1/insurance/{id}`, `DELETE /api/v1/insurance/{id}` | `?category=...&page=0&size=20` |
| Transactions | `GET /api/v1/transactions`, `GET /api/v1/transactions/{id}`, `POST /api/v1/transactions`, `PUT /api/v1/transactions/{id}`, `DELETE /api/v1/transactions/{id}` | `?category=...&type=...&financialYear=FY%202025-26&query=...&sortBy=date\|amount&sortDir=asc\|desc&page=0&size=20` |
| Assets | `GET /api/v1/assets`, `GET /api/v1/assets/{id}`, `POST /api/v1/assets`, `PUT /api/v1/assets/{id}`, `DELETE /api/v1/assets/{id}` | `?page=0&size=20` |
| Liabilities | `GET /api/v1/liabilities`, `GET /api/v1/liabilities/{id}`, `POST /api/v1/liabilities`, `PUT /api/v1/liabilities/{id}`, `DELETE /api/v1/liabilities/{id}` | `?page=0&size=20` |

**Field Mappings & Notes:**
- `InvestmentRecord` -> `investments`: maps all 10 frontend fields (`name`, `category`, `investedAmount`, `currentValue`, `realizedGain`, `investmentDate`, `maturityDate`, `monthlySip`, `taxSection`, `notes`); `InvestmentsPage.tsx` charts (`growthSeries`, `allocationByCategory`) remain client-computed.
- `InsurancePolicy` -> `insurance_policies`: maps all 13 frontend fields; enforces `expiryDate >= startDate` and `renewalDate >= startDate`; `policyNumber` and `nomineeName` are **not encrypted at rest** (redacted from `toString()`, logs, and audit metadata).
- `TransactionRecord` -> `transactions`: maps all 8 frontend fields (`txnDate` exposed as `date`, `amount > 0`, `financialYear` matching `^FY \d{4}-\d{2}$`).
- `AssetRecord` -> `assets` and `LiabilityRecord` -> `liabilities`: map all frontend fields including optional `locationOrInstitution` and `annualInterestPaid`. Aggregate dashboard KPIs (`portfolioSummary`, `insuranceSummary`, `netWorthSummary`) remain client-side in `FinanceContext` until the next integration phase.
- `FinancePage` / `InvestmentsPage` string IDs (`inv-...`, `ins-...`, `txn-...`, `ast-...`, `lia-...`) in `demoData.ts` are frontend-only; backend uses server-generated `UUID` primary keys.

### Tax-Page Financial Inputs (Phase 6A)

All Phase 6A endpoints require explicit consecutive financial-year labels matching `^FY [0-9]{4}-[0-9]{2}$` (e.g., `FY 2025-26`) and echo `financialYear` in every response. Ambiguous labels like `"2026-27"` are rejected with `400 BAD_REQUEST`. No tax calculations are invented in Phase 6A.

- **Individual Salary & Deductions (`ConsentPurpose.PERSONAL_TAX_ADVISORY` required — `412 CONSENT_REQUIRED` if missing/revoked):**
  - `GET /api/v1/tax-inputs/individual/salary?financialYear=FY 2025-26` (`404` if not saved yet) / `PUT /api/v1/tax-inputs/individual/salary` -> persists all 14 `SalaryStructure` fields (`salary_structures`) keyed by `(user_id, financial_year)`.
  - `GET /api/v1/tax-inputs/individual/deductions?financialYear=FY 2025-26` (`404` if not saved yet) / `PUT /api/v1/tax-inputs/individual/deductions` -> persists all 9 `TaxDeductionsInput` fields (`tax_deductions`) keyed by `(user_id, financial_year)`.
- **Gig Profile, Advance Tax, Income Streams & Expenses (`ConsentPurpose.GIG_TAX_PROCESSING` required — `412 CONSENT_REQUIRED` if missing/revoked):**
  - `GET /api/v1/tax-inputs/gig/profile?financialYear=FY 2025-26` / `PUT /api/v1/tax-inputs/gig/profile` -> persists `professionTitle`, `presumptiveScheme` (`44ADA`/`44AD`/`regular`), `gstRegistered`, `gstThreshold`, and `quarterlyAdvancePaid` (`q1Jun`, `q2Sep`, `q3Dec`, `q4Mar`) in `gig_tax_profiles`.
  - `GET /api/v1/tax-inputs/gig/streams?financialYear=FY 2025-26&page=0&size=20`, `POST`, `PUT /{id}`, `DELETE /{id}` -> persists `GigIncomeStream` (`gig_income_streams`); ownership checked via `findByIdAndUserId` (`404` cross-user).
  - `GET /api/v1/tax-inputs/gig/expenses?financialYear=FY 2025-26&page=0&size=20`, `POST`, `PUT /{id}`, `DELETE /{id}` -> persists `GigExpenseRecord` (`gig_expenses`); ownership checked via `findByIdAndUserId`.
- **Corporate Organization-Scoped Inputs (`OrganizationAuthorizationService` + `ConsentPurpose.CORPORATE_RECONCILIATION` required):**
  - Reads require active org membership (`OWNER`, `ADMIN`, or `MEMBER`); writes require `OWNER` or `ADMIN` (`MEMBER` and non-members get `403 FORBIDDEN` before consent is checked).
  - `GET /api/v1/organizations/{organizationId}/tax-inputs/summary?financialYear=FY 2025-26` / `PUT .../summary` -> persists all `CorporateData` summary fields (`corporate_tax_summaries`) including `companyName`, `cin`, `gstin`, `tan`, `incorporationDate`, `taxSection` (`115BAA`/`standard25`/`standard30`), revenue, expenses, depreciation, interest, advance tax, and `tdsReceivable26AS`.
  - `GET /api/v1/organizations/{organizationId}/tax-inputs/departments?financialYear=FY 2025-26&page=0&size=20`, `POST`, `PUT /{departmentId}`, `DELETE /{departmentId}` -> persists `CorporateDepartmentPayroll` (`corporate_payroll_departments`).
  - `GET /api/v1/organizations/{organizationId}/tax-inputs/gst-quarters?financialYear=FY 2025-26`, `PUT .../gst-quarters` -> upserts `Q1`..`Q4` `CorporateGstQuarter` rows (`corporate_gst_quarters`), accepting `"Q1 (Apr–Jun)"` / `"Q1"` and `"Filed (GSTR-3B)"` / `"Due Next Month"` / `"Reconciling"`.

**Frontend Compatibility Gaps:**
- Frontend `FinanceContext` stores a single `state.salary` / `state.gig` / `state.corporate` object per browser workspace and swaps `state.selectedFY` independently, whereas the backend versions all tax inputs per `financialYear` (`(user_id, financial_year)` or `(organization_id, financial_year)`).
- Frontend `CorporateData` holds flat company metadata (`companyName`, `cin`, `gstin`, `tan`) alongside annual financials, whereas the backend also models organization entities in `organizations` (Phase 3); callers should supply the target `organizationId` explicitly.
- Synthetic demo IDs (`gig-1`, `exp-1`, `dept-1`) are replaced with UUIDs, and `Form16Upload`, `ItrChecklistItem`, and `ItrHistoryRecord` remain frontend-local until a subsequent phase.

### Deterministic TypeScript Rules-Engine Adapter & Calculations (Phase 6B)

`TaxRulesEngine` is implemented by `NodeTaxRulesEngineAdapter`, which spawns a **bounded stateless Node.js subprocess** per request running `backend/node-adapter/tax-engine-adapter.mjs` + `tax-engine-loader.mjs` against the unmodified `TaxSphere/src/utils/indianTaxEngine.ts`.

- **Why stateless subprocess**: Avoids background daemon port/lifecycle management and prevents cross-request state leaks while keeping a clean `TaxRulesEngine` boundary for future in-JVM Java replacement.
- **Configuration (`application.yml`)**: `TAXSPHERE_NODE_EXECUTABLE` (default `node`), `TAXSPHERE_RULES_ADAPTER_PATH` (default `node-adapter/tax-engine-adapter.mjs`), `TAXSPHERE_RULES_ENGINE_PATH` (default `../TaxSphere/src/utils/indianTaxEngine.ts`), `TAXSPHERE_RULES_TIMEOUT_MS` (default `5000`).
- **JSON Protocol (stdin/stdout)**: Java sends `{ "enginePath", "operation": "INDIVIDUAL_COMPARISON|GIG_SUMMARY|CORPORATE_SUMMARY", "financialYear", "payload" }` on stdin; adapter returns `{ "ok": true, "metadata": { "engine", "ruleVersion", "financialYear", "assessmentYear" }, "result": ... }` on stdout or `{ "ok": false, "code", "message" }` on error. No sensitive payloads or results are logged.
- **Supported Financial Years**: `FY 2023-24` (`AY 2024-25`), `FY 2024-25` (`AY 2025-26`), `FY 2025-26` (`AY 2026-27`). Unsupported or ambiguous years (e.g., `"2026-27"`, `"FY 2026-27"`) fail closed with `400 UNSUPPORTED_TAX_YEAR`. Missing Node binary, missing script/engine files, or timeouts return `503 RULES_ENGINE_UNAVAILABLE`.

**Calculation Endpoints (`{ "financialYear": "FY 2025-26" }`):**
- `POST /api/v1/calculations/individual` — Active user + `ConsentPurpose.PERSONAL_TAX_ADVISORY` (`412` if missing/revoked); reads saved `salary_structures`, `tax_deductions`, and optional `user_profiles` (`isMetroCity`, `preferredRegime`), returning `CalculationEnvelope<IndividualEngineOutput>`.
- `POST /api/v1/calculations/gig` — Active user + `ConsentPurpose.GIG_TAX_PROCESSING` (`412` if missing/revoked); reads saved `gig_tax_profiles`, `gig_income_streams`, `gig_expenses`, optional `tax_deductions` (defaults to zero if unsaved), and optional `user_profiles.preferredRegime`, returning `CalculationEnvelope<GigEngineOutput>`.
- `POST /api/v1/organizations/{organizationId}/calculations/corporate` — Active org member (`403` for non-members checked before consent) + `ConsentPurpose.CORPORATE_RECONCILIATION` (`412` if missing/revoked); reads `corporate_tax_summaries`, `corporate_payroll_departments`, and `corporate_gst_quarters`, returning `CalculationEnvelope<CorporateEngineOutput>`.

**Mapping & Limitations Note:**
- `calculateCorporateTaxSummary` in `indianTaxEngine.ts` does not consume `financialYear` internally; the backend enforces supported FYs so callers still receive explicit FY/AY metadata and cannot silently compute unconfigured years.
- Advisory output reflects the existing frontend TypeScript prototype formulas (integer rupee `Math.round`, general `<60` Old Regime slab regardless of DOB, `monthlyAvgPayout * 12` annualized gig receipts, no surcharge marginal relief) and has not been legally audited.

### Local Ollama Explanation Integration (Phase 6C)

`TaxExplanationService` grounds user questions in authoritative outputs from `TaxRulesEngine` before calling a local Ollama server (`http://localhost:11434` by default) over bounded HTTP timeouts, keeping LLM prose strictly separate from deterministic tax numbers.

- **Configuration (`application.yml` / `.env.example`)**:
  - `TAXSPHERE_OLLAMA_ENABLED` (default `true`)
  - `OLLAMA_BASE_URL` (default `http://localhost:11434`)
  - `OLLAMA_MODEL` (default `llama3.2:1b`)
  - `OLLAMA_CONNECT_TIMEOUT_MS` (default `1200`)
  - `OLLAMA_READ_TIMEOUT_MS` (default `8000`)
- **Authoritative Separation**: Every explanation response returns `deterministicResult` (exact `CalculationEnvelope<T>` from `TaxRulesEngine` / `indianTaxEngine.ts`, or `null` when `includeFinancialContext=false`) separately from `explanation`, `engine` (`LOCAL_OLLAMA` vs `DETERMINISTIC_FALLBACK`), `fallbackUsed`, `fallbackReason`, and `advisoryDisclaimer`.
- **Fail-Closed Consent & PII Minimization**:
  - `includeFinancialContext` defaults to `true` when omitted. When `true`, the endpoint checks `ConsentPurpose.AI_FINANCIAL_CONTEXT` (`412 CONSENT_REQUIRED` if missing/revoked) in addition to the workflow's module authorization and consent (`PERSONAL_TAX_ADVISORY`, `GIG_TAX_PROCESSING`, or active org membership `403` + `CORPORATE_RECONCILIATION`).
  - Even when `AI_FINANCIAL_CONTEXT` is granted, PII identifiers (`PAN`, `CIN`, `GSTIN`, `TAN`, email, display name) are omitted from Ollama prompts and audit metadata.
  - When `includeFinancialContext` is `false`, no user/org database inputs or deterministic figures are attached to the prompt or returned in `deterministicResult`.
- **Deterministic Fallback**: If Ollama is disabled, unreachable, times out, returns a non-2xx error, or does not have the configured model pulled, `TaxExplanationService` returns `200 OK` with `engine: "DETERMINISTIC_FALLBACK"`, `fallbackUsed: true`, a safe `fallbackReason`, and a structured explanation built strictly from the verified `CalculationEnvelope<T>` figures (or generic educational guidance if `includeFinancialContext=false`).

**Phase 6C Endpoints:**
- `GET /api/v1/ai/status` — Authenticated probe of local Ollama `/api/tags` and configured model availability (does not throw `503` when Ollama is offline; reports `available: false` with reason).
- `POST /api/v1/ai/explanations/individual` — `{ "financialYear": "FY 2025-26", "question": "...", "includeFinancialContext": true }`
- `POST /api/v1/ai/explanations/gig` — `{ "financialYear": "FY 2025-26", "question": "...", "includeFinancialContext": true }`
- `POST /api/v1/organizations/{organizationId}/ai/explanations/corporate` — `{ "financialYear": "FY 2025-26", "question": "...", "includeFinancialContext": true }`

**Phase 6C Limitations:**
- Does not import `TaxSphere/src/main/resources/tax-docs/*.md` RAG snippets into `/backend` yet; prompt context relies strictly on the verified deterministic `CalculationEnvelope<T>` output and the user's question.
- Live Ollama responses vary stochastically by local model capability and are advisory only; deterministic calculations remain authoritative, and neither has been legally audited.
- Gemini / cloud LLM fallback is not wired in `/backend` (local-first localhost prototype only).

### Global Error Format

All handled errors (including `401`/`403` security responses) return `ApiErrorResponse`:

```json
{
  "timestamp": "2026-12-16T07:00:00Z",
  "status": 400,
  "error": "VALIDATION_FAILED",
  "message": "Request validation failed.",
  "path": "/api/v1/auth/register",
  "details": [
    {
      "field": "email",
      "message": "Email must be a valid email address."
    }
  ]
}
```

## Token Expiry & Logout Limitations

- **Short-lived stateless JWTs**: Access tokens expire after `JWT_EXPIRATION_SECONDS` (default `900` seconds / 15 minutes; enforced between `60` and `86400` seconds).
- **No server-side logout/revocation or refresh tokens yet**: Because JWTs are verified statelessly without a token blocklist or refresh-token table in Phase 2, signing out on a client discards the token client-side while the token remains valid until its `exp` timestamp. Token revocation / refresh rotation can be added when session management or audit/revocation storage is introduced in later phases.
- **CSRF**: Disabled because authentication uses `Authorization: Bearer <jwt>` headers rather than browser cookies.

## Frontend Integration & Opt-In Demo Seeding

- **Connected across Phases 1–5**: The frontend (`http://localhost:3000`) proxies `/api/v1/**` via `TaxSphere/server.ts` to `TAXSPHERE_BACKEND_URL` (default `http://localhost:8080`) and connects auth, profile, personal finance CRUD, FY-scoped tax inputs, deterministic calculation displays (`/api/v1/calculations/**`), and local Ollama AI status/explanations (`/api/v1/ai/**`) to Spring Boot + PostgreSQL. Access JWTs are stored in browser `sessionStorage` (`taxsphere_auth_token_v1`) — convenient for localhost development, though vulnerable to same-origin XSS compared to `HttpOnly` cookies. Live browser end-to-end verification of the wired calculation and AI flows is still pending.
- **Remaining client-side / deferred items**: `TaxItrPage` ITR checklist, ITR history/status, `POST /api/documents/form16-validate` metadata stub (`TaxSphere/server.ts`), notification read IDs, `avatarUrl`, corporate CSV reconciliation, and gig Tax Wallet remain client-side or deferred. New registered users initialize with clean empty financial records (`isDemoData: false`), while legacy `taxsphere_financial_state_v2_*` data is preserved untouched with manual export.
- **Explicit, opt-in synthetic demo seed** (never runs on Spring Boot startup):
  ```powershell
  cd <repo-root>\backend
  $env:TAXSPHERE_DEMO_PASSWORD = "<choose_a_local_demo_password_min_8_chars>"
  .\scripts\seed-demo.ps1
  ```
  - Seeds `aarav.demo@taxsphere.local`, `kabir.demo@taxsphere.local`, and `cfo.demo@synthetic-corp.local` (plus synthetic organization, consents, profile, finance records, and tax inputs) via `/api/v1/**` REST calls.
  - Rerunning is idempotent and non-destructive: existing profiles, collections, tax inputs, and organizations are checked first and never overwritten or deleted.
- **Local opt-in demo password recovery** (when existing demo accounts have unknown generated passwords):
  ```powershell
  cd <repo-root>\backend
  # Requires DB_URL, DB_USERNAME, DB_PASSWORD, JWT_SECRET already set in your shell
  $env:TAXSPHERE_DEMO_PASSWORD = "<choose_a_local_demo_password_min_8_chars>"
  .\scripts\recover-demo-passwords.ps1
  .\scripts\seed-demo.ps1
  ```
  - Runs as a non-web Spring profile (`demo-password-reset`, `TAXSPHERE_DEMO_RECOVERY_CONFIRM=true`) so it can execute alongside the live server on `localhost:8080`.
  - Strictly allowlisted to `aarav.demo@taxsphere.local`, `kabir.demo@taxsphere.local`, and `cfo.demo@synthetic-corp.local`; updates only `password_hash` via BCrypt without deleting users, altering financial records, affecting real users, or logging passwords/tokens.
- Sensitive profile, policy, and corporate identifier fields (`pan`, `uan`, `employer_tan`, `phone`, `date_of_birth`, `policy_number`, `nominee_name`, `cin`, `gstin`, `tan`) are stored unencrypted at rest in PostgreSQL columns; they are only redacted from `toString()`, logs, and audit metadata.
- Flyway `V5`–`V7` PostgreSQL integration tests require an isolated test database URL (`TAXSPHERE_TEST_DB_URL`, rejecting `/taxsphere`), plus `DB_USERNAME`, `DB_PASSWORD`, and `JWT_SECRET` exported in your shell.
