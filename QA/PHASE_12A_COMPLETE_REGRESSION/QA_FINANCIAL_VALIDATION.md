# Phase 12A – Financial Validation Report

## 1. Authoritative Totals & Currency Isolation

- **Dashboard (`src/pages/main/Dashboard.tsx`):**
  - Displays an explicit scope note: *"Page-level paid, pending and revenue totals cover the first 25 invoices."*
  - Global `Total invoices` (`28`) comes from `pagination.totalItems`, while `Paid on this page` (`5`), `Pending on this page` (`11`), and `Paid revenue on this page` (`US$4,894.45`) are scoped to page 1.
  - Multi-currency amounts are grouped by currency (`byCurrency` rows) rather than summed across currencies.
- **Invoice Details (`src/features/invoices/components/InvoicePaymentSummary.tsx`):**
  - Displays `Invoice total`, `Amount paid`, and `Outstanding` directly from server-authoritative fields (`invoice.total`, `invoice.amount_paid`, `invoice.amount_due`).
  - When `invoice.amount_due` is omitted by the backend (observed on `INV-000002` Draft and `INV-seed-...-0024` Issued), `InvoicePaymentSummary` safely displays `Unavailable` instead of computing an unverified client-side balance.
  - **Defect `NEW-05`:** On `ManualPayment.tsx`, `Outstanding:` rendered blank when `invoice.amount_due` was undefined (`19_manual_payment.png`).

## 2. Tax & Basis-Point Conversion

- Verified in `ItemForm.tsx`, `itemUtils.ts`, and automated unit tests:
  - `0%` → `0` bps
  - `7.5%` → `750` bps
  - `18%` → `1800` bps
  - `100%` → `10000` bps
- `Create Item` omits `taxRateBps`; `Edit Item` sends `taxRateBps` (`0–10000`).

## 3. Manual Payment Rules

- `ManualPayment.tsx` restricts manual payment methods to `cash`, `bank_transfer`, and `check` (card payments cannot be manually completed).
- `Record payment` button is gated strictly to `invoice.status === 'issued'` (absent on `draft` `INV-000002`, present on `issued` `INV-seed-...-0024`).

## 4. Blocked Financial Validations

- **Payment Statistics Reconciliation (`NEW-02`):** `GET /api/payment/statistics/overview` failed for `markrayn@gmail.com` (`Unavailable` on Dashboard & Payments), blocking verification of `Completed`, `Failed`, and `Collected` totals.
- **Partial/Full Payment Lifecycle:** Recording partial and full manual payments and verifying `Outstanding = Invoice total - Completed payments` in live backend responses is **BLOCKED** by production mutation safety rules.
