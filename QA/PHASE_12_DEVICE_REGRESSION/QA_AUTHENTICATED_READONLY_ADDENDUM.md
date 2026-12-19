# Authenticated read-only continuation — 2026-12-19

The user supplied account credentials and confirmed USB debugging for this continuation. Credentials and tokens are not recorded. The backend was previously confirmed as production; no financial, customer, item, profile or account mutation was performed. Existing records were not opened as fixtures, edited, deleted, paid or emailed. The app remained signed in; logout was not executed because it would revoke a production session.

## Additional cases

Each row has a unique ID, phase, module, scenario, preconditions, steps, expected and actual result, status, severity and evidence. `N/A` means no application defect was observed for that case; environment blockers are separate.

| ID | Phase/module | Scenario | Preconditions | Steps | Expected | Actual | Status | Severity | Evidence |
|---|---|---|---|---|---|---|---|---|---|
| R01 | 1/Auth | Valid login on device | Authorized phone; supplied account; production auth setup | Enter supplied credentials; submit from password field | Successful authentication without exposing secrets | Dashboard opened; login not repeated via UI | PASS | N/A | `evidence/dashboard-auth-safe.txt` |
| R02 | 2/Dashboard | Read-only dashboard counts and navigation | Signed-in phone | Inspect dashboard; switch tabs | Counts and navigation work | Total invoices 28; paid on page 5; pending on page 11; pending payments 9; all tabs opened | PASS | N/A | `dashboard-auth-safe.txt`; authenticated API counts |
| R03 | 8B/Payment statistics | Production statistics error handling/retry | Signed-in account; existing historical data | Open dashboard/payments; tap Retry; issue anonymous-safe authenticated GET | Clear unavailable state; retry safely | UI showed `Unavailable` and `Payment statistics could not be loaded.`; retry persisted; API 409 `ACCOUNTING_RECONCILIATION_REQUIRED`, message `Payment [redacted] requires manual accounting reconciliation` | PASS | N/A (data/environment blocker) | `dashboard-retry-safe.txt`; `authenticated-api-safe.txt` |
| R04 | 8A/Financial statistics | Compare collected amounts with backend | Reconciled production data or approved non-production account | Compare dashboard and backend statistics | Accurate financial aggregates | Blocked: active backend refuses statistics for an ambiguous historical payment; no data was modified | BLOCKED | N/A | `authenticated-api-safe.txt`; E-06 |
| R05 | 3/Invoices | Invoice list and summary | Signed-in phone | Open Invoices; inspect summary and list controls | Correct global/page counts and no crash | 28 total, 5 paid on page, 11 pending on page, 8 draft on page; list loaded | PASS | N/A | `invoices-safe.txt` |
| R06 | 4/Customers | Customer list and total | Signed-in phone | Open Customers; inspect total and sort | List and total load | 56 customers; list and sort loaded | PASS | N/A | `customers-safe.txt` |
| R07 | 5/Items | Item list and total | Signed-in phone | Open Items; inspect total and sort | List and total load | 74 items; list and sort loaded | PASS | N/A | `items-safe.txt` |
| R08 | 8B/Payments | Payment list and pending count | Signed-in phone | Open Payments; inspect list and status counts | List loads; pending is not shown as completed | Pending 9; visible rows showed PENDING; payment statistics separately unavailable | PASS | N/A | `payments-safe.txt` |
| R09 | 3/Invoices | Unsupported Sent filter | Signed-in phone | Tap Sent invoice filter | Exposed filter accepted or disabled clearly | UI showed `Invoice data could not be loaded` and Retry; active validator rejects `sent` | FAIL | Medium (D-03) | `invoice-sent-safe.txt`; `QA_DEFECTS.md` |
| R10 | 3/Invoices | Unsupported Cancelled filter | Signed-in phone | Scroll filters; tap Cancelled | Exposed filter accepted or disabled clearly | UI showed `Invoice data could not be loaded` and Retry; active validator rejects `cancelled` | FAIL | Medium (D-03) | `invoice-cancelled-safe.txt`; `QA_DEFECTS.md` |
| R11 | 3/Invoices | Synthetic no-results search | Signed-in phone; synthetic term | Search `QA-NONEXISTENT-20261219`; wait for debounce | No matching invoices; clear filters available | `No matching invoices`; `Try a different search or clear the selected status.`; Clear filters shown | PASS | N/A | `invoice-no-results-safe.txt` |
| R12 | 10/UI | Invoice/customer sort text clipping | Signed-in phone; 1.3 font scale | Inspect actual picker text and screenshot crops | Sort labels fully visible | Invoice `Created date` and customer `Name` are vertically clipped at top of picker; bounds 126 px | FAIL | Medium (D-05) | `invoice-sort.png`; `customer-sort.png` |
| R13 | 10/UI | Invoice card status/FAB overlap | Signed-in phone; invoice list | Compare status and FAB bounds; inspect safe screenshot crop | Status not obscured by floating action button | DRAFT badge bounds `[835,1945][952,1986]`; FAB bounds `[870,1893][1017,2040]`; overlap obscures status | FAIL | Medium (D-06) | `invoice-fab.png`; `invoices-safe.txt` |
| R14 | 8A/API | Authenticated read-only API counts | Supplied account; production GET only | GET invoice, customer, item and pending payment lists | 200 and correct pagination | 200 for all; totals 28, 56, 74 and 9 respectively | PASS | N/A | `authenticated-api-safe.txt` |
| R15 | 12/Journey | Financial/customer/item mutations and PDF sharing | Approved non-production data/environment | Do not mutate real records; request approved environment | Only synthetic QA records in approved environment | Not run: production only; no CRUD, payments, email or provider actions | BLOCKED | N/A | E-01/E-06 |
| R16 | 1/Auth | Logout, token expiry and protected access | Approved account/session setup | Do not revoke production session | Verify logout/expiry in isolated environment | Not run; signed-in session left intact | BLOCKED | N/A | E-01 |
| R17 | 9/Profile/settings | Profile and settings navigation | Signed-in phone | Open Profile; scroll; open Settings; inspect generic labels only | Profile/settings load without mutation | Profile, Edit profile, Settings and Sign out observed; Settings showed System/Light/Dark options | PASS | N/A | `profile-safe.txt`; `profile-scrolled-safe.txt`; `settings-safe.txt` |

## Counts and defects

- Continuation: 17 cases, 10 PASS, 4 FAIL, 3 BLOCKED, 0 NOT TESTED; 14 executed (PASS + FAIL).
- Combined with the initial 112-case inventory: 129 cases, 39 PASS, 10 FAIL, 73 BLOCKED, 7 NOT TESTED; 49 executed.
- Distinct application defects: 6 (0 Critical, 2 High, 4 Medium, 0 Low). D-03 was reproduced on the real phone; D-05 and D-06 were newly observed on-device.
- E-06: authenticated production statistics returned `409 ACCOUNTING_RECONCILIATION_REQUIRED` for an existing payment. The exact payment identifier is redacted. The backend intentionally refuses aggregate statistics for ambiguous historical records; this is an environment/data blocker, not evidence of a new application defect or an incorrect computed balance. No reconciliation or mutation was attempted.

## Release impact

Verdict remains **REJECTED**. The two high workflow defects remain; the two new medium visual defects affect sort readability and invoice status visibility. The authenticated journey is still incomplete because production is not an approved writable QA environment. Existing invoice/customer/item list reads and authenticated API counts were verified; no real financial record was opened as a fixture.
