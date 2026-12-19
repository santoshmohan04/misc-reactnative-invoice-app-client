# Phase 12A – Regression Matrix

| Area | Automated (Jest/Node) | Source Inspection | API Verification | Android Device (`SM-A315F`) | Overall Status |
|---|---|---|---|---|---|
| **TypeScript & Bundle Export** | PASS (`tsc` + `expo export`) | N/A | N/A | Installed `v1.0.0` | **PASS** |
| **Authentication (Login/Recovery/SignUp)** | PASS (Node 46–51) | PASS | PASS (`/user/login` live) | PASS (Validation, Dark theme, Nav, Live login) | **PASS** |
| **Session Restore & Theme Persistence** | PASS | PASS (`SecureStore`) | PASS | PASS (`force-stop` cold restart) | **PASS** |
| **Dashboard** | PASS | PASS | PARTIAL (`overview` 409/unavail) | PARTIAL (`Payments: Unavailable`, `NEW-03` wrap) | **PARTIAL / BLOCKED** |
| **Invoice Listing & Filters (D-03, D-05, D-06)** | PASS | PASS | PASS (`/invoice/all`) | PASS (`Draft`/`Issued`, sort unclipped, FAB footer) | **PASS** |
| **Invoice Details & Lifecycle (D-01, D-02)** | PASS | PASS | PARTIAL (Read `GET` only) | PARTIAL (Confirm dialogs verified; writes blocked) | **BLOCKED (Prod)** |
| **Invoice Create / Edit** | PASS | PASS | BLOCKED (Prod) | PARTIAL (Edit form read-only; save blocked) | **BLOCKED (Prod)** |
| **Invoice PDF Preview** | PASS | PASS | PASS | PARTIAL (`Generating PDF...` verified) | **PASS (Read-Only)** |
| **Payments & Manual Payment** | PASS (Node 52–54) | PASS | PARTIAL (`overview` unavail) | FAIL (`NEW-01` Picker clip, `NEW-05` blank) / BLOCKED (Write) | **FAIL / BLOCKED** |
| **Customers (D-05)** | PASS | PASS | PASS (`/customer/all`) | PASS (List, sort unclipped; `NEW-04` FAB overlap) | **PASS (Read-Only)** |
| **Items (D-04, D-05)** | PASS | PASS | PASS (`/item/all`) | PASS (List, sort unclipped, Edit `Tax rate (%)`; write blocked) | **PASS (Read-Only)** |
| **Profile & Settings** | PASS | PASS | PASS (`/user/user`) | PASS (Profile view, Dark theme & persistence; edit blocked) | **PASS (Read-Only)** |
| **Security & Redaction** | PASS (Node 55–63) | PASS | PASS | PASS (No secrets in logcat) | **PASS** |
| **Maestro E2E & TalkBack** | N/A | N/A | N/A | BLOCKED (Tools not installed) | **BLOCKED** |
