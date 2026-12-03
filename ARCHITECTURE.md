# Frontend Architecture

This repository has a mobile app, two web targets, and shared TypeScript packages. The backend is maintained separately; see the repository link in [README.md](README.md).

## System map

```text
                         Backend API
                        (separate repo)
                         /          \
                        /            \
  Expo / React Native app              Next.js web app
  root: App.tsx, src/                   web-app/src/app/
  Android and iOS                       browser
          \                               /
           \---- selected shared -------/
                 packages/

  Expo Web is also available from the root app via `npm run web`.
```

The root mobile app and `web-app/` have separate package manifests and lockfiles. The project does not use npm workspaces. Shared packages are imported from source using app-specific TypeScript/build configuration.

## Mobile app

### Startup and navigation

`App.tsx` loads the Expo entry point. `src/Main.tsx` creates the app providers, Redux context, and navigation tree. `src/components/Routes.tsx` chooses the signed-in or signed-out routes based on authentication state. The authenticated app includes the splash preload, invoice/customer/item tabs, forms, and profile screen.

### State and requests

`src/store/index.ts` combines the auth, user, and feature UI slices with the `authApi` and `dataApi` RTK Query APIs. The auth reducer is persisted with redux-persist and AsyncStorage. API state is not persisted. The SecureStore adapter in `src/config/secureStorage.ts` is not connected to this persistence configuration.

`src/store/apis/` contains request definitions. API paths and shared types/helpers are maintained in `packages/api-contracts` and `packages/shared-api`. The mobile API layer attaches the bearer token from Redux state and uses RTK Query cache tags for refresh/invalidation. Invoice/customer/item form validation is defined with Zod under `src/types/` and `src/shared/validation/`.

### Environment selection

`src/config/env.ts` selects a URL using `EXPO_PUBLIC_API_URL` first, then `EXPO_PUBLIC_ENV` (`dev`, `staging`, or `prod`), then the `dev` fallback. The local fallback is emulator/host-specific: Android `10.0.2.2:3333`, iOS `localhost:3333`. Physical devices and distributed builds need a reachable API URL. The Firebase workflow defaults `EXPO_PUBLIC_ENV` to `staging`.

### PDF export

`src/utils/invoicePdf.ts` renders invoice HTML. `src/features/invoices/hooks/useInvoiceExport.ts` coordinates export actions. Native uses Expo Print and Sharing; web uses browser print and `html2pdf.js`.

## Web app

`web-app/src/app/` is a separate Next.js App Router application. Its Redux store and RTK Query API are in `web-app/src/store/`. The browser store persists auth data in localStorage and login also writes an `auth_token` cookie. `web-app/src/middleware.ts` uses that cookie to redirect unauthenticated users away from protected routes and signed-in users away from login/signup routes.

Do not assume the web app and mobile app share authentication storage or request configuration. They have separate API layers and dependencies, though they consume selected shared packages.

## Shared packages

| Package | Responsibility |
|---|---|
| `packages/api-contracts` | Endpoint constants and shared request/response types |
| `packages/shared-api` | Response helpers, token extraction, retry, and refresh coordination |
| `packages/shared-utils` | Shared utilities including error mapping and environment validation |
| `packages/shared-ui` | Shared UI package; confirm consumers before changing its public API |

## Android tester distribution

The Android application ID is `com.invoiceappclient`, configured in `app.json` and `android/app/build.gradle`. `.github/workflows/firebase-app-distribution.yml` runs on pushes to `master` and on manual dispatch. It regenerates Android using Expo Prebuild, runs `assembleRelease`, then uploads the single APK to Firebase App Distribution. The workflow uses a Firebase service account secret plus the app ID and tester group variables. The generated release build uses the debug signing configuration for internal testing.

Firebase App Distribution delivers builds to invited testers; it is not the automated test runner. Android `versionCode` is currently `1` in `app.json` and should be increased for tester builds that need to update an already-installed version.

## Validation entry points

- Mobile typecheck: `npm run typecheck` from the repository root.
- Web lint/build: `npm run lint` and `npm run build` from `web-app/`.
- Android distribution: run the Firebase App Distribution GitHub Actions workflow.

The root package does not define automated test or lint scripts. Keep architecture details synchronized with the app manifests and source when those change.
