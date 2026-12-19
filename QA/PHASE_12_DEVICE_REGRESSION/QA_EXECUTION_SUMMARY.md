# QA execution summary — Phase 12 device regression

Date: 2026-12-19 (IST). Independent QA execution; no source, backend, configuration or financial data modified. No commits, pushes or deployment. Only the dedicated QA directory was created. The initial phone authorization prompt was accepted before device execution.

## Overall verdict

**REJECTED — not ready for release.** High defects D-01 (no invoice issue action in UI) and D-02 (frontend invoice-send body incompatible with active backend) prevent an end-to-end supported invoice workflow. Authenticated read-only checks were later completed with the supplied account; financial mutations and the full journey remain unverified because the backend is production and no approved non-production environment was provided.

## Totals

| Metric | Result |
|---|---:|
| Inventory cases | 112 |
| Executed inventory cases (PASS + FAIL) | 35 |
| PASS | 29 |
| FAIL | 6 |
| BLOCKED | 70 |
| NOT TESTED | 7 |
| NOT APPLICABLE case statuses | 0 |
| Critical / High / Medium / Low defects | 0 / 2 / 2 / 0 |

Case counts include real-device, automated, source/contract execution and safe anonymous HTTP; a group may contain several scenarios. `FAIL` counts case occurrences, not distinct defects: D-01/D-02/D-03 recur in phase and integration cases. `NOT APPLICABLE` is used for matrix evidence types only, not a case result. Automated suite assertions below are separate from inventory cases and must not be added to those counts.

## Environment and device

- Frontend: `D:\Misc Projects\misc-reactnative-invoice-app-client`; `package.json` 1.0.0; `app.json` package `com.invoiceappclient`.
- Backend: `D:\Misc Projects\misc-njs-invoice-app-backend`; active source `src/`; production health explicitly returned `environment:"production"`, version 1.0.0.
- Android: `RZ8R30NP83J`, Samsung SM-A315F, Android 12/API 31, 1080×2400, ABI arm64-v8a, font scale 1.3, 71G available. Installed app 1.0.0 (code 1), first install 2026-12-11, last update 2026-12-15.
- The initial run was signed out; no approved account or non-production data was supplied then. The continuation used credentials explicitly supplied by the user; no business data was mutated.
- Metro: no ADB reverse/forward mappings; host 8081 closed. Existing native package launched independently. No server or deployment started.
- iOS: Windows host; `xcrun` unavailable; no iOS device/simulator testing claimed.

## Automated commands and results

| Command | Result | Suites / tests | Warnings / limitations |
|---|---|---|---|
| `npm run typecheck` | PASS (exit 0) | TypeScript, no emitted files | Also passed inside CI |
| `npm run test:ci` | PASS (exit 0) | 26 Jest suites, 133 passed, 0 failed/skipped; 64 Node tests passed, 0 failed/skipped; 0 snapshots | Jest 85.356 s; Node 5.4825701 s. Jest warned: worker force-exited due to possible test leakage/teardown; not a reported test failure |
| Backend `npm test -- --runTestsByPath tests/payment.test.js tests/qaPaymentStandalone.test.js tests/paymentRefundIntegrity.test.js tests/paymentWebhookSignature.test.js` | PASS (exit 0) | 3 passed suites, 1 skipped; 13 passed tests, 1 skipped, 0 failed | 6.698 s; `QA_INTERNAL` opt-in standalone DB suite skipped; Winston no-transports and dotenv count warnings; mocks only |
| `npm run e2e:maestro` | BLOCKED (exit 1) | 0 executed; no suites/test counts | `maestro` not recognized; checked PATH and usual user bin |
| `npx expo export --platform android --output-dir <session>/qa-export` | PASS (exit 0) | 2,784 modules, 8.6 MB HBC; 81,915 ms | Sentry organization/project config warning; JS bundle only, not APK or signing |
| `git diff --check` | PASS (exit 0) | N/A | QA files are untracked, so this checks existing tracked diff only |
| `adb devices -l` and Android probes | PASS after authorization | 1 authorized phone | Initial unauthorized state resolved with phone prompt |
| Local active Joi contract probes | 2 scenarios failed; other supported values pass | Status list and invoice send body | No HTTP mutations or provider/email operations |
| Anonymous production `GET /health?format=json`, `/api/invoice/all`, `/api/payment/all` | PASS | 200 health; 401/401 protected reads | No token or data; production established |

No npm `lint` or `build` script exists. Android JS bundle export was executed; native `assembleRelease` was not run because all `ANDROID_RELEASE_*` variables were absent. `plugins/releaseSigning.gradle` guards against missing config/debug-key fallback. `npm run android` would run/install a native app; it was not invoked because no deployment/installation was requested.

## Coverage and findings

- Phases 1–12 are covered in `QA_TEST_CASES.md` and `QA_REGRESSION_MATRIX.md`.
- Initial real-device scope: cold/warm launch, login empty/invalid validation, password visibility toggle, forgot navigation/empty validation, signup navigation, theme Light/Dark/System and Light persistence after restart; limited foreground/crash scan. Authenticated continuation scope is listed below.
- Backend integration: public health and anonymous protected reads; local contract probes and targeted mocked backend tests. No authenticated data, idempotency concurrency, settlement, cross-merchant or refund event was exercised against a live database.
- Financial: automated frontend financial tests passed; real API/device financial integrity remains unverified.
- Accessibility: input/button labels and password toggle observed; TalkBack not installed; authenticated UI and sort/card/FAB clipping unverified.
- Performance/stability: cold 1,577/1,611 ms; warm 95 ms; no app crash/ANR observed in sampled logs. No authenticated list/search/PDF/memory timing.
- Supplied screenshots: none attached; only the pasted requirements. Login/signup screenshots were captured in `evidence/`.

## Release blockers and recommended fixes

1. D-01 (High): wire supported invoice issue action; manual payment UI requires issued status.
2. D-02 (High): align frontend invoice send body with active backend `payment` field and reconcile stale API overview.
3. D-03 (Medium): remove/disable Sent and Cancelled filters or explicitly add backend support.
4. D-04 (Medium): if item tax editing is in scope, expose backend-supported update-only `taxRateBps`; do not assume creation supports it.
5. Provide approved non-production API, QA account/data, and inert mail/provider setup for authenticated financial/PDF workflows.
6. Provide signing configuration securely and native release verification; install/configure Maestro and TalkBack in an approved environment if needed.
7. Verify authenticated sort/card/FAB layout, accessibility and runtime under 1.3 font scale.

See `QA_DEFECTS.md`, `QA_DEVICE_VERIFICATION.md`, `QA_API_INTEGRATION.md`, and `QA_RELEASE_SIGNOFF.md`. Sanitized command output is preserved in `evidence/command-results.txt`.

## Authenticated read-only continuation

The above totals describe the initial 112-case run. The supplied account was subsequently used on the authorized device and for read-only API requests; no business data was mutated. See `QA_AUTHENTICATED_READONLY_ADDENDUM.md` for 17 additional cases and `evidence/authenticated-api-safe.txt`.

Combined totals: 129 cases; 39 PASS, 10 FAIL, 73 BLOCKED, 7 NOT TESTED; 49 executed. Distinct defects: 0 Critical, 2 High, 4 Medium, 0 Low. D-03 was reproduced on-device; D-05 (invoice/customer sort clipping) and D-06 (FAB overlaps DRAFT badge) are new medium defects. The production statistics endpoint returned `409 ACCOUNTING_RECONCILIATION_REQUIRED`; UI safely displayed unavailable and retry, but statistics comparison is blocked.
