# InvoiceAppClient mobile app

Expo / React Native app for Android and iOS to manage merchant profiles, customers, items, and invoices.

## Stack

- Expo SDK 54, React Native 0.81, React 19, TypeScript 5.9
- Redux Toolkit + RTK Query
- React Hook Form + Zod
- Expo Print, Expo Sharing, AsyncStorage, and Sentry

## Run locally

Prerequisites: Node.js LTS, npm, and an Android/iOS simulator or device.

The app defaults to the production API endpoint `https://miscnodeapis.misctechapps.org`. To use a local backend during development, set `.env`:

```env
EXPO_PUBLIC_ENV=dev
EXPO_PUBLIC_API_URL=http://localhost:3333
```

For a physical device, use the computer's LAN IP. Android emulator can use `http://10.0.2.2:3333`. The Firebase tester build uses the production endpoint by default; set the `EXPO_PUBLIC_ENV` Actions variable to `dev`, `staging`, or `prod` to select another configured environment.

```bash
npm ci
npm run start
```

Commands:

- `npm run android` — open Android.
- `npm run ios` — open iOS.
- `npm run typecheck` — run TypeScript checks.

Keep `react-dom` aligned with `react`, and `promise` aligned with React Native's version: Tamagui and Sentry import them during native bundling.

Invoice line descriptions are read-only catalogue snapshots, not editable per invoice. New lines use the selected item's current description; saved draft lines retain their captured description, and issued invoices retain their frozen snapshots. Edit the catalogue item before adding a new line to use a different description.

## Structure

- `src/` — screens, components, features, state, shared logic, and configuration.
- `packages/api-contracts` — API endpoint constants and DTOs.
- `packages/shared-api` — shared response/token/retry helpers.
- `android/`, `ios/` — native platform projects.
- `.github/workflows/firebase-app-distribution.yml` — Android tester distribution.

The backend is maintained separately: https://github.com/jKh98/invoice-app-backend

## Android tester distribution

The workflow builds an APK and uploads it to Firebase App Distribution on pushes to `master` or manual dispatch. Configure these GitHub Actions values:

- Secret `FIREBASE_SERVICE_ACCOUNT` — service-account JSON with Firebase App Distribution access.
- Variable `FIREBASE_APP_ID` — Firebase Android App ID.
- Variable `FIREBASE_TESTER_GROUP` — tester group alias.
- Optional variable `EXPO_PUBLIC_ENV` — `dev`, `staging`, or `prod`; defaults to `prod`.

The workflow distributes builds; it does not run automated tests. It caches npm and Gradle data and builds only for ARM64 devices to reduce build time; the APK will not run on x86 emulators or 32-bit devices. Increase `expo.android.versionCode` in `app.json` before sending updates to existing testers. The current internal release uses debug signing. EAS configuration contains placeholders and is not ready for cloud builds/submission.

## Build an Android release locally

Install JDK 17 and Android Studio. From **SDK Manager**, install Android SDK Platform 36, Android SDK Build-Tools 36.0.0, and NDK 27.1.12297006. Gradle reads the SDK path from `ANDROID_HOME`, `ANDROID_SDK_ROOT`, or `android/local.properties`.

If Android Studio uses its default SDK location, configure it for the current Git Bash session:

```bash
export ANDROID_HOME="$(cygpath -u "$LOCALAPPDATA")/Android/Sdk"
export ANDROID_SDK_ROOT="$ANDROID_HOME"
export PATH="$ANDROID_HOME/platform-tools:$PATH"
```

Check that the path exists and contains `platforms/android-36`:

```bash
test -d "$ANDROID_HOME/platforms/android-36" && echo "Android SDK found"
```

Then regenerate the native Android project from the Expo config and build the APK:

```bash
npx expo prebuild --clean --platform android --no-install
cd android
./gradlew assembleRelease
```

The APK is written to `android/app/build/outputs/apk/release/app-release.apk`. `prebuild --clean` replaces the generated Android project, so keep native customizations in Expo config/plugins or commit them before regenerating. The SDK path is machine-specific; `android/local.properties` is ignored by Git if you prefer to set `sdk.dir` there.
