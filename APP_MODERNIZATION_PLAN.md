# Mobile app modernization plan

**Review date:** 2026-12-04  
**Scope:** Expo / React Native mobile app, Android and iOS, and the shared TypeScript packages it imports. This repository does not include the backend implementation; backend changes below are proposals to confirm with its API owner.

## Summary

The mobile app already uses a solid base: Expo, React Native, TypeScript, React Hook Form, Zod, Redux Toolkit Query, shared API contracts, Sentry instrumentation, and Firebase Android tester distribution. The main opportunities are to close correctness/security gaps, make shared patterns consistent, improve task flows and accessibility, and add CI around the existing app.

## Component-by-component review

| Component / area | Current state and findings | Recommended changes |
|---|---|---|
| `App.tsx`, `src/Main.tsx`, `src/shared/RehydrationLoader.tsx` | App bootstrap, providers, auth hydration, Sentry user context, status bar, and navigation. | Make restoring-session, signed-out, signed-in, and startup-failure states explicit. Keep access only after rehydration and token validation. Centralize theme/status-bar values and safe-area handling. |
| `src/components/Routes.tsx`, `NavBar.tsx`, `NavigationService.ts` | Auth and app stacks plus three custom tabs. Tab presses navigate by hard-coded route names and do not consistently expose selected/accessibility state. | Use navigator descriptors/state for tab action, selected state, labels, and deep links. Type the navigation service fully. Route session expiry consistently to auth and clear cached user data. |
| `src/pages/Splash.tsx` | Signed-in landing/data preload screen. | Make it a useful home dashboard or reduce its lifetime after preload. Show partial-load/retry states and a primary create-invoice action; avoid blocking the app for optional queries. |
| `src/pages/main/Invoices.tsx` | Invoice list, customer lookup, print/PDF actions, and create action. Uses local list length for a proposed number while the form separately generates a timestamp number; neither is concurrency-safe. Invoice status/search/filter/sort are absent. Initial and refresh states are not clearly separated. | Use server-issued invoice numbers. Add status/date filters, search, sort, status badges, overdue cues, accessible row actions, and consistent loading/error/empty states. Return customer summary with the invoice or avoid fetching all customers for row labels. |
| `src/pages/main/Customers.tsx`, `Items.tsx` | Basic flat lists with add/edit navigation; minimal search/sort and error handling. | Add search, sort, details, and clear empty/error states. Define archive/delete behavior and confirm stock/unit fields reflect actual business needs. Add pagination when server data grows. |
| `src/components/ListView.tsx`, `MainPageHeader.tsx`, `InnerPageHeader.tsx`, `EmptyListPlaceHolder.tsx`, `Loader.tsx`, `Logo.tsx` | Shared list/header/empty/loading UI. Styles mix Tamagui and React Native styles; actions and contextual copy are inconsistent. | Establish shared design tokens and primitives for buttons, fields, cards, status, skeleton, empty/error states. Correct list-specific copy, add accessible labels, pressed/disabled/focus states, and minimum touch targets. |
| `src/pages/form-pages/InvoiceForm.tsx`, `src/features/invoices/components/InvoiceItemRow.tsx` | Invoice form has Zod validation, line items, totals, draft autosave attempt, dirty-exit guard, and export. Confirmed bug: create mode removes its draft and skips restoration, so new invoice drafts cannot recover. Local timestamp-based invoice numbers can collide. Dates use plain text inputs. | Restore drafts for both create and edit, scope by account/invoice, version the draft data, and offer restore/discard. Clear only after successful save/discard. Use platform date pickers, keyboard-safe layout, inline actionable errors, duplicate-submit prevention, and explicit subtotal/discount/tax/total presentation. Use backend totals and numbers as authoritative. |
| `CustomerForm.tsx`, `ItemForm.tsx` | Create/edit forms duplicate field components and validation. Customer form requires email/phone/address although shared customer schema allows them to be blank; item accepts zero price while legacy schema requires positive price. | Establish canonical required/optional rules shared with the API. Add accessible field errors, saving/disabled states, keyboard-aware layouts, and consistent success/error feedback. |
| `src/pages/authentication/Login.tsx`, `SignUp.tsx`, `Profile.tsx` | Authentication and profile forms. Mobile auth schemas trim passwords, which changes the credential if the user enters leading/trailing spaces. Auth persistence currently uses AsyncStorage. | Preserve passwords exactly; normalize only email/name as agreed. Add platform secure token storage, define refresh/logout/revocation behavior, and add password reset/email verification flows. Align profile validation with backend requirements. |
| `src/store/index.ts`, `src/store/slices/*`, `src/store/apis/authApi.ts`, `dataApi.ts`, selectors | RTK Query and Redux state with refresh logic. API boundaries contain many `any` types; auth and data have separate request wrappers; selectors inspect RTK Query internal state. | Type requests/results with `packages/api-contracts`; consolidate typed auth refresh/error handling; use supported selectors; document cache invalidation. Retry only safe operations and set consistent timeout/cancellation policies. |
| `src/types/*`, `src/shared/forms/*`, `src/shared/errors/*`, `src/shared/logger/*` | Domain/API types, multiple Zod schemas, form wrappers, toast/error boundary, redacting logger. `src/types/schemas.ts` contains legacy shapes that conflict with current invoice schema/form rules. | Select one canonical schema per domain and remove obsolete duplicates after confirming consumers. Validate API responses at boundaries, redact credentials and PII, and make errors actionable. |
| `src/features/invoices/utils/calculations.ts`, `src/utils/currencies.utils.ts`, `redux.form.utils.ts`, `general.utils.ts` | Money/date/general utilities; amount handling and formatting are not consistently centralized. | Use integer minor units or a decimal library for arithmetic; format with `Intl.NumberFormat` using currency fraction digits. Define date-only/timezone rules once and agree on discounts/tax/rounding in the domain contract. |
| `src/features/invoices/hooks/useInvoiceExport.ts`, `src/utils/invoicePdf.ts` | Native print/PDF/share document generation. The export hook uses `any`; document data is assembled from invoice, customer, item, and user state. | Use typed immutable invoice snapshots, correct currency precision and localized dates. Escape all user-provided HTML, include configured business/tax fields, and provide progress/error feedback. Verify print/share behavior on both iOS and Android. |
| `src/shared/observability/*` | Sentry user context, API instrumentation, and performance metrics. | Review telemetry for PII, exclude credentials and invoice/customer details, tag release/environment, and define useful alert thresholds and ownership. |
| `packages/api-contracts`, `packages/shared-api` | Used by mobile for endpoints, DTO helpers, token extraction, retry, and refresh coordination. | Make these the canonical API contract and shared auth utilities. Standardize token naming and refresh fields; add typed retry rules that never blindly replay non-idempotent writes. |
| `.github/workflows/firebase-app-distribution.yml`, `app.json`, `eas.json`, `android/`, `ios/` | Android APK distribution is configured; it is not a quality/test workflow. EAS project values are placeholders, and native project files coexist with Expo config. | Add PR quality CI separately. Keep app identity/version/plugins sourced consistently, configure real EAS values only if cloud builds are needed, and document signing, versioning, and build channels. Upgrade SDK/native modules as compatible migrations. Replace starter React logo with app branding. |

## Step-by-step plan

### Phase 1 — Correctness and security

1. Preserve password values exactly and verify email/name normalization against backend behavior.
2. Move native token persistence to SecureStore and test launch, token refresh, expiry, logout, and offline startup paths.
3. Fix invoice create/edit draft recovery, account scoping, draft versioning, restore/discard UX, and save lifecycle.
4. Move invoice number generation to the backend and make creation idempotent.
5. Align form rules, DTOs, and API response types; remove legacy schema conflicts and `any` at API boundaries.
6. Standardize decimal-safe totals, currency precision, and date-only/timezone behavior.
7. Make loading, retry, empty, error, validation, and success states consistent across each screen.

### Phase 2 — Mobile UX and visual refresh

1. Define tokens for color, typography, spacing, surfaces, radius, elevation, and motion.
2. Refresh the home/list hierarchy: page title, primary action, summary/filter area, content, then contextual actions.
3. Improve invoice rows with customer, number, status, due date, and amount hierarchy; use badges and overdue cues.
4. Improve forms with sections, numeric keyboards, native date pickers, inline help, sticky save action, and keyboard-safe scrolling.
5. Add accessibility: screen-reader labels, logical focus order, contrast, dynamic text sizing, reduced motion, and adequate touch targets.
6. Run small-business user sessions and prioritize measured task friction over subjective styling choices.

### Phase 3 — Performance and maintainability

1. Add server pagination, search, filters, and sorting for large customer/item/invoice lists.
2. Avoid fetching all customers/items when screens only need summaries; avoid repeated full refreshes from page headers.
3. Consolidate duplicate form fields, schemas, API wrappers, and money/date formatting.
4. Add offline read access or queued writes only after conflict, retry, and sync states are defined.
5. Upgrade Expo/React Native dependencies in supported increments and check native module compatibility at each step.
6. Track app startup, navigation, list rendering, bundle size, and API latency against practical budgets.

### Phase 4 — Release readiness

1. Add PR CI for install, lint, typecheck, unit/component checks, and Android/iOS build checks as feasible.
2. Add staging smoke flows for auth, invoice create/edit, export, logout, and token refresh.
3. Verify production API HTTPS/environment settings and secret handling.
4. Define app versioning, signing, release channels, rollback, crash/API dashboards, and incident ownership.
5. Roll out accounting/payment behavior behind feature flags where existing users or data may be affected.

## Backend changes to coordinate

The backend is outside this repo. These are API requirements inferred from mobile client behavior, not confirmed backend defects.

1. **Invoice numbers:** generate tenant-scoped invoice numbers transactionally; enforce a unique constraint and return the canonical value.
2. **Idempotency:** accept idempotency keys for invoice create/send so timeouts and safe retries do not create duplicates.
3. **Accounting:** calculate line totals, discounts, taxes, rounding, and totals server-side using decimal-safe arithmetic. Return currency precision and an immutable invoice snapshot for export.
4. **List APIs:** support pagination, search, status/date filters, sorting, and compact related customer/item data.
5. **Auth/session:** define short-lived access tokens, refresh rotation/reuse detection, logout revocation, password reset, email verification, and stable typed refresh DTOs.
6. **Authorization:** scope every record to the authenticated account, validate referenced customer/item ownership, enforce field limits, and rate-limit auth and send operations.
7. **Invoice delivery:** expose send/delivery status and retry-safe errors; record audit events and do not report “sent” before provider acceptance.
8. **Lifecycle/audit:** define delete/archive/void rules, immutable history for issued/paid invoices, status transitions, and item/customer snapshot policy.
9. **Analytics:** add aggregate endpoints once client-side aggregation over complete lists is too slow; define date basis, timezone, statuses, and currency semantics.
10. **Operational contract:** return request IDs and stable machine-readable errors, and publish API version/deprecation policy without leaking personal or financial details.

## Priorities and completion signals

| Priority | Work | Completion signal |
|---|---|---|
| P0 | Secure auth, password handling, invoice draft recovery, server invoice numbering, contract alignment | Credentials persist securely and revoke correctly; create drafts restore; concurrent requests cannot duplicate numbers; client types match API. |
| P1 | Form/list UX, accessible states, money/date correctness | Core flows are usable with assistive technology; matching inputs produce matching totals/dates across devices. |
| P2 | Design system, list search/filter/pagination, performance | Screens share consistent tokens; large lists remain responsive and are not downloaded wholesale. |
| P2 | CI and dependency maintenance | Reproducible checks run on pull requests and compatible upgrades are verified before release. |
| P3 | Offline operation, advanced reports, audit/notification features | Product and backend semantics are defined, instrumented, and released in a controlled rollout. |

## Review limitations

- Backend behavior cannot be verified from this frontend repository, so API items must be checked with its owner.
- This is a source review, not a runtime accessibility/usability audit. Expo Android prebuild succeeds after regenerating the native project; the local APK build still requires an installed/configured Android SDK. The plan itself does not represent full device testing.
- Framework modernization should follow supported releases and compatibility checks, not unreviewed bulk dependency upgrades.
