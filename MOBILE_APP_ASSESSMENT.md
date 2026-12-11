# Mobile App Implementation Assessment

**Assessment date:** 2026-12-09  
**Scope:** Existing mobile repository and the adjacent `misc-njs-invoice-app-backend` source, inspected read-only. The adjacent backend is a likely counterpart, but the deployed server/version and its database have not been verified. Findings involving both repositories therefore describe compatibility with that source, not a confirmed production incident.

**Evidence levels:** **Confirmed** means directly demonstrated from code or a local, isolated check; it does not imply a device or production reproduction. **Risk** means a plausible consequence requiring runtime verification. **Recommendation** means a proposed improvement, not a claim that functionality is broken.

## Executive summary

The app already has Expo, TypeScript, RTK Query, secure credential persistence, form validation, invoice draft recovery, idempotent invoice creation, PDF printing/sharing and a non-trivial backend. Preserve these rather than replace them. The installed React Navigation packages are **v6**, not the v7 stated in the request ([package.json](./package.json)); an upgrade is a separate, optional later change.

Highest priorities are: align invoice save with the backend validator; repair customer address persistence and validation; handle access-token refresh for data requests; reconcile displayed accounting and PDF data with server snapshots; and make all pages of records reachable. Some backend capabilities are present but not exposed in the mobile UI.

## A. Existing architecture overview

- **Bootstrap and native shell:** [index.ts](./index.ts), [App.tsx](./App.tsx) and [src/Main.tsx](./src/Main.tsx) initialize Expo/React Native, gesture handling, Redux, persisted-state gate, Tamagui, error/observability infrastructure and navigation. Native Android and iOS projects are checked in.
- **Navigation:** [Routes.tsx](./src/components/Routes.tsx) selects an auth stack (`login`, `signup`) or authenticated stack (`splash`, `home`, forms, `profile`), with invoice/customer/item bottom tabs. [NavigationService.ts](./src/utils/NavigationService.ts) provides a navigation ref and action helpers. Stack selection follows persisted authentication state.
- **State:** [store/index.ts](./src/store/index.ts) combines persisted `auth`, UI slices for invoice/customer/item, `user`, and `authApi`/`dataApi` RTK Query reducers and middleware. Logout resets API caches. The API cache is not persisted, so this is not full offline data support. The UI slices and selectors coexist with RTK Query; review actual usage before removing any.
- **API:** [authApi.ts](./src/store/apis/authApi.ts) and [dataApi.ts](./src/store/apis/dataApi.ts) use separate `fetchBaseQuery` instances and shared endpoint names; [packages/shared-api](./packages/shared-api) provides token/envelope helpers and refresh mutex. Data queries have tags for invalidation. The auth base query alone implements refresh/retry.
- **Persistence/authentication:** The whole auth slice, including access/refresh tokens and user data, is persisted with Expo SecureStore; a legacy AsyncStorage value is migrated. The UI switches on `isAuthenticated`. Invoice drafts and operation keys are stored separately in AsyncStorage. On logout, auth and RTK Query caches are cleared; draft keys are not cleared by the logout listener.
- **Forms/features:** Login, signup, invoice and profile use React Hook Form with Zod; customer and item forms use local RHF rules instead of the separately defined schemas. Shared form fields exist, but form controls are also duplicated. Invoice calculations and PDF generation are implemented locally.
- **Observability and errors:** Sentry, logger/redaction, latency instrumentation, error boundary, global toast infrastructure, alerts and request retry states exist under [src/shared](./src/shared). Actual use is inconsistent by flow.
- **Backend:** Express routes/controllers, services, repositories, Joi validation, Mongoose models, JWT/refresh sessions, invoice accounting, idempotency, PDF/email delivery, payments and reporting exist in the adjacent repository. The active server entry and route mounting are [server.js](../misc-njs-invoice-app-backend/server.js), [src/app.js](../misc-njs-invoice-app-backend/src/app.js) and [src/routes/index.js](../misc-njs-invoice-app-backend/src/routes/index.js); older root-level controllers also exist and should not be confused with active `src/controllers`.

## B. Screen inventory

| Screen | Existing behavior and limitations | Primary source |
|---|---|---|
| Login | Email/password, inline validation/error and loading; successful auth switches stacks. No recovery entry point. | [Login.tsx](./src/pages/authentication/Login.tsx) |
| Sign up | Name, credentials, phone, address, company, base currency; validation and loading. | [SignUp.tsx](./src/pages/authentication/SignUp.tsx) |
| Splash | Preloads invoices/customers/items, retries and eventually proceeds on failure. | [Splash.tsx](./src/pages/Splash.tsx) |
| Invoices | First invoice page, pull-to-refresh, edit/open, print/PDF, create button. No pagination or search controls. | [Invoices.tsx](./src/pages/main/Invoices.tsx) |
| Customers | First customer page, pull-to-refresh, open/edit and create. | [Customers.tsx](./src/pages/main/Customers.tsx) |
| Items | First item page, pull-to-refresh, open/edit and create. | [Items.tsx](./src/pages/main/Items.tsx) |
| Invoice form | Customer/date/item selection, calculated totals, draft autosave/restore, idempotent save, dirty guard, saved-invoice print/share. Non-draft save disabled; no visible notes, discount, tax or send controls. | [InvoiceForm.tsx](./src/pages/form-pages/InvoiceForm.tsx), [InvoiceItemRow.tsx](./src/features/invoices/components/InvoiceItemRow.tsx) |
| Customer form | Create/edit name, email, phone and address. | [CustomerForm.tsx](./src/pages/form-pages/CustomerForm.tsx) |
| Item form | Create/edit name, price and description. | [ItemForm.tsx](./src/pages/form-pages/ItemForm.tsx) |
| Profile | Edit company, phone, address, currency; logout. No separate business-settings screen. | [Profile.tsx](./src/pages/Profile.tsx) |

## C. Existing API inventory

Backend routes are mounted both under `/api` and legacy unprefixed paths. Mobile paths below omit the configurable base URL; see [endpoints.ts](./packages/api-contracts/src/endpoints.ts), [authApi.ts](./src/store/apis/authApi.ts), [dataApi.ts](./src/store/apis/dataApi.ts) and [backend routes](../misc-njs-invoice-app-backend/src/routes/index.js). Verify the configured base URL against the deployed environment before changing it.

| Area | Backend endpoints available in source | Mobile usage |
|---|---|---|
| Health | `GET /health` | Not observed |
| User | `POST /user/register`, `/login`, `/refresh`, `/password-reset/request`, `/password-reset/confirm`, `/email-verification/request`, `/email-verification/confirm`, `/edit`, `/verify`; `GET /user/user`; `DELETE /user/logout`, `/logout-all` | Register, login, refresh, edit, logout implemented; `getCurrentUser` query defined but no screen subscription found. Recovery, verification and logout-all not exposed. |
| Customers | `POST /customer/create`; `GET /customer/all`, `/:id`, `/statistics/overview`; `PUT`/`DELETE /customer/:id` | List, create and update. |
| Items | `POST /item/create`; `GET /item/all`, `/:id`, `/search`, `/category/:category`; `PUT`/`DELETE /item/:id` | List, create and update. |
| Invoices | `POST /invoice/create`, `/edit`, `/send`; `GET /invoice/all`, `/statistics`, `/:invoiceId`, `/:invoiceId/delivery`; `PUT`/`DELETE /invoice/:invoiceId`; `PATCH /invoice/:invoiceId/status` | List/create/update used; detail, delivery, status and send hooks defined but no invoking screen found. Send body currently differs from backend. |
| Payments | `POST /payment/create`, `/:id/process`; `GET /payment/all`, `/:id`, `/statistics/overview`, `/status/:status`; `PUT /payment/:id/status` | Endpoint constant only; no payment screen or mutation found. |
| Reports and webhook | `GET /reports/invoice-aging`, `/revenue`, `/payments`, `/top-customers`, `/monthly-trends`, `/outstanding-balances`; `POST /webhooks/stripe` | No mobile UI found; webhook is server-to-server. |

Inventory reflects route definitions, **not proof all are reachable**: some static routes are declared after parameter routes (e.g. item `/search` after `/:id`); verify route matching and authorization before adding UI. The `/invoice/send` backend expects `payment`, not `invoiceId`, and requires an idempotency key.

## D. Database model inventory

These are Mongoose definitions in the adjacent backend, not an inspection of a live database or indexes deployed there.

| Model | Purpose / important relationships |
|---|---|
| [User](../misc-njs-invoice-app-backend/models/user.js) | Identity, password, company/contact/currency, roles/permissions and legacy token fields. |
| [Customer](../misc-njs-invoice-app-backend/models/customer.js) | Merchant reference, contact, `addresses[]`, invoice count and total; email indexes exist. |
| [Item](../misc-njs-invoice-app-backend/models/item.js) | Merchant reference, name/description, Decimal128 price, tax rate in basis points. |
| [Invoice](../misc-njs-invoice-app-backend/models/invoice.js) | Merchant/customer/item references; number, dates, Decimal128 lines/totals/tax, currency, statuses, snapshots and payment virtual; merchant-number and idempotency indexes. |
| [Payment](../misc-njs-invoice-app-backend/models/payment.js) | Merchant/invoice references, amounts, currency, status and payment-provider fields. |
| [RefreshToken](../misc-njs-invoice-app-backend/models/refreshToken.js) | User session, token hash/rotation family, revocation and expiry. |
| [AuthActionToken](../misc-njs-invoice-app-backend/models/authActionToken.js) | Hashed, expiring password reset/email verification tokens. |
| [InvoiceCounter](../misc-njs-invoice-app-backend/models/invoiceCounter.js) | Per-merchant invoice number sequence. |
| [IdempotencyRecord](../misc-njs-invoice-app-backend/models/idempotencyRecord.js) | Tenant, operation, key, request hash, lease/result and expiry. |
| [InvoiceDelivery](../misc-njs-invoice-app-backend/models/invoiceDelivery.js) | Invoice/payment/merchant, delivery key, status, provider outcome and errors. |
| [AuditLog](../misc-njs-invoice-app-backend/models/auditLog.js) | Actor, entity, action, metadata and request context. |
| [ProcessedWebhookEvent](../misc-njs-invoice-app-backend/models/processedWebhookEvent.js) | Deduplication of provider events with expiry. |

## E-I. Findings and recommendations

Each item includes the requested current implementation, problem, solution, affected files, dependencies, risk and tests. Dependencies refer to prerequisite work or already-used libraries; no new package is presumed necessary. Paths under `../misc-njs-invoice-app-backend` refer to the adjacent, separate repository and require separate authorization before changes.

### R1 — P0: Invoice save request rejected

- **Status/current:** **Confirmed contract mismatch.** [InvoiceForm.tsx](./src/pages/form-pages/InvoiceForm.tsx) initializes `notes` to `''` and includes it in every create/update payload. Backend [invoiceValidations.js](../misc-njs-invoice-app-backend/src/validations/invoiceValidations.js) rejects unknown fields and does not allow `notes`. A local Joi check rejected the frontend-shaped request with `"notes" is not allowed`; the same request without `notes` passed that validation.
- **Problem:** Saving an invoice against this backend source is rejected before the controller; deployment parity remains unverified.
- **Solution:** Initially omit unsupported `notes` from the request while preserving draft data; if notes are a required business feature, add them via a backward-compatible optional backend schema/model/snapshot/response change and then expose a field.
- **Files:** Invoice form, [api.ts](./src/types/api.ts), backend invoice validation/service/model and tests if adding notes.
- **Dependencies:** Confirm deployed API contract; agree whether notes must persist. No new package.
- **Breaking risk:** Medium; removing payload fields is client-only, whereas adding notes affects storage, historical invoices and PDFs.
- **Tests:** Contract tests for create/update with and without optional notes, validation error rendering, successful save and retry/idempotency, and existing clients.

### R2 — P0: Customer address is not represented by the model

- **Status/current:** **Confirmed source mismatch.** Customer form sends `address`; [customerController.js](../misc-njs-invoice-app-backend/src/controllers/customerController.js) forwards `address`, while [customer.js](../misc-njs-invoice-app-backend/models/customer.js) defines `addresses[]`, not `address`. Constructing the local Mongoose model with `address` produced `addresses: []` and no `address`.
- **Problem:** The supplied address is not represented in a newly constructed model under normal strict Mongoose behavior; creation/update round-trip should be verified against a database. Backend snapshot and mobile PDF may then omit it.
- **Solution:** Preserve existing request `address` and response `addresses[]`; map the scalar consistently to/from the array in backend create/update, with an explicit policy for existing multiple addresses and no destructive migration.
- **Files:** Backend customer controller/service/model/validation/tests; mobile [CustomerForm.tsx](./src/pages/form-pages/CustomerForm.tsx) and export hook as needed.
- **Dependencies:** Decide how a single edited address interacts with existing arrays and how to remediate previously lost data.
- **Breaking risk:** Medium-high for existing customer data and integrations.
- **Tests:** Create, retrieve and edit round trips; empty/legacy/multiple addresses; tenant isolation; invoice snapshot and PDF rendering.

### R3 — P1: Data requests do not refresh expired tokens

- **Status/current:** **Confirmed implementation gap.** [authApi.ts](./src/store/apis/authApi.ts) refreshes and retries after a 401 with a mutex; [dataApi.ts](./src/store/apis/dataApi.ts) only adds the bearer header.
- **Problem:** Customer/item/invoice requests can fail with an expired access token even when a valid refresh token exists; splash uses these data requests.
- **Solution:** Extract one shared authenticated base query used by both APIs, preserving the existing refresh mutex, rotation and outage/logout distinctions; exclude login/register/refresh from inappropriate refresh loops.
- **Files:** Both API modules, [store/index.ts](./src/store/index.ts), shared API helpers.
- **Dependencies:** Existing refresh API and SecureStore; clarify 401/403 semantics against deployed server.
- **Breaking risk:** High for session lifecycle and concurrent requests.
- **Tests:** Expired token on every CRUD path, concurrent 401s and single rotation, revoked refresh, offline/5xx, logout during refresh, no infinite retries and restored sessions.

### R4 — P1: Invoice preview, saved accounting and historical PDFs diverge

- **Status/current:** **Confirmed code divergence.** Form calculations pass tax rate `0` and derive discounts from lines; backend [invoiceService.js](../misc-njs-invoice-app-backend/src/services/invoiceService.js) and [money.js](../misc-njs-invoice-app-backend/src/utils/money.js) calculate tax from item `taxRateBps`, authoritative catalog prices and allocated invoice discount. [useInvoiceExport.ts](./src/features/invoices/hooks/useInvoiceExport.ts) uses current user currency and live customer/catalog data, not `issuedSnapshot`/`snapshot`; it does not read line `unitPrice` and the PDF template omits tax.
- **Problem:** For taxable items, changed profile/catalog data or different invoice currency, displayed totals or printed documents can differ from the saved/issued invoice. Live list lookups may also fail for records outside the first page.
- **Solution:** Treat saved invoice totals, currency and immutable issued snapshot as authoritative for saved documents; use snapshot line prices and tax, with explicit legacy fallback. Align preview with server rules or clearly label it estimated and show the server-confirmed result. Preserve existing print/share flows.
- **Files:** Invoice form/row/calculations, export hook, [invoicePdf.ts](./src/utils/invoicePdf.ts), [domain.ts](./src/types/domain.ts); backend snapshot/PDF contract only if necessary.
- **Dependencies:** R1, confirmed snapshot schema and accounting/rounding policy.
- **Breaking risk:** High: invoices are financial documents; legacy records and historical presentation must not silently change.
- **Tests:** Taxed/untaxed, discounts, zero- and three-decimal currencies, rounding boundaries, changed catalog/customer/profile, deleted/unavailable references, historical snapshots, PDF-vs-server totals and both platforms.

### R5 — P1: Lists and selectors truncate records

- **Status/current:** **Confirmed.** Invoices request `limit: 100, skip: 0`; customer/item queries provide no parameters, while backend controllers default to 50. No load-more control exists; forms and export use those same partial customer/item lists.
- **Problem:** Additional records are inaccessible or cannot be selected, and lookups may render incomplete details. `FlatList` virtualizes rendering but does not fetch further pages.
- **Solution:** Add server-backed pagination/search, clear loading/error/end states and stable IDs; support selection of records outside the first page. Keep existing API routes and sorting semantics.
- **Files:** [dataApi.ts](./src/store/apis/dataApi.ts), three list screens, invoice form/export; backend list response metadata if needed.
- **Dependencies:** Verify customer/item count/has-more contract and backend route behavior; R4 for document lookups.
- **Breaking risk:** Medium; cache keys, duplicates, refreshed pagination and selection could regress.
- **Tests:** At least 101 invoices and 51 customers/items, pagination boundaries, search, refresh, failed next page, duplicate prevention and selection beyond first page.

### R6 — P1: Invoice draft and idempotency recovery gaps

- **Status/current:** **Confirmed implementation details; failure consequences are risks.** [InvoiceForm.tsx](./src/pages/form-pages/InvoiceForm.tsx) stores draft and request key in AsyncStorage, silently ignores autosave/read errors, writes a `:server-id` after successful create but does not read it, and performs local cleanup inside the save `try`.
- **Problem:** A local storage failure after server success can be reported as a save failure; subsequent changed requests may lose the existing invoice association. Drafts contain customer/invoice details and remain after logout; concurrent async saves and account identity fallback `unknown` merit testing.
- **Solution:** Separate server success from local cleanup errors; recover persisted identity and operation state safely, surface draft failures and define account-scoped retention/cleanup. Do not silently drop recoverable drafts.
- **Files:** Invoice form, [store/index.ts](./src/store/index.ts), draft-related helpers/tests.
- **Dependencies:** Backend idempotency behavior, product retention/privacy policy and R1.
- **Breaking risk:** High for duplicate invoices and unsaved work.
- **Tests:** Interrupted create before/after server response, timeout/retry with same key, storage failures, app restart, account switch/logout, draft restore/discard and no duplicate creates.

### R7 — P1: Customer validation differs across layers

- **Status/current:** **Confirmed.** Mobile form and backend Joi accept a two-character customer name, but the Mongoose model requires four. A local `validateSync()` rejected a two-character name. [schemas.ts](./src/types/schemas.ts) also defines customer rules that differ from the actual form and backend.
- **Problem:** Inputs accepted in the UI and request validation can fail persistence; multiple rules drift.
- **Solution:** Agree one compatible validation contract and align active form, Joi and Mongoose without weakening existing stored-data constraints unintentionally. Reuse an existing schema or shared form components rather than inventing another validation layer.
- **Files:** Customer form, mobile schemas, backend customer validations/model/tests.
- **Dependencies:** Product/API decision on accepted name length; R2.
- **Breaking risk:** Medium; changing minimums can affect clients and historical data.
- **Tests:** Boundary lengths, whitespace, contact/address requirements and errors at UI, HTTP and model layers.

### R8 — P1: Sending and payment workflows are not integrated

- **Status/current:** **Confirmed.** `sendInvoice` sends `{ invoiceId }`, but backend [invoiceValidations.js](../misc-njs-invoice-app-backend/src/validations/invoiceValidations.js) requires `{ payment }`; local Joi validation rejected the mobile shape. No screen invokes the send hook. Backend payment, delivery and reporting routes already exist.
- **Problem:** Enabling the existing hook as-is would fail with this backend; users have no mobile payment/send/status workflow.
- **Solution:** Before adding UI, agree on the existing payment-based send contract, obtain the correct payment ID and retain idempotency/delivery-status handling. If invoice-ID sending is desired, add it as a backward-compatible backend extension rather than replacing the payment contract.
- **Files:** Mobile [dataApi.ts](./src/store/apis/dataApi.ts), DTOs and invoice screens; backend validation/controller/service only for an agreed extension.
- **Dependencies:** R1/R4, payment lifecycle, provider configuration and permissions.
- **Breaking risk:** High: duplicate emails, financial state and legacy integrations.
- **Tests:** Payment association, authorization, send success/failure/unknown outcome, same-key retry, delivery status, legacy clients and no duplicate delivery.

### R9 — P2: Profile refresh and session error feedback

- **Status/current:** **Confirmed implementation gap.** Profile invalidates the `User` tag on focus, but the screen does not subscribe to `useGetCurrentUserQuery`, and the query itself does not dispatch the returned user into auth. Login/register validate successful response data inside `onQueryStarted`; malformed success is logged there while the mutation can still resolve successfully.
- **Problem:** Profile focus does not guarantee fresh displayed user data; malformed successful authentication responses can leave the user on the form without a visible error.
- **Solution:** Explicitly fetch and reconcile the profile on focus, preserving in-progress edits; validate authentication response at the mutation boundary so errors reach the form.
- **Files:** [Profile.tsx](./src/pages/Profile.tsx), [authApi.ts](./src/store/apis/authApi.ts), auth types/slice.
- **Dependencies:** Confirm response envelope and session policy; R3.
- **Breaking risk:** Medium for user data, navigation and offline behavior.
- **Tests:** Server-side profile changes, focus during unsaved edits, malformed responses, login/register failures, refresh/logout and offline profile.

### R10 — P2: Form, loading and error consistency

- **Status/current:** **Confirmed.** Customer/item forms duplicate `FormField`; shared [TextInputField.tsx](./src/shared/forms/fields/TextInputField.tsx) exists. Forms use different validation mechanisms. Customer/item/profile save buttons are not explicitly disabled during mutations; list errors are rendered only through `ListEmptyComponent`; invoice customer/item queries default failures to empty arrays. Item price uses `parseFloat`, accepting numeric prefixes such as `12abc`.
- **Problem:** Possible repeated submissions, hidden refetch/selection errors and inconsistent validation/feedback.
- **Solution:** Incrementally reuse typed shared fields and active schemas, validate complete decimal input, disable duplicate submissions and show contextual loading/retry states while preserving cached content.
- **Files:** Customer/item/invoice/profile forms, list screens, shared form and error components.
- **Dependencies:** R7 and agreed server validation; no new package.
- **Breaking risk:** Medium for form behavior and existing validation.
- **Tests:** Double tap, invalid decimal, initial vs refetch failure, partial lookup failure, retry, keyboard interaction and existing create/edit paths.

### R11 — P2: PDF sharing availability and privacy

- **Status/current:** **Confirmed.** [invoicePdf.ts](./src/utils/invoicePdf.ts) generates a local PDF and invokes the native share sheet only if sharing is available; otherwise it returns without feedback. HTML interpolation is escaped. The label says “Download PDF”, but no explicit destination/save operation is implemented.
- **Problem:** Unsupported sharing can look successful without delivering a file; generated files contain business/customer data and cleanup/retention is not explicit.
- **Solution:** Preserve print/share; explain unavailable sharing and distinguish sharing from saving. Define safe temporary-file retention and cleanup compatible with both platforms, after checking Expo behavior.
- **Files:** PDF utility, export hook, invoice actions and any directly related documentation.
- **Dependencies:** R4 and platform file lifecycle investigation; avoid a new file-system package unless necessary.
- **Breaking risk:** Medium for sharing/print and generated-file lifecycle.
- **Tests:** iOS/Android sharing available/unavailable, cancellation, print failure, special HTML characters, file existence and cleanup without deleting shared files prematurely.

### R12 — P2: Accessibility and interaction semantics

- **Status/current:** **Confirmed limited explicit semantics.** [NavBar.tsx](./src/components/NavBar.tsx) and [ListView.tsx](./src/components/ListView.tsx) use pressables without explicit roles/selected state; add buttons display only `+`. Some controls already have accessibility labels or roles.
- **Problem:** Screen-reader users may not hear control purpose or selected tab; small action targets and validation announcements need device evaluation.
- **Solution:** Add meaningful labels, roles, selected/disabled states and error associations; verify focus order, scalable text, contrast and minimum touch targets without changing navigation behavior.
- **Files:** Navbar, list row, form fields, three list screens, headers and error components.
- **Dependencies:** Existing React Native accessibility APIs; no new package.
- **Breaking risk:** Low-medium for custom tab interactions.
- **Tests:** VoiceOver/TalkBack, dynamic type, keyboard focus, selected tab and announced validation/loading/errors.

### R13 — P2: Types and response handling mask contract errors

- **Status/current:** **Confirmed.** Strict TypeScript checking is enabled, but invoice UI/export use `any` and casts; invoice `customer`/line types do not fully represent populated records and `unitPrice`. `listFrom` in [dataApi.ts](./src/store/apis/dataApi.ts) returns `[]` for unexpected response shapes.
- **Problem:** Contract drift can become an empty-list success state or incorrect financial display rather than an actionable error.
- **Solution:** Define precise wire DTOs and normalized view models for object IDs, Decimal128 strings, snapshots and envelopes. Validate boundaries using existing Zod where appropriate and surface malformed responses.
- **Files:** [domain.ts](./src/types/domain.ts), [api.ts](./src/types/api.ts), APIs, forms and export.
- **Dependencies:** Confirm real server response shapes; R4/R5.
- **Breaking risk:** Medium; stricter validation may reveal legacy payload variants.
- **Tests:** Supported legacy/current envelopes, populated/unpopulated references, decimal strings, malformed payloads and typecheck.

### R14 — P2: Security and operational guardrails

- **Status/current:** **Confirmed mechanisms and risks, not an exploit finding.** SecureStore stores auth; invoice drafts use unencrypted AsyncStorage. Production default URL is HTTPS, while development uses HTTP and environment/config can override it ([env.ts](./src/config/env.ts)). Backend uses authentication, validation, Helmet, rate limiting, tenant checks and refresh-token storage. Backend customer-service failure logging includes customer data; mobile logging has token/password redaction but its key list does not cover all personal fields.
- **Problem:** Draft data may remain on a shared device; unsafe production endpoint overrides and sensitive logging are possible configuration/privacy risks.
- **Solution:** Define draft retention and data classification, prevent or explicitly gate cleartext production endpoints, and minimize/redact personal data in both log pipelines. Review SecureStore size/error handling and session invalidation without weakening existing offline logout.
- **Files:** Invoice form, [env.ts](./src/config/env.ts), mobile logger/observability, backend customer service/logger and deployment configuration.
- **Dependencies:** Privacy/retention policy, approved deployment environments; R6.
- **Breaking risk:** Medium; stricter URL rules can affect development and staging.
- **Tests:** Release vs development endpoint selection, credential/PII redaction, logout/account switching, storage errors, offline behavior and platform transport checks.

### R15 — P3: Optional business capabilities and navigation modernization

- **Status/current:** **Recommendation, not a defect.** Backend defines recovery, email verification, payment/reporting and invoice lifecycle endpoints; mobile lacks corresponding screens. Customer/item delete and invoice filtering are not exposed. React Navigation v6 already works as the current architecture; v7 is not installed.
- **Problem:** Users cannot access those capabilities from mobile; actual business priority and backend operational readiness are unverified.
- **Solution:** Prioritize password recovery/verification, invoice search/status and payment/delivery UX with product owners. Introduce each behind compatible API contracts; upgrade React Navigation only in a separate, tested increment, not a rewrite.
- **Files:** Relevant auth/invoice screens, navigation/types, RTK Query modules; backend routes/services only when a compatibility gap is verified.
- **Dependencies:** Product decisions, R3/R5/R8, endpoint authorization and deployed backend verification. No new dependencies unless independently justified; navigation upgrade would intentionally change existing versions.
- **Breaking risk:** Medium-high depending on feature and navigation upgrade.
- **Tests:** Per-feature API contracts, permissions, deep links, back-stack/tab behavior, session restoration and iOS/Android regression.

## J. Incremental implementation roadmap

1. **Baseline and compatibility gate:** Confirm deployed backend revision, base URL and representative anonymized payloads. Establish runnable frontend tests, backend contract tests and device smoke flows. No source rewrite or dependency upgrades.
2. **Restore core correctness (R1, R2, R7):** Align invoice and customer contracts; separately deploy backward-compatible backend changes with migration/rollback plans. Verify create/edit round trips.
3. **Session and recovery reliability (R3, R6, R9):** Share refresh logic and harden drafts/idempotency. Validate concurrent requests, failures and account switching before release.
4. **Financial fidelity and document integrity (R4, R11):** Reconcile server accounting and immutable snapshots, then verify platform print/share and legacy invoices. Obtain financial owner sign-off.
5. **Scale and usability (R5, R10, R12, R13, R14):** Add pagination, consistent errors, accessibility, typed boundaries and privacy/transport guardrails in small independent releases.
6. **Optional capabilities (R8, R15):** Integrate existing payment/send/recovery/reporting APIs only after product and API decisions; consider React Navigation v7 as a separately gated upgrade.

**Release gates:** preserve existing endpoints and old-client compatibility, exercise real iOS/Android devices, retain rollback for backend/data changes, and compare persisted monetary amounts and PDFs against server-authoritative snapshots. Do not claim parity until integration tests pass.

## Validation and limitations

- `npm run typecheck` passed. The TypeScript configuration excludes `__tests__`; this does not prove tests compile or pass.
- The frontend manifest has no `test` script; the existing [schema.test.ts](./__tests__/schema.test.ts) uses legacy invoice field names incompatible with the current schema, and [calculations.test.ts](./__tests__/calculations.test.ts) uses casts. No frontend or backend test suite, app runtime, device, live server, MongoDB, accessibility audit or PDF output was exercised.
- Local backend Joi checks confirmed the invoice `notes` and send-body mismatches. An isolated Mongoose construction/validation check confirmed the customer address/name schema mismatch; no database was accessed.
- Local automated dependency assessment was **partial**: its pinned `npm-check-updates` tool was not cached and offline execution returned `ENOTCACHED`. No dependency update or CVE scan was completed; no conclusion about vulnerability or upgrade status should be drawn. The assessment artifact verifier could not pass because the required canonical report was not generated.
- API route inventory is source-based; endpoint reachability, deployment version, data integrity, performance, security and business requirements require follow-up verification. Existing security measures are not evidence of a complete security audit.
