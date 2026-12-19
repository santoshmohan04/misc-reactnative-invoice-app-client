# QA regression and traceability matrix

Legend: **D** real Android; **A** automated; **S** active source/static execution; **P** anonymous production read-only HTTP; **B** blocked; **N** not tested. A row status is the aggregate verdict for its phase, not a claim that every nested scenario passed. `NOT APPLICABLE` is used only where support is truly absent, not as a substitute for blocked tests.

| Phase | Feature / traceability | Static/source | Automated | API integration | Real device | Manual QA | Aggregate |
|---|---|---|---|---|---|---|---|
| 1 | Auth, recovery, theme, splash; P01-01–17 | PASS (navigation, schemas, theme) | PASS (frontend CI) | P: no authenticated call | PASS (launch/login validation, recovery navigation, signup navigation, theme and restart); splash/appearance faults not tested | BLOCKED (authenticated/negative network flows) | BLOCKED |
| 2 | Dashboard, summary, tabs and navigation; P02-01–05 | PASS (page-label and stats wiring inspected) | PASS (existing dashboard tests included in CI) | NOT TESTED | BLOCKED (signed out) | BLOCKED | BLOCKED |
| 3 | Invoice list, search/filter/sort/pagination/actions; P03-01–07 | FAIL (D-03 unsupported filters) | PASS (suite; not a cross-contract status test) | FAIL (local active validation A05) | BLOCKED (signed out) | BLOCKED (sort clipping unresolved) | FAIL |
| 4 | Customers, addresses, forms and lists; P04-01–08 | PASS (UI `addresses` matches active schema) | PASS (frontend CI) | NOT TESTED | BLOCKED (signed out) | BLOCKED | BLOCKED |
| 5 | Items, price and tax; P05-01–06 | FAIL (D-04 tax update omitted) | PASS (suite; not UI tax) | NOT TESTED (update not sent) | BLOCKED | BLOCKED | FAIL |
| 6 | Invoice workflow, draft, lifecycle and financial calculations; P06-01–09 | FAIL (D-01 no issue action); PASS (authoritative totals wiring) | PASS (financial and recovery fixtures) | FAIL (local send contract A06; D-02) | BLOCKED | BLOCKED | FAIL |
| 7 | Detail, snapshots, PDF/print/share; P07-01–07 | PASS (snapshot precedence, awaited copy) | PASS (PDF fixtures) | NOT TESTED | BLOCKED | BLOCKED | BLOCKED |
| 8A | Backend payments, ownership, idempotency, refunds; P8A-01–12 | PASS (active routes/services); FAIL (invoice cross-contracts) | PASS (13 backend tests; 1 opt-in skipped) | PASS (public health/401); BLOCKED (mutations/ownership) | NOT APPLICABLE (API-only) | BLOCKED (production data) | BLOCKED |
| 8B | Frontend payment listing, manual payment, history/stats; P8B-01–11 | PASS (manual methods, idempotency handling and cache wiring) | PASS (frontend CI) | NOT TESTED | BLOCKED | BLOCKED | BLOCKED |
| 9 | Profile/settings; P09-01–05 | PASS (profile fields and settings) | PASS (frontend CI) | NOT TESTED | BLOCKED (logged-in screens) | BLOCKED | BLOCKED |
| 10 | Accessibility, visual states and layout; P10-01–07 | PASS (labels/error roles) | PASS (frontend CI) | NOT APPLICABLE | PASS (login labels/toggle); BLOCKED (TalkBack absent, authenticated screens) | BLOCKED | BLOCKED |
| 11 | Consistency, build and runtime; P11-01–12 | PASS (configuration and guarded signing) | PASS (frontend/backend; Maestro BLOCKED) | P: read-only checks | PASS (launch, limited log scan); BLOCKED (runtime workflow) | BLOCKED | BLOCKED |
| 12 | End-to-end journey and release; P12-01–06 | FAIL (D-01/D-02 prevent supported journey) | NOT APPLICABLE (not a substitute for device journey) | BLOCKED (mutations) | BLOCKED (signed out) | BLOCKED (journey incomplete) | FAIL |

## Feature inventory and boundaries

| Implemented surface | Inventory / boundary |
|---|---|
| Authentication | Login, signup, forgot/reset, change password (authenticated), logout; protected routes are separate from AuthStack. |
| Dashboard/navigation | Five bottom tabs: dashboard, invoices, payments, customers, items; profile and settings are stack routes. |
| Invoices | List/search/filter/sort/pages; draft create/edit; detail; PDF preview/print/share; status/delivery hooks exported but no screen calls. |
| Customers/items | List/search/sort/pages; forms for create/edit; item form currently omits backend update tax field. |
| Payments | All/status list, detail, statistics, invoice history, manual cash/bank transfer/check. Provider card settlement/refunds are not supported actions. |
| Profile/settings | Existing business profile fields and logout; appearance settings persist locally. |
| Backend | Active routes and services under `src/`; public health; canonical and legacy aliases; no standalone production data access. |

No unit-test or TypeScript pass is treated as real-device or financial-integrity sign-off.

Authenticated continuation: phase 1 login PASS; phase 2 dashboard counts/navigation PASS; phase 3 invoice list/search PASS and Sent/Cancelled FAIL (D-03, device-reproduced); phase 4 customer list PASS; phase 5 item list PASS; phase 8A authenticated read-only counts PASS and statistics comparison BLOCKED (409 reconciliation); phase 8B payment list/pending PASS and statistics unavailable safely; phase 9 Profile/Settings navigation PASS; phase 10 sort clipping and FAB overlap FAIL (D-05/D-06); phase 12 financial mutations remain BLOCKED. Full case inventory: `QA_AUTHENTICATED_READONLY_ADDENDUM.md`.
