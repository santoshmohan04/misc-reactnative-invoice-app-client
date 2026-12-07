# Mobile frontend architecture

The repository contains the Expo / React Native app for iOS and Android. The backend is maintained separately; see the API link in [README.md](README.md).

## App structure

- `App.tsx` and `src/Main.tsx`: entry point, providers, hydration, and navigation.
- `src/components/Routes.tsx`: authentication and signed-in route trees.
- `src/pages/`: authentication, profile, list, splash, and form screens.
- `src/store/`: Redux Toolkit state, RTK Query APIs, and selectors.
- `src/shared/`: forms, errors, logging, and observability.
- `src/features/`: domain-specific UI and helpers, including invoices and PDF export.
- `src/types/`, `src/config/`, `src/utils/`: domain contracts, environment/security configuration, and utilities.
- `packages/api-contracts`: shared endpoint constants and API DTOs consumed by mobile.
- `packages/shared-api`: response/token/retry helpers consumed by mobile.

## State and API

`src/store/index.ts` combines auth, feature UI slices, and RTK Query APIs. Auth state is currently persisted through redux-persist and AsyncStorage; credentials are not yet stored in platform secure storage. API cache is not persisted.

`src/store/apis/` defines auth and invoice/customer/item requests. API endpoints and shared helpers live in `packages/api-contracts` and `packages/shared-api`. Environment selection is in `src/config/env.ts`; physical devices and distributed builds need a reachable API URL.

Invoice/customer/item validation uses Zod and React Hook Form. Invoice document markup is generated in `src/utils/invoicePdf.ts`, with export orchestration in `src/features/invoices/hooks/useInvoiceExport.ts`; native printing and sharing use Expo Print and Expo Sharing.

## Android tester distribution

`.github/workflows/firebase-app-distribution.yml` regenerates Android with Expo Prebuild, builds a release APK, and distributes it through Firebase App Distribution. Distribution is not automated test execution. Review `app.json` versionCode for successive tester updates. The release build currently uses the debug signing configuration for internal testing.

## Validation entry points

- Mobile typecheck: `npm run typecheck`.
- Local Android release APK: follow the SDK setup and clean-prebuild steps in [README.md](README.md).
- Android tester build/distribution: Firebase App Distribution workflow.

Keep this file aligned with manifests and source when architecture changes.
