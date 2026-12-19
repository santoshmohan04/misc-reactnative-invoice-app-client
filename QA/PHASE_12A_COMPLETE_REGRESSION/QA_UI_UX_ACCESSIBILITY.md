# Phase 12A – UI/UX & Accessibility Report

## 1. Test Environment

- **Device:** Samsung Galaxy A31 (`SM-A315F`), Android 12 / API 31, `1080×2400`, **font scale `1.3`**.
- **Themes Tested:** Light and Dark (`01_launch.png`, `03_login_dark_theme.png`, `27_settings.png`, `28_settings_dark.png`, `30_dashboard_dark.png`).

## 2. UI/UX Findings

| ID | Severity | Screen(s) | Finding | Evidence |
|---|---|---|---|---|
| **NEW-01** | **Medium** | `Payments`, `ManualPayment` | Raw `<Picker>` controls vertically clip text at font scale `1.3` (`All` clipped to `A \|\|` on Payments; `Cash` clipped at bottom on ManualPayment). `InvoiceForm`, `InvoiceItemRow`, and `Profile` also use raw `<Picker>`. | `19_manual_payment.png`, `20_payments_list.png` |
| **NEW-03** | **Low** | `Dashboard` | `Paid revenue on this page` (`US$4,894.45`) wraps mid-number (`US$4,894.4` / `5`) at 1.3x font scale in both Light and Dark themes. | `06_dashboard.png`, `30_dashboard_dark.png` |
| **NEW-04** | **Low** | `Customers`, `Items` | Floating `+` button overlaps the right edge of the 3rd visible card (unlike `Invoices`, which reserves a bottom footer bar). | `22_customers_list.png`, `23_items_list.png` |
| **NEW-05** | **Low** | `ManualPayment`, `InvoiceDetails` | `ManualPayment` shows blank after `Outstanding:` when `amount_due` is omitted (`19_manual_payment.png`). `InvoiceDetails` bottom `Print`/`Share PDF` buttons sit near the Android 3-button nav bar before full scroll (`12_invoice_detail_draft_actions.png`). | `19_manual_payment.png`, `12_invoice_detail_draft_actions.png` |

## 3. Accessibility & Screen Reader Status

- **Accessibility Labels & Roles:** Inspected via `uiautomator dump` across Login, Dashboard, Invoices, InvoiceDetails, Customers, Items, Payments, and Profile. Interactive controls expose meaningful `content-desc` labels (e.g., `All invoice filter`, `Sort invoices by`, `Open invoice INV-000003 for ...`, `Create invoice`, `Issue invoice`, `Send invoice`, `Navigate to profile`).
- **Touch Targets:** Primary buttons and list controls meet ≥44–48dp height (`minHeight: 44`/`48` in components; `116–142px` in `1080×2400` dump).
- **TalkBack Screen Reader:** **BLOCKED** — `com.google.android.marvin.talkback` is not installed on the test device (`pm list packages` returned empty). Live TalkBack announcement order was not executed.
