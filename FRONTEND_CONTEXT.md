# Mobile app context

Last reviewed: 2026-12-04

This repository is focused on the Expo / React Native mobile app for Android and iOS. Backend source is maintained separately.

## Stack and structure

- Expo SDK 54, React Native 0.81, React 19, TypeScript.
- `src/Main.tsx`: providers, store hydration, and route integration.
- `src/components/Routes.tsx`: React Navigation stacks and tabs.
- `src/pages/`: authentication, profile, splash, list, and form screens.
- `src/store/`: Redux Toolkit, RTK Query, and auth/data API slices.
- `src/shared/`: forms, validation, errors, logging, and observability.
- `src/features/`: domain components and invoice helpers/export.
- `packages/api-contracts` and `packages/shared-api`: shared API endpoint/types and request helpers used by mobile.

## Authentication and API

The store persists auth state through redux-persist and AsyncStorage today; credentials are not yet stored in platform secure storage. API cache is not persisted.

`src/config/env.ts` selects the API URL. `EXPO_PUBLIC_API_URL` takes precedence, followed by `EXPO_PUBLIC_ENV` (`dev`, `staging`, or `prod`); the environment defaults to `prod`, which uses `https://miscnodeapis.misctechapps.org`. Set `EXPO_PUBLIC_ENV=dev` to use the emulator/host-specific local API URL. The Firebase tester build also defaults to `prod`.

Auth and feature requests are defined in `src/store/apis/`. Contracts and token/response helpers are in `packages/`. Verify current request behavior against the separate backend before changing DTOs.

## Build and delivery

The checked-in Android project must be regenerated from Expo config with `npx expo prebuild --clean --platform android --no-install` before a local release build; this avoids stale React Native autolinking files. A local Android build also requires JDK 17 and Android SDK Platform 36, Build-Tools 36.0.0, and NDK 27.1.12297006. See [README.md](README.md) for SDK path setup and the Gradle command.

The Firebase App Distribution workflow follows the clean prebuild process, builds Android APKs, and distributes them to testers; it does not run app tests. Configure the Firebase service account secret and Firebase app/group variables in repository Actions settings. Increment `expo.android.versionCode` for tester updates. EAS project/account values remain placeholders unless cloud EAS builds are configured.

## Commands

- `npm run start` — start Expo.
- `npm run android` / `npm run ios` — start on a simulator/device.
- `npm run typecheck` — TypeScript check.

The root package currently has no lint or test script. Keep this context synchronized with actual manifests and source.
