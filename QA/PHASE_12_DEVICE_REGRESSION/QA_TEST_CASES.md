# QA test cases — Phase 12 device regression

Execution date: 2026-12-19 (IST). The case IDs below are the complete execution inventory for this run. A grouped scenario is one case, not one case per listed boundary; the inventory explicitly names the boundaries. Status is evidence-based, never inferred from implementation. `D` = real device; `A` = automated test; `S` = source/contract execution; `P` = public production read-only; `B` = blocked; `N` = not executed. A source-verified failure is not claimed as a device reproduction. Cases not attempted are marked NOT TESTED; cases known to need unavailable approval, credentials, tooling or data are BLOCKED. PASS/FAIL constitute executed inventory cases; automated suite assertions are counted separately in the execution summary.

Defect severity for every case: PASS, BLOCKED and NOT TESTED cases have no observed defect severity (`N/A`; a blocker is not an application defect). FAIL cases: P03-02 and P8A-04 = Medium (D-03); P05-04 = Medium (D-04); P06-03 = High (D-01); P8A-05 = High (D-02); P12-03 = High (D-01/D-02).

Authenticated continuation: 17 additional uniquely identified cases R01–R17 are recorded in `QA_AUTHENTICATED_READONLY_ADDENDUM.md`. They include real-device reproductions of D-03 and new D-05/D-06 visual defects.

## Phase 1 — Design system and authentication

| ID | Module / scenario | Preconditions | Steps | Expected | Actual | Status | Evidence |
|---|---|---|---|---|---|---|---|
| P01-01 | Auth / cold launch and foreground | Authorized phone; package installed | Force-stop; launch MainActivity; inspect foreground and UI | App launches without a crash and shows login | COLD launch 1,577 ms initially and 1,611 ms after restart; login visible | PASS | D: launch output; `evidence/login-restart.xml` |
| P01-02 | Theme / light-dark-system | Login; original Light preference | Toggle Light → Dark → System → Light; inspect labels and screenshots | Theme label and rendering change; restore original preference | Dark/System/Light observed; dark screenshot captured; Light restored | PASS | D: `evidence/login-dark.png`, `login-dark.xml`, `login-system.xml`, `login-restored-light.xml` |
| P01-03 | Theme / restart persistence | Light explicitly selected | Force-stop and cold-launch | Restored Light preference | Theme: Light after restart | PASS | D: `evidence/login-restart.xml` |
| P01-04 | Login / empty email and password | Login; empty fields | Tap Sign In | Email is required; Password is required; no crash | Both exact messages visible | PASS | D: `evidence/login-empty.xml` |
| P01-05 | Login / malformed email | Login; empty password | Enter `not-an-email`; tap Sign In | Invalid email format; password remains required | Both observed | PASS | D: `evidence/login-invalid.xml` |
| P01-06 | Login / password visibility | Login; password empty | Tap Show password, inspect accessibility tree, then hide | Label changes Show → Hide and password property changes | Hide password label appeared; second tap restored visibility state | PASS | D: `evidence/password-show.xml` |
| P01-07 | Recovery / navigation and empty email | Login | Tap Forgot Password; submit empty; tap Back to Login | Recovery opens, Email is required, returns to login | All observed | PASS | D: `evidence/forgot-initial.xml`, `forgot-empty.xml`, `login-return.xml` |
| P01-08 | Signup / navigation and required labels | Login | Tap Sign up; inspect fields; back | Create Account; required name, email, phone, address visible | Observed; no account created | PASS | D: `evidence/signup.png`, `signup.xml` |
| P01-09 | Login / valid, incorrect password, unknown email, whitespace, repeated taps | Approved QA account/environment | Log in, then exercise incorrect/unknown credentials, whitespace and repeated taps | Correct auth navigation, safe errors, no duplicate requests | Not run; production and no approved account | BLOCKED | B: production health and no approved QA account |
| P01-10 | Login / offline, timeout, 5xx and recovery | Approved environment/network fault control | Disable network; inject timeout/5xx; retry after restoration | Safe errors; no crash/duplicate requests | Not run | BLOCKED | B: production; no fault-injection approval |
| P01-11 | Signup / validation, duplicate, actual submission | Approved QA account/data | Exercise required/invalid fields and duplicate submission | Safe validation; no production mutation | Not run | BLOCKED | B: production; no QA account |
| P01-12 | Recovery / invalid, generic response, reset link, delivery | Approved QA account/inert mail | Submit invalid and approved email; follow safe reset token | Generic success and safe reset errors; no external email in production | Not run | BLOCKED | B: no approved inert mail or account |
| P01-13 | Auth / logout, persistence, token expiry and protected routes | Approved signed-in QA account | Login, restart, expire token, logout, revisit protected routes | Session restoration and safe unauthorized handling | Not run | BLOCKED | B: production and signed-out phone |
| P01-14 | Theme / device appearance follows System | Device appearance can be changed safely | Select System; switch Android appearance; restore original | App follows device | Only System selection observed; device appearance not changed | NOT TESTED | D: `evidence/login-system.xml` only proves selection |
| P01-15 | Theme / storage failure and recovery | Controlled local persistence fault | Inject AsyncStorage failure; retry; restore | Clear error and prior preference restoration | Not run | NOT TESTED | N: no controlled fault setup |
| P01-16 | Splash / visual appearance and transition | Authorized phone | Record cold launch from initial frame; inspect splash/transition | Splash appears and transitions without clipping | Only login foreground observed; splash not separately captured | NOT TESTED | N: no recording from initial frame |
| P01-17 | Metro / development connectivity | Device and host tooling | Check `adb reverse --list` and host 8081 | Verify whether Metro is reachable; do not start/deploy | No reverse mappings; 127.0.0.1:8081 closed; native installed app independently launched | PASS | D: shell 43; `QA_DEVICE_VERIFICATION.md` |

## Phase 2 — Dashboard and navigation

| ID | Module / scenario | Preconditions | Steps | Expected | Actual | Status | Evidence |
|---|---|---|---|---|---|---|---|
| P02-01 | Dashboard / load, totals, currency and recent records | Approved QA account/data | Open dashboard; compare list and stats against API | Correct totals and explicit page-level labels | Not run; source labels page totals explicitly | BLOCKED | B: signed-out phone; source `Dashboard.tsx:88` |
| P02-02 | Dashboard / quick actions and tabs | Approved QA account | Open every quick action; switch all five tabs repeatedly | Correct navigation without dead ends | Not run | BLOCKED | B: signed-out phone |
| P02-03 | Dashboard / refresh, empty, error, retry | Approved account; fault injection | Exercise empty and failure; retry and refresh | Recover without stale or misleading zero values | Not run | BLOCKED | B: no approved data/fault environment |
| P02-04 | Navigation / deep routes, back, foreground, state | Approved QA account | Enter detail, go back, background/foreground, revisit | Correct stack and retained state | Not run | BLOCKED | B: signed-out phone |
| P02-05 | Navigation / invalid/unavailable routes | Approved QA account | Open invalid/incomplete IDs; check error and back | Safe error, no crash | Not run | NOT TESTED | N: no authenticated route exercised |

## Phase 3 — Invoice listing

| ID | Module / scenario | Preconditions | Steps | Expected | Actual | Status | Evidence |
|---|---|---|---|---|---|---|---|
| P03-01 | Invoice list / search and filters | Approved data | Search invoice/customer/partial/special/no-result; change status rapidly | Accurate debounced results and no stale records | Not run | BLOCKED | B: signed-out phone |
| P03-02 | Invoice list / supported status filter contracts | Local active backend schema available | Validate draft, issued, sent, paid, void, archived, cancelled | All exposed filters accepted by backend | `sent` and `cancelled` rejected; other five accepted | FAIL | S: `QA_API_INTEGRATION.md` A05; D-03 |
| P03-03 | Invoice list / sort, pagination and rapid filter changes | Approved data with >25 rows | Exercise all five sort fields/directions; page and filter reset | Stable page, no duplicates/missing, filter resets to page 1 | Not run | BLOCKED | B: no approved data |
| P03-04 | Invoice list / empty, error, refresh and retry | Approved QA account | Filter no match; inject failure; retry and refresh | Safe distinct empty/error and preserved filters | Not run | BLOCKED | B: no fault/data environment |
| P03-05 | Invoice list / selection and print/download | Approved QA invoice | Select card; print/download actions | Correct invoice and actions | Not run | BLOCKED | B: signed-out phone |
| P03-06 | Invoice list / currency, dates, status, counts | Approved QA data | Compare card fields and counts with backend across pages | Correct values and explicit page/global scope | Not run | BLOCKED | B: signed-out phone |
| P03-07 | Invoice list / sort UI clipping, action rows and FAB | Device + authenticated invoice screen | Inspect actual sort labels, cards and FAB at 1.3 font | No clipped text or overlap | Not run; no screenshot of this screen supplied | BLOCKED | B: signed-out phone; no supplied screenshot |

## Phase 4 — Customer management

| ID | Module / scenario | Preconditions | Steps | Expected | Actual | Status | Evidence |
|---|---|---|---|---|---|---|---|
| P04-01 | Customers / list, search, sort, pages and count | Approved QA data | Search name/email/phone; sort; traverse pages | Correct order, scoped count and complete results | Not run | BLOCKED | B: no approved data |
| P04-02 | Customers / details and edit/cancel | Approved QA record | Open detail; edit; cancel and save separately | Correct fields, no unintended mutation | Not run | BLOCKED | B: no approved data |
| P04-03 | Customers / create and refresh | Approved QA environment | Create identifiable QA customer; refresh; reopen | New customer persisted, no duplicate | Not run | BLOCKED | B: production only |
| P04-04 | Customers / invalid and boundary fields | Approved environment | Test empty name, invalid email/phone, missing fields, long/special text, invalid address | Correct validation, no mutation | Not run | BLOCKED | B: no approved environment |
| P04-05 | Customers / address contract | Local source | Compare UI request mapping to active backend | `addresses` array accepted; singular legacy optional | Source confirms UI sends `addresses: [address]`; backend supports array or singular with at least one | PASS | S: `CustomerForm.tsx:63`; backend `customerValidations.js:33` |
| P04-06 | Customers / duplicate and network failure | Approved environment and fault injection | Double tap; interrupt save; retry | No duplicate record; safe retry | Not run | BLOCKED | B: no approved environment |
| P04-07 | Customers / email/phone actions, empty, error/retry | Approved account/data | Exercise actions, empty/error states, retry | Correct external action, clear errors | Not run | BLOCKED | B: signed-out phone |
| P04-08 | Customers / sort clipping and layout | Authenticated device | Inspect sort control at 1.3 font, narrow/large layouts | No clipped text or overlap | Not run; no supplied screenshot | BLOCKED | B: signed-out phone |

## Phase 5 — Item management

| ID | Module / scenario | Preconditions | Steps | Expected | Actual | Status | Evidence |
|---|---|---|---|---|---|---|---|
| P05-01 | Items / list, search, sort and pages | Approved QA data | Search, sort name/price, traverse pages | Correct results and pagination | Not run | BLOCKED | B: no approved data |
| P05-02 | Items / create, edit, save, cancel and refresh | Approved QA environment | Create QA item, edit, cancel, save and refresh | Persisted data and no accidental mutation | Not run | BLOCKED | B: production only |
| P05-03 | Items / validation and precision | Approved QA environment | Exercise name, description, negative/zero/decimal/large price, special characters and required fields | Rules match backend; no incorrect precision | Not run | BLOCKED | B: no approved environment |
| P05-04 | Items / tax configuration contract | Active frontend/backend source | Inspect item form and update/create contracts for tax | Configurable where backend supports it | Update supports `taxRateBps`; form and typed upsert omit it | FAIL | S: D-04; `ItemForm.tsx`, `api.ts:133`, backend `itemController.js:241` |
| P05-05 | Items / duplicate, failure and retry | Approved environment | Double tap; inject API/network failure; retry | No duplicate record; safe recovery | Not run | BLOCKED | B: no approved environment |
| P05-06 | Items / empty/error and currency formatting | Approved account/data | Inspect empty and error states; compare currency | Clear states and correct currency | Not run | BLOCKED | B: signed-out phone |

## Phase 6 — Invoice creation and editing

| ID | Module / scenario | Preconditions | Steps | Expected | Actual | Status | Evidence |
|---|---|---|---|---|---|---|---|
| P06-01 | Invoice / create, customer, multi-item, dates and draft save | Approved QA data | Create QA invoice, select customer/items, enter quantities/dates, save draft | Draft saved with canonical server values | Not run | BLOCKED | B: production only |
| P06-02 | Invoice / reopen, edit and persist | Approved QA draft | Reopen, edit, save and reopen again | Server values persisted; no stale data | Not run | BLOCKED | B: production only |
| P06-03 | Invoice / issue and supported lifecycle from UI | Frontend screens; backend transition route | Search invoice detail/form for an issue action; compare active transition API | Draft can be issued via supported UI action | No screen invokes the exported status mutation; draft-only save and detail actions do not issue | FAIL | S: D-01; `InvoiceDetails.tsx:253`, `dataApi.ts:414`, backend `invoiceController.js:432` |
| P06-04 | Invoice / validation boundaries | Approved QA environment | Test no customer/items, blank description, zero/negative/invalid/huge quantity or price, invalid/large discount, tax, dates | Clear errors; no invalid mutation | Not run | BLOCKED | B: no approved environment |
| P06-05 | Invoice / discount, tax, decimal precision and rounding | Automated fixtures or approved API | Run existing calculation tests; compare independent totals and backend | Correct proportional allocation, precision and authoritative totals | Frontend Jest and Node financial fixtures pass; full real-backend comparison unverified | PASS | A: frontend `test:ci` financial fixtures; not a real-backend settlement test |
| P06-06 | Invoice / rapid save, network failure and recovery | Approved environment | Double tap save; interrupt network; retry same draft | Idempotent recovery; no duplicate | Not run | BLOCKED | B: no approved data/fault setup |
| P06-07 | Invoice / background/restart and recovery | Approved QA account/draft | Edit; background/restart; reopen and reconcile | Local unsaved state and server identities safely reconciled | Not run | BLOCKED | B: no approved account/draft |
| P06-08 | Invoice / issued edit restrictions and invalid lifecycle | Approved data | Attempt editing issued record and invalid transitions | Reject safely; preserve snapshots | Not run | BLOCKED | B: no approved data |
| P06-09 | Invoice / source-authoritative totals and snapshot reconciliation | Source and automated fixtures | Inspect mutation/response, draft display and snapshot helpers; run tests | Backend totals authoritative; historical fields do not silently change | Source/fixture verification only; real API persistence unverified | PASS | S/A: `dataApi.ts:123`; `invoiceFormData.ts:94`; frontend CI |

## Phase 7 — Invoice details and PDF

| ID | Module / scenario | Preconditions | Steps | Expected | Actual | Status | Evidence |
|---|---|---|---|---|---|---|---|
| P07-01 | Detail / invoice fields, balances and status | Approved QA invoice | Open detail; compare customer, lines, dates, totals, balance/status with API | Correct fields and balances | Not run | BLOCKED | B: signed-out phone |
| P07-02 | Detail / snapshot precedence and missing price/tax | Fixtures and active source | Run snapshot tests; inspect precedence | `issuedSnapshot` → `snapshot` → fallback only where allowed; missing snapshot price not replaced by live data | Automated fixture cases pass; real historical data not exercised | PASS | A/S: `invoicePresentation.ts:51`; frontend CI |
| P07-03 | PDF / preview, generation and repeat open/close | Approved QA invoice/device | Open preview; repeat generation/open/close | No stale/corrupt output or crashes | Not run | BLOCKED | B: signed-out phone |
| P07-04 | PDF / print, share and cancel sharing | Approved QA invoice/device | Print; share; cancel; repeat | Correct file lifecycle; sharing only after copy | Not run | BLOCKED | B: signed-out phone |
| P07-05 | PDF / many lines, long names/descriptions, multipage, A4 | Approved QA invoice/device | Export long/many-line fixture; inspect pages and repeated headers | No clipping, missing content or stale values | Not run | BLOCKED | B: no approved fixture |
| P07-06 | PDF / generation failure, retry and background | Approved QA invoice/fault control | Inject failure; retry; background generation | Clear errors and safe cleanup | Not run | BLOCKED | B: no fault control |
| P07-07 | PDF / resource and temporary file lifecycle | Source and automated fixtures | Inspect awaited copy/operations and generation tests | No unawaited file work or unnecessary base64 | Source shows awaited `copy`; automated PDF fixtures pass; device lifecycle unverified | PASS | S/A: `invoicePdf.ts:125`; frontend CI |

## Phase 8A — Backend payment safety and API readiness

| ID | Module / scenario | Preconditions | Steps | Expected | Actual | Status | Evidence |
|---|---|---|---|---|---|---|---|
| P8A-01 | API / public health | Production read-only allowed | GET `/health?format=json` | 200 healthy | 200 production, version 1.0.0 | PASS | P: `QA_API_INTEGRATION.md` A01 |
| P8A-02 | API / protected invoice and payment reads without token | Production read-only allowed | GET invoice and payment routes without auth | 401 stable, no data exposed | Both invoice and payment returned 401 | PASS | P: `QA_API_INTEGRATION.md` A02–A03 |
| P8A-03 | API / remaining protected routes and malformed token | Production read-only allowed | GET remaining protected routes and malformed token | 401 stable | Not run | NOT TESTED | N: only invoice/payment were requested |
| P8A-04 | API / invoice status filter active validation | Local active backend available | Execute Joi filter validation for UI statuses | Only backend-supported filters accepted | `sent` and `cancelled` rejected | FAIL | S: A05; D-03 |
| P8A-05 | API / invoice send body contract | Local active backend available | Validate `{invoiceId: id}` and `{payment: id}` without sending | Frontend body matches backend | Frontend body rejected (`payment` required); backend guide confirms `payment` | FAIL | S: A06; D-02 |
| P8A-06 | API / manual and provider creation rules | Existing backend tests | Run `payment.test.js` | Manual statuses supported; card must remain pending | 4 assertions passed | PASS | A: backend targeted command; 13 passing tests overall |
| P8A-07 | API / refund and webhook safety | Existing backend tests | Run `paymentRefundIntegrity.test.js` and `paymentWebhookSignature.test.js` | Refund unsupported safely; invalid/missing signatures rejected; duplicate behavior safe | 9 passing tests across these suites | PASS | A: backend targeted command; mocked, no external event |
| P8A-08 | API / payment CRUD, idempotency and ownership | Approved isolated DB/account | Create, duplicate, conflict, cross-merchant access; overpayment | Correct ownership, idempotency and financial integrity | Not run | BLOCKED | B: production only; local Mongo not listening |
| P8A-09 | API / lifecycle, version, concurrency and balances | Approved isolated replica set | Exercise pending/manual completion/failure/cancel, stale version, concurrency | Correct balances and transitions, no duplicate financial effects | Not run; standalone opt-in suite skipped | BLOCKED | B: no approved writable environment; backend 1 skipped |
| P8A-10 | API / invalid IDs, pagination, sort and headers | Approved isolated API | Exercise invalid ID, page/limit/sort/status, idempotency header | Safe 400s and bounds | Not run against HTTP | NOT TESTED | N: automated schema checks cover limited cases only |
| P8A-11 | API / online provider and refund | Source/automated mocks | Inspect provider processing and refund limitations | No unsupported actions; 503 processing; no refund | Source confirms provider 503; mocked refund tests pass; no provider event sent | PASS | S/A: backend `paymentService.js:180`; `QA_API_INTEGRATION.md` |
| P8A-12 | API / direct backend active source and docs | Local backend available | Compare `src/routes`, controllers, services and mobile guide | Correct active contract; root legacy controller not authoritative | Active source identified; docs and code divergences recorded | PASS | S: `QA_API_INTEGRATION.md` |

## Phase 8B — Frontend payment management

| ID | Module / scenario | Preconditions | Steps | Expected | Actual | Status | Evidence |
|---|---|---|---|---|---|---|---|
| P8B-01 | Payments / listing, statuses, sort and pages | Approved QA data | All/pending/completed/failed/cancelled; sort; paginate | Correct list, status and balances | Not run | BLOCKED | B: signed-out phone |
| P8B-02 | Payments / detail and audit display | Approved QA record | Open detail; compare invoice/customer, amount/currency/method/status/dates | Correct association and audit values | Not run | BLOCKED | B: signed-out phone |
| P8B-03 | Manual / cash, transfer and check | Approved QA invoice | Record valid cash, bank transfer and check | Correct status and balance for each | Not run | BLOCKED | B: production only |
| P8B-04 | Manual / invalid/zero/negative/excessive amount | Approved QA environment | Enter invalid and over-outstanding values | Correct validation; no duplicate/overpayment | Not run | BLOCKED | B: production only |
| P8B-05 | Manual / no invoice, ineligible/fully paid, required fields | Approved QA data | Try missing and ineligible records | Clear eligibility errors | Not run | BLOCKED | B: signed-out phone |
| P8B-06 | Manual / duplicate, network and idempotency | Source plus approved QA environment | Inspect key reuse; interrupt/retry; compare fresh keys | Same logical request reuses key; new request gets new key | Source shows reuse/reset; real retries not run | BLOCKED | S: `ManualPayment.tsx:101`; B: no approved environment |
| P8B-07 | Manual / successful recording and cache invalidation | Approved QA invoice | Record; inspect detail/history/dashboard; refresh | Updated backend balances and no stale data | Not run | BLOCKED | B: production only |
| P8B-08 | Payments / summary/history pagination and currency | Approved QA data | Partial/full/multiple payments; history pages; currencies | Correct outstanding and currency groups | Not run | BLOCKED | B: no approved data |
| P8B-09 | Payments / stats and dashboard comparison | Approved QA account | Compare payment stats and dashboard per currency | Correct counts; no misleading zero on failure/loading | Not run | BLOCKED | B: no approved account |
| P8B-10 | Payments / empty, loading, error and retry | Approved account and fault control | Trigger empty/loading/error; retry and pull to refresh | Clear states; safe recovery | Not run | BLOCKED | B: no fault setup |
| P8B-11 | Payments / unsupported actions not exposed | Source | Inspect manual and detail screens for card completion, provider links/refunds | Unsupported operations not exposed | Manual supports only cash, bank transfer, check; no provider/refund UI identified | PASS | S: `ManualPayment.tsx:32`, `PaymentDetails.tsx` |

## Phase 9 — Profile and settings

| ID | Module / scenario | Preconditions | Steps | Expected | Actual | Status | Evidence |
|---|---|---|---|---|---|---|---|
| P09-01 | Profile / open, business fields, persistence | Approved account | Open; compare API; edit permitted fields; save/reopen | Correct business profile persistence | Not run | BLOCKED | B: signed-out phone |
| P09-02 | Profile / cancel, validation and errors | Approved account/fault control | Cancel edits; invalid values; induce failure/retry | No accidental mutation; clear errors | Not run | BLOCKED | B: no approved data |
| P09-03 | Profile / logout confirmation and protected access | Approved account | Cancel/confirm logout; attempt protected access | Cancel preserves state; confirm clears access | Not run | BLOCKED | B: signed-out phone |
| P09-04 | Settings / theme selection while logged in | Approved account | Select System/Light/Dark; restart | Correct persisted setting | Not run logged in; unauthenticated theme tested separately | BLOCKED | B: signed-out phone |
| P09-05 | Settings / device appearance and persistence fault | Fault-capable environment | Switch appearance; inject persistence failure | Correct response and previous value restored | Not run | NOT TESTED | N: no controlled fault |

## Phase 10 — Accessibility and UI states

| ID | Module / scenario | Preconditions | Steps | Expected | Actual | Status | Evidence |
|---|---|---|---|---|---|---|---|
| P10-01 | Accessibility / input and button labels | Phone login | Inspect accessibility tree for email/password and controls | Required input labels and named password toggle | Labels and Show/Hide observed | PASS | D: `evidence/login-initial.png`, `password-show.xml` |
| P10-02 | Accessibility / TalkBack | TalkBack available | Enable; navigate login and key workflows; restore service | Announcements, focus order, modal and tab navigation work | No TalkBack package found; unrelated accessibility service left untouched | BLOCKED | D: `pm list packages` no TalkBack match |
| P10-03 | Accessibility / touch target sizes | Login on phone | Inspect UI tree bounds | Main targets ≥48dp equivalent | Sign In 142 px high at 2.625 density (~54dp); visibility 126 px (~48dp) | PASS | D: `evidence/login-initial.png`, login tree |
| P10-04 | UI / scaling, large fonts and narrow layout | Device/approved account | Font scaling and inspect major screens | No clipping/overlap | 1.3 font was active; only login/signup inspected | BLOCKED | D/B: authenticated screens unavailable |
| P10-05 | UI / keyboard, scrolling and orientation | Device/approved account | Open/close keyboard; scroll; portrait/landscape if supported | No hidden controls/overlap | Keyboard used for malformed email; authenticated screens untested; config portrait | BLOCKED | D/B: `login-invalid.xml`; portrait config |
| P10-06 | UI / empty, loading, retry and busy states | Approved account/fault control | Exercise all major screens’ empty/loading/error/disabled/busy states | Distinct states, safe retry | Not run | BLOCKED | B: no account/fault control |
| P10-07 | UI / screenshot-specific sort and card overlap | Authenticated device | Inspect invoice/customer sort, invoice action rows/status/FAB | No vertical clipping or overlap | Not run; no supplied screenshots; only login/signup captured | BLOCKED | B: signed-out phone |

## Phase 11 — UI consistency and performance

| ID | Module / scenario | Preconditions | Steps | Expected | Actual | Status | Evidence |
|---|---|---|---|---|---|---|---|
| P11-01 | Performance / cold and warm launch | Authorized phone | Measure launch from ADB twice; warm launch separately | App launches and responds | Cold 1,577/1,611 ms; warm 95 ms; UI dump confirms login | PASS | D: ADB launch output; not end-to-end performance benchmark |
| P11-02 | Performance / login, lists, search, paging and PDF | Approved account/data | Measure interactive flow timings and PDF generation | No freeze; report observed timings | Not run | BLOCKED | B: signed-out phone |
| P11-03 | Performance / repeated navigation and memory | Approved account/data | Repeat navigation; inspect process memory/crashes | No growth indicative of leak/freeze | Not run | BLOCKED | B: signed-out phone |
| P11-04 | Network / duplicate/refetch/debounce/cache | Approved account and network capture | Capture requests across search, tab switching and mutations | No unintended duplicate/refetch, correct invalidation | Not run | BLOCKED | B: no approved account |
| P11-05 | Stability / crash and ANR scan | Device and app running | Inspect crash log and foreground while exercising login | No app crash/ANR observed | No `com.invoiceappclient` crash or ANR found in sampled logs; prior unrelated crash not counted | PASS | D: logcat scan; limited to observed window |
| P11-06 | UI consistency / authenticated screens | Approved account | Inspect typography, spacing, cards, buttons, borders, states and alignment | Consistent UI; no overflow | Not run | BLOCKED | B: signed-out phone |
| P11-07 | Automation / Maestro | Existing E2E runner | Run `npm run e2e:maestro` | Existing suite runs | Command failed immediately: `maestro` not recognized | BLOCKED | A: shell 41; no package/tool installation attempted |
| P11-08 | Automation / frontend CI | Repo dependencies installed | `npm run test:ci` | Typecheck, Jest, Node pass | Typecheck exit 0; 133 Jest/64 Node passed; forced Jest worker warning | PASS | A: shell 8, `QA_EXECUTION_SUMMARY.md` |
| P11-09 | Automation / Android bundle | Expo export available | `npx expo export --platform android --output-dir <session>` | Android JS bundle builds | Passed; Android 2,784 modules, 81,915 ms, 8.6 MB HBC; Sentry config warning | PASS | A: shell 36; not an APK/signing test |
| P11-10 | Build / release APK and signing | Release credentials and SDK | Inspect signing configuration and run approved release build if available | Signed release APK; no debug-key fallback | No signing env set; release APK not built; guarded signing config inspected | BLOCKED | B: `android/app/build.gradle:110`; `plugins/releaseSigning.gradle` |
| P11-11 | Automation / backend targeted safety | Local backend and dependencies | Run payment, refund and webhook Jest suites | Contract/safety tests pass | 13 passed, 1 skipped; opt-in standalone DB suite skipped | PASS | A: shell 29 |
| P11-12 | Automation / diff whitespace | Worktree | `git diff --check` | No whitespace errors | Exit 0; QA docs untracked and excluded by default diff | PASS | A: shell 35/40 |

## Phase 12 — final real-device journey and release

| ID | Module / scenario | Preconditions | Steps | Expected | Actual | Status | Evidence |
|---|---|---|---|---|---|---|---|
| P12-01 | Journey / login to dashboard | Approved QA account | Fresh launch, login, dashboard | Authenticated journey starts | Not run beyond signed-out launch | BLOCKED | B: production; no approved account |
| P12-02 | Journey / customer → item → invoice → draft edit | Approved non-production data | Create identifiable customer/item; invoice; draft reopen/edit | Persisted cross-module workflow | Not run | BLOCKED | B: production only |
| P12-03 | Journey / issue, detail, PDF and share | Approved non-production invoice | Issue via supported action; open detail/PDF; share | Complete supported workflow | Not run; source finds no UI issue action and mismatched send body | FAIL | S: D-01/D-02; D: not exercised |
| P12-04 | Journey / partial/full manual payments and history | Approved QA invoice | Record two manual payments; inspect outstanding, history and dashboard | Correct financial integrity; no duplicates | Not run | BLOCKED | B: production only |
| P12-05 | Journey / profile, theme, restart and logout | Approved account | Verify profile; change theme; restart; logout; protected route | Correct persistence and protected access | Unauthenticated theme restart only; rest blocked | BLOCKED | D: theme; B: no account |
| P12-06 | Release / native APK, iOS and final signoff | Approved build/device | Verify native release/signing; test iOS if present; sign off | Release evidence and explicit verdict | Android native package observed; release APK not built; Windows has no `xcrun`; signoff REJECTED | BLOCKED | B: release credentials absent; iOS unavailable |
