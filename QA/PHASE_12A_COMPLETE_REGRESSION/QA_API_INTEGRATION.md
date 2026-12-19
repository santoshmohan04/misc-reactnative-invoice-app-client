# Phase 12A – API Integration & Contract Report

## 1. Environment & Base URL Verification

- **Configured Base URL (`src/config/env.ts`):** `https://miscnodeapis.misctechapps.org` (`ENV.prod.apiUrl`, default when `EXPO_PUBLIC_ENV` is unset).
- **Timeout:** `30000 ms` (`ENV.prod.apiTimeout`).
- **Auth Header & Refresh (`src/store/apis/authenticatedBaseQuery.ts`):**
  - Injects `Authorization: Bearer <token>` from `auth` Redux state.
  - Serializes concurrent `401` refreshes via `RefreshMutex`, calling `POST /user/refresh` with `{ refresh_token }`.
  - Dispatches `logout()` on `401`/`403` refresh failure or missing access token.
- **Live Reachability Probe:** `curl.exe https://miscnodeapis.misctechapps.org/` returned HTTP `404` JSON (`{"success":false,"code":"HTTP_404","message":"Route / not found"}`), confirming live backend reachability.

## 2. Frontend API Inventory (`packages/api-contracts/src/endpoints.ts` & `src/store/apis/`)

| Domain | Endpoint | Method | Usage & Live/Source Verification |
|---|---|---|---|
| **Auth** | `/user/login` | `POST` | Live device login succeeded for `markrayn@gmail.com`. |
| **Auth** | `/user/register` | `POST` | Source & schema verified; write blocked on prod. |
| **Auth** | `/user/user` | `GET` | Live device `Profile` loaded `Mark Rayn`, `Misc Apps`, `USD`. |
| **Auth** | `/user/edit` | `POST` | Source verified; write blocked on prod. |
| **Auth** | `/user/logout` | `DELETE` | Source verified (`{ refresh_token }`); clears Redux & RTK Query cache. |
| **Auth** | `/user/refresh` | `POST` | Source & `RefreshMutex` verified; cold restart restored session. |
| **Auth** | `/user/password-reset/request`, `/confirm`, `/change-password` | `POST`/`PATCH` | Verified in Node tests (50–51); live calls blocked on prod. |
| **Invoice** | `/invoice/all` | `GET` | Live device verified (`Total: 28`, `Draft: 9`, `Issued: 12`, pagination & filters). |
| **Invoice** | `/invoice/create`, `/invoice/:id` | `POST`/`PUT` | `upsertInvoice` sends `Idempotency-Key` on create; write blocked on prod. |
| **Invoice** | `/invoice/:id` | `GET` | Live device verified on `INV-000002` (Draft) and `INV-seed-...-0024` (Issued). |
| **Invoice** | `/invoice/:id/status` | `PATCH` | `updateInvoiceStatus` wired in `InvoiceDetails.tsx`; write blocked on prod. |
| **Invoice** | `/invoice/send` | `POST` | `sendInvoice` sends `{ payment: paymentId }` + `Idempotency-Key`; write blocked on prod. |
| **Invoice** | `/invoice/:id/delivery` | `GET` | Defined in `dataApi.ts`. |
| **Customer** | `/customer/all` | `GET` | Live device verified (`Total customers: 56`). |
| **Customer** | `/customer/create`, `/customer/edit` | `POST` | Source verified; write blocked on prod. |
| **Item** | `/item/all` | `GET` | Live device verified (`Total items: 74`). |
| **Item** | `/item/create`, `/item/edit` | `POST` | `taxRateBps` sent on edit only (`ItemForm.tsx`); write blocked on prod. |
| **Payment** | `/api/payment/all`, `/api/payment/status/:status` | `GET` | Live device verified (`Pending: 9`, `INV-000003` card pending payment). |
| **Payment** | `/api/payment/:id` | `GET` | Live device verified (`21_payment_detail.png`). |
| **Payment** | `/api/invoice/:id/payments` | `GET` | Live device verified in `InvoicePaymentSummary` (`12_invoice_detail_draft_actions.png`, `17_invoice_detail_issued_actions.png`). |
| **Payment** | `/api/payment/statistics/overview` | `GET` | **UNAVAILABLE / ERROR on prod QA account** (`06_dashboard.png`, `20_payments_list.png` — `NEW-02`). |
| **Payment** | `/api/payment/create`, `/api/payment/:id/status` | `POST`/`PATCH` | Verified in Node tests (52–54); write blocked on prod. |
