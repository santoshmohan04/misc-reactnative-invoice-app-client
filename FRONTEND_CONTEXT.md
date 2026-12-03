# Frontend Context

Last reviewed: 2026-12-03

This is a code-oriented snapshot of the frontend repository. The concise setup guide is in [README.md](README.md); the system structure and data flows are in [ARCHITECTURE.md](ARCHITECTURE.md).

## Applications

This repository contains two frontend applications and shared TypeScript packages:

| App | Location | Stack | Run locally |
|---|---|---|---|
| Mobile app | Repository root (`App.tsx`, `src/`) | Expo SDK 54, React Native 0.81, React 19, TypeScript | `npm run start` |
| Expo web target | Repository root | React Native Web through Expo | `npm run web` |
| Web app | `web-app/` | Next.js 16, React 19, TypeScript | `cd web-app && npm run dev` |

The root app has a separate package manifest and lockfile from `web-app`. They are not managed as npm workspaces.

## Mobile app

### Structure

- `src/Main.tsx`: app providers, persisted store hydration, and authenticated navigation state.
- `src/components/Routes.tsx`: React Navigation route trees and tabs.
- `src/pages/`: login, signup, splash, profile, list, and form screens.
- `src/store/`: Redux Toolkit slices, typed hooks, and RTK Query APIs.
- `src/shared/`: forms, error handling, logging, and observability.
- `src/features/`: feature-specific UI and helpers, including invoice export.
- `src/types/`: domain/API types and Zod schemas.
- `src/config/env.ts`: API environment selection.

Navigation and form logic use React Navigation, react-hook-form, and Zod. API requests are made through `src/store/apis/authApi.ts` and `dataApi.ts`, with API endpoint definitions and helpers in `packages/`.

The store persists the auth slice through redux-persist and AsyncStorage (`src/store/index.ts`). A SecureStore adapter exists at `src/config/secureStorage.ts`, but the current store does not use it. Do not describe mobile tokens as securely stored unless that wiring changes.

### API environment

`EXPO_PUBLIC_API_URL` can override the API URL. Otherwise `EXPO_PUBLIC_ENV` selects `dev`, `staging`, or `prod` in `src/config/env.ts`. The fallback is `dev`: Android uses `http://10.0.2.2:3333` and iOS uses `http://localhost:3333`. Those local addresses are not reachable by Firebase testers' phones. The Firebase workflow supplies `EXPO_PUBLIC_ENV=staging` by default; change the GitHub Actions variable to `prod` or configure the appropriate public API URL if needed.

### Package identity and Android distribution

The Expo config and Android native app use `com.invoiceappclient` (`app.json`, `android/app/build.gradle`). Android release APKs are distributed through Firebase App Distribution by `.github/workflows/firebase-app-distribution.yml`. The workflow runs on pushes to `master` or manually, regenerates Android with Expo Prebuild, builds one release APK, and sends it to the configured tester group.

Required GitHub Actions settings:

- Secret `FIREBASE_SERVICE_ACCOUNT`: service account JSON with Firebase App Distribution Admin access.
- Variable `FIREBASE_APP_ID`: Firebase's Android App ID.
- Variable `FIREBASE_TESTER_GROUP`: Firebase tester group alias.
- Optional variable `EXPO_PUBLIC_ENV`: API environment (`dev`, `staging`, or `prod`); workflow default is `staging`.

The current Android release configuration uses the debug signing configuration for internal testing. Increase `expo.android.versionCode` in `app.json` for successive tester updates. App Tester is the tester-facing installer; the CI workflow only builds and uploads the APK.

`app.json` and `eas.json` still contain placeholder EAS project and Apple account values. The Firebase Android workflow does not use those placeholders, but EAS cloud builds/submission need real project/account configuration first.

### PDF export

Invoice PDF markup is prepared in `src/utils/invoicePdf.ts`. Export behavior is coordinated in `src/features/invoices/hooks/useInvoiceExport.ts`. Native uses `expo-print` and `expo-sharing`; web uses browser printing and `html2pdf.js`.

## Next.js web app

- Routes and layouts are under `web-app/src/app/` (App Router).
- Redux and RTK Query live in `web-app/src/store/`.
- `web-app/src/middleware.ts` checks the `auth_token` cookie for protected routes.
- `web-app/src/lib/auth-cookie.ts` manages the browser auth cookie.
- The web app has its own dependencies and API layer; it shares selected contracts and helpers from `packages/`.

The web store also persists auth data in browser `localStorage`. Treat this separately from mobile persistence when changing authentication behavior.

## Shared packages

- `packages/api-contracts`: endpoint constants and shared API types.
- `packages/shared-api`: API response, token, retry, and refresh helpers.
- `packages/shared-utils`: shared utilities such as error mapping and environment validation.
- `packages/shared-ui`: shared UI package scaffold; verify actual adoption before assuming either app consumes it.

## Commands and validation

Root scripts: `npm run start`, `npm run android`, `npm run ios`, `npm run web`, and `npm run typecheck`. The root package does not currently define a test or lint script.

Web scripts, run from `web-app/`: `npm run dev`, `npm run build`, `npm run start`, and `npm run lint`.

Keep this snapshot aligned with the manifests and source. For behavior and security changes, inspect the actual store/API implementation rather than relying on this file as a specification.
