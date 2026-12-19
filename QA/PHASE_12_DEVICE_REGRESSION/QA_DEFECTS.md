# QA defects

Reproducible source/contract and device findings are listed. No real-device crash, financial corruption or unauthorized access was observed. No production business-data mutations, external email or provider calls were made. Static and device reproductions are distinguished.

## D-01 — Draft cannot be issued from the app UI

| Field | Finding |
|---|---|
| Severity | High |
| Environment/device | Frontend source plus active backend; Samsung SM-A315F was signed out, so not device-reproduced |
| Reproduction | 1. Search frontend screens/components for `useUpdateInvoiceStatusMutation` and `useSendInvoiceMutation`. 2. Inspect invoice detail actions and invoice form. 3. Inspect active backend `PATCH /api/invoice/:invoiceId/status`, which supports `issued`. |
| Expected | A merchant can issue a saved draft through a supported app action, making it eligible for manual payment. |
| Actual | The mutation is exported from `dataApi.ts` but no screen calls it; invoice detail exposes Preview PDF, Edit Invoice (draft), Print and Share; draft form only saves. The payment button is gated to `invoice.status === 'issued'`. |
| Logs/evidence | Source search: only `useUpdateInvoiceStatusMutation` and `useSendInvoiceMutation` matches are in `src/store/apis/dataApi.ts:414` (exports); `InvoiceDetails.tsx:253`; `InvoiceForm.tsx:800`; `InvoicePaymentSummary.tsx:90`; backend `src/controllers/invoiceController.js:432`; backend `src/services/invoiceService.js:361`. |
| Suspected root cause | Lifecycle action wiring absent in UI; API implementation alone does not provide an app workflow. |
| Affected module | Invoice creation/details → manual payment. |
| Reproducibility | Deterministic source finding; not a live-device workflow reproduction. |
| Recommended next action | Wire an explicit supported issue action, provide confirmation/disabled states and refresh cache; add UI/API tests, then retest the authenticated device workflow. |

## D-02 — Invoice send mutation sends a field rejected by active backend

| Field | Field value |
|---|---|
| Severity | High |
| Environment/device | Active local backend validation executed without network/database mutation; Android signed out |
| Reproduction | Run the active `sendSchema.validate({ invoiceId: '64a1b2c3d4e5f6a7b8c9d010' })`, then `{ payment: '64a1b2c3d4e5f6a7b8c9d010' }`. Compare `sendInvoice` in the frontend. |
| Expected | Frontend send request supplies the active backend's required `payment` ObjectId (the guide states it resolves invoice from payment), with a valid idempotency key. |
| Actual | Frontend emits `{ invoiceId }`; active validator reports `"payment" is required` for that object; `{payment: id}` is accepted. Frontend export hook currently has no screen caller (D-01), so this is not an observed external send. |
| Logs/evidence | Local probe: `invoiceId: "payment" is required`; `payment: accepted`. `src/store/apis/dataApi.ts:148`; backend `src/validations/invoiceValidations.js:57`; `src/controllers/invoiceController.js:507`; `src/services/invoiceService.js:603`; `src/docs/REACT_NATIVE_API_FLOW_GUIDE.md:132`. |
| Suspected root cause | Frontend assumes invoice ID as send body; active implementation uses a payment reference. The API overview also says invoiceId, but the mobile guide, active validation, route and service consistently require `payment`. |
| Affected module | Invoice email delivery and idempotency. |
| Reproducibility | Deterministic local validation; no real email, database mutation or provider operation. |
| Recommended next action | Reconcile API documentation and frontend contract; use the supported reference, handle a missing payment explicitly, and test the route against isolated inert mail. |

## D-03 — Invoice status filters offer two unsupported backend values

| Field | Field value |
|---|---|
| Severity | Medium |
| Environment/device | Active local backend Joi validation and authenticated Samsung SM-A315F (production, read-only) |
| Reproduction | Compare `INVOICE_STATUS_FILTERS` to backend `listQuerySchema`; validate `sent` and `cancelled`, plus the supported values. |
| Expected | Each exposed filter is accepted or disabled with an explanation; status semantics must match active API. |
| Actual | Frontend offers Sent and Cancelled; backend returns validation error `"status" must be one of [draft, issued, paid, void, archived]` for each. Draft, issued, paid, void and archived are accepted. |
| Logs/evidence | Local probe A05; `src/features/invoices/utils/invoiceListUtils.ts:14`; backend `src/validations/invoiceValidations.js:73`; `src/pages/main/Invoices.tsx:43`. |
| Suspected root cause | Legacy status labels exposed without active-contract filtering. |
| Affected module | Invoice listing filters and empty/error UX. |
| Reproducibility | Deterministic source/validator reproduction and real-device reproduction for both filters. Tapping Sent or Cancelled displayed `Invoice data could not be loaded` and Retry; no data mutation. |
| Recommended next action | Remove/disable unsupported filters or implement an explicitly approved additive backend contract; add active-contract tests and retest the phone. |

## D-04 — Item update API supports tax, but app does not expose/configure it

| Field | Field value |
|---|---|
| Severity | Medium |
| Environment/device | Frontend and active backend source; Samsung device signed out |
| Reproduction | Inspect `ItemForm`, `UpsertItemRequest`, `dataApi` item mutation, and active backend update controller/validation. |
| Expected | Existing items can have supported tax rates configured if the mobile tax-management scope includes item editing; unsupported create tax must not be assumed. |
| Actual | Update accepts `taxRateBps` (0–10000) and controller forwards it; frontend form, typed upsert, and save omit it. Create validation does not include it. Invoice form reads existing item tax, so only externally configured rates can currently flow through the mobile invoice UI. |
| Logs/evidence | `src/pages/form-pages/ItemForm.tsx:61`; `src/types/api.ts:133`; backend `src/validations/itemValidations.js:57`; `src/controllers/itemController.js:241`. No API mutation performed. |
| Suspected root cause | Item form/DTO were not extended for the supported update field. |
| Affected module | Item editing; invoice tax input. |
| Reproducibility | Deterministic source finding; no authenticated device or write test. |
| Recommended next action | Confirm product scope; if tax editing is required, add a guarded update-only tax field and typed mapping; explicitly document create limitation; add UI/API tests. |

## D-05 — Invoice and customer sort labels are vertically clipped

| Field | Field value |
|---|---|
| Severity | Medium |
| Environment/device | Authenticated Samsung SM-A315F, Android 12/API 31, 1080×2400, font scale 1.3 |
| Reproduction | Open Invoices and Customers; inspect the sort picker at the top of each list. |
| Expected | The selected sort label is fully readable without clipping or overlap. |
| Actual | Invoice `Created date` and customer `Name` are cut off at the top of their picker controls. |
| Logs/evidence | `evidence/invoice-sort.png`; `evidence/customer-sort.png`; picker bounds `[76,601][878,727]` and `[76,444][878,570]`. |
| Suspected root cause | Native picker vertical layout/text positioning at the current font scale; exact root cause not established. |
| Affected module | Invoice/customer list sorting and accessibility. |
| Reproducibility | Reproduced on-device in both screens; same font scale and layout. |
| Recommended next action | Adjust picker height, vertical alignment or native picker styling; retest at normal and large font scales and on Android/iOS. |

## D-06 — Invoice floating action button obscures the status badge

| Field | Field value |
|---|---|
| Severity | Medium |
| Environment/device | Authenticated Samsung SM-A315F, Android 12/API 31, 1080×2400, font scale 1.3 |
| Reproduction | Open Invoices at the default first page; inspect the second visible card and floating Create invoice button. |
| Expected | The floating action button does not cover invoice status or card actions. |
| Actual | The DRAFT badge is partly hidden behind the floating button. |
| Logs/evidence | `evidence/invoice-fab.png` (financial text cropped out); DRAFT badge `[835,1945][952,1986]`; Create invoice button `[870,1893][1017,2040]`; geometric overlap is 82×41 px. |
| Suspected root cause | Floating action button overlays card content without sufficient bottom/right separation or list padding. |
| Affected module | Invoice list status readability and card usability. |
| Reproducibility | Real-device observation with accessibility bounds and screenshot; no record opened or changed. |
| Recommended next action | Reserve safe space for the FAB or reposition it; ensure status and card actions stay visible at supported font scales and scroll positions. |

## Environment blockers (not defects)

- E-01: production backend confirmed; no approved non-production URL or writable QA data supplied. Existing records were not opened as fixtures or mutated.
- E-02: phone was initially signed out; the continuation used credentials explicitly supplied by the user. No credentials from repository documentation were used.
- E-03: Maestro not installed/on PATH; E2E command failed before launch.
- E-04: no release signing environment; no native release APK built. No iOS simulator/device tooling found on Windows.
- E-05: TalkBack package not found; only an unrelated accessibility service is enabled and was not modified. No supplied screenshots were attached; only the pasted requirements were available.
- E-06 (continuation): production account statistics return `409 ACCOUNTING_RECONCILIATION_REQUIRED` for an existing payment. The identifier is redacted; no data was changed. Statistics comparison is blocked pending authorized reconciliation or isolated QA data.
