# App Improvement Backlog

This file carries forward observations from an earlier code review. They are point-in-time notes, not confirmed current defects; recheck the relevant code and rerun validation before acting on them.

## Items to revalidate

1. **Mobile typecheck:** An earlier run reported four errors in the login/signup button props and auth API response typing. Confirm with `npm run typecheck` before treating this as open.
2. **Web dependency compatibility:** An earlier install reported a peer dependency conflict between the web app's Next.js and Sentry versions. Confirm with a clean install in `web-app/` before changing versions.
3. **Invoice draft restoration:** Review `src/pages/form-pages/InvoiceForm.tsx` to confirm that create-mode drafts are restored and only cleared after save or discard.
4. **Invoice number uniqueness:** Review the client generator and backend behavior. The earlier review flagged second-level timestamp numbers as potentially colliding.
5. **Auth credential updates:** Review `setCredentials` in `src/store/slices/authSlice.ts`; token preservation is useful for profile updates but should not let a new login reuse a previous session token.
6. **Password validation:** Confirm login and signup schemas preserve passwords exactly as entered while trimming fields such as email and names.
7. **Mobile token storage:** Auth persistence currently uses AsyncStorage in `src/store/index.ts`, although a SecureStore adapter exists. Decide whether mobile credentials should move to secure storage.
8. **Invoice schema coverage:** Reconcile `__tests__/` fixtures with `src/types/schemas/invoice.schema.ts` and confirm the intended test runner/script.
9. **PDF export behavior:** Review web failure feedback and currency fraction digits in `src/features/invoices/hooks/useInvoiceExport.ts` and `src/utils/invoicePdf.ts`.

## Broader improvements

- Add reproducible validation scripts and CI checks for mobile typecheck and web lint/build. The existing Firebase workflow distributes Android builds; it is not a quality-check pipeline.
- Reduce `any` at API and invoice export boundaries with shared request and domain types.
- Keep Expo Web and the Next.js app's responsibilities explicit to limit duplicated behavior.
- Review signup accessibility, touch targets, and which business fields must be required.

## Current release setup

Android tester distribution is configured in `.github/workflows/firebase-app-distribution.yml` using Firebase App Distribution. See [README.md](README.md) for the required GitHub secret and variables. This supersedes the earlier review's generic suggestion to add a mobile distribution path, but does not replace typecheck, test, or web CI checks.
