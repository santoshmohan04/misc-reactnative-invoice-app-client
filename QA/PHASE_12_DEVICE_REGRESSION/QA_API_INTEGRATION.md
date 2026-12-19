# QA API integration

Test date: 2026-12-19 (IST). Frontend default/installed environment was not modified. `src/config/env.ts` defaults to production unless overridden; no `.env` or public environment override was present in the client. Production `GET /health?format=json` explicitly returned `environment:"production"`. The initial anonymous run used no credentials; the continuation used explicitly supplied credentials for authentication and read-only GETs. No business data mutation, webhook, provider or email operation was attempted. Local backend active source is `D:\Misc Projects\misc-njs-invoice-app-backend\src`; the dormant root controller is not authoritative.

| ID | Endpoint | Method | Auth | Request scenario | Expected | Actual | Status | Handling / observation |
|---|---|---|---|---|---|---|---|---|
| A01 | `/health?format=json` | GET | No | Read-only production probe | 200, healthy JSON | `200`, `success:true`, `message:"Server is healthy"`, `environment:"production"`, `version:"1.0.0"` | PASS | Public health only; no sensitive fields in report |
| A02 | `/api/invoice/all` | GET | Yes | No token, read-only | 401; no invoice data | `401 AUTHENTICATION_REQUIRED`, `"Access denied. No token provided."` | PASS | Stable envelope; no data returned |
| A03 | `/api/payment/all` | GET | Yes | No token, read-only | 401; no payment data | `401 AUTHENTICATION_REQUIRED`, `"Access denied. No token provided."` | PASS | Stable envelope; no data returned |
| A04 | `/invoice/all` (legacy), `/invoice/all` frontend shared contract | GET | Yes | Source mapping; no HTTP request | Same active router aliases | Shared frontend URL is `/invoice/all`; active router registers canonical and legacy aliases | PASS | Source only; production read route tested with `/api` |
| A05 | `/invoice/all?status=…` | GET | Yes | Local active Joi validation (no HTTP) for seven exposed filters | Supported statuses accepted | `draft`, `issued`, `paid`, `void`, `archived` accepted; `sent` and `cancelled`: `"status" must be one of [draft, issued, paid, void, archived]` | FAIL | D-03; authenticated list not exercised |
| A06 | `/invoice/send` | POST | Yes; idempotency key | Local active Joi validation of frontend `{invoiceId}` vs guide `{payment}` | Frontend matches backend field | `{invoiceId}` → `"payment" is required`; `{payment}` → accepted | FAIL | D-02; no email/provider operation performed |
| A07 | `/invoice/:invoiceId/status` | PATCH | Yes | Source: `issued`, `void`, `archived` | Lifecycle can be invoked | Active backend supports transition; frontend hook exported but no UI caller | FAIL | D-01; no mutation |
| A08 | `/customer/create`, `/customer/:id` | POST/PUT | Yes | Source contract comparison | UI `addresses` array accepted | Frontend sends `addresses: [value]`; active schema allows `addresses` or legacy singular `address` | PASS | Source only; no real data |
| A09 | `/item/:id` | PUT | Yes | Source contract comparison | Supported tax edit field maps through frontend | Backend validates/forwards `taxRateBps` 0–10000; UI/DTO omit it | FAIL | D-04; update only, creation contract does not include it |
| A10 | `/payment/create` | POST | Yes; idempotency key | Existing mocked/validation tests | Manual cash, bank transfer/check completed allowed; card must remain pending | 4 targeted payment assertions passed | PASS | Automated; no live mutation |
| A11 | `/payment/statistics/overview` and `/invoice/:invoiceId/payments` | GET | Yes | Shared contract mapping | Frontend uses active route mappings | Frontend constants use `/api/payment/statistics/overview` and `/api/invoice/:id/payments`; active controllers register these | PASS | Source only; no authenticated read |
| A12 | `/payment/:id/process` | POST | Yes | Source and mocked tests | Online provider unavailable; not falsely completed by UI | Active service returns `503 PROVIDER_PROCESSING_UNAVAILABLE`; frontend manual UI limits methods to cash/transfer/check | PASS | No provider operation attempted |
| A13 | `/webhooks/stripe` | POST | Stripe signature | Mocked tests only | Invalid/missing signatures rejected; refunds unavailable safely | Refund/signature suites passed; no event fabricated against production | PASS | Automated mocks only; 9 assertions in refund/signature suites |
| A14 | Remaining authenticated endpoints | GET/POST/PUT/PATCH/DELETE | Yes | User, customer, item, reports, history, token, invalid ID and pagination | 401/no data for unauthenticated; authenticated ownership/bounds where approved | Not run | NOT TESTED | No approved QA account/non-production environment |

## Contract and security notes

- Frontend `API_ENDPOINTS` mixes `/user`/`/invoice`/`/customer`/`/item` legacy aliases with `/api/payment/...`; active `src/routes/index.js` registers both families. Do not treat a different prefix as a defect without checking the active router.
- The active backend's Swagger documentation is stale for invoice send: `API.md` says invoiceId, while `REACT_NATIVE_API_FLOW_GUIDE.md`, controller, Joi and service agree that send requires `payment`. D-02 documents the executable frontend mismatch, not an assumption based on the stale overview.
- Production health response exposed only public health fields; no token, account identifier or personal data included in these reports. HTTP probes were anonymous GETs.
- No destructive customer/item/invoice/payment operations, account mutations, fabricated webhook, provider calls or refunds were performed. No database manipulation.
- Backend targeted automated tests: `payment.test.js`, `paymentRefundIntegrity.test.js` and `paymentWebhookSignature.test.js` passed (13 tests); `qaPaymentStandalone.test.js` was skipped (opt-in DB fixture). These are not live MongoDB/replica-set financial-integrity evidence.

## Authenticated continuation

The supplied account was used for production read-only GETs: invoice 200/28, customer 200/56, item 200/74, pending payments 200/9. The payment statistics endpoint returned 409 `ACCOUNTING_RECONCILIATION_REQUIRED`; message `Payment [redacted] requires manual accounting reconciliation`. The UI displayed Unavailable and Retry; no record was modified. See `evidence/authenticated-api-safe.txt` and `QA_AUTHENTICATED_READONLY_ADDENDUM.md`.
