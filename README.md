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

## Design system and themes

Authentication and shared UI components use the semantic palette in
`src/theme/tokens.ts`. Components consume `useAppTheme()` instead of local
hexadecimal theme colours. Available semantic values include `background`,
`surface`, `textPrimary`, `textSecondary`, `primary`, `border`, `error`,
`success`, `inputBackground`, `inputBorder`, and `placeholder`.

The app supports system, light, and dark themes. Users can switch preferences
from the Login or Settings screen; the preference is persisted with AsyncStorage
and restored before the authenticated or unauthenticated routes render. Profile
edits use the existing user profile endpoint and fields; Settings currently
contains the locally persisted appearance preference. Tamagui remains the
existing UI configuration provider, with the resolved light or dark theme passed
through `TamaguiProvider`.

Reusable authentication components live under `src/shared/components`:
`AppScreen`, `AppCard`, `AppTextInput`, `AppPasswordInput`, `AppButton`, and
`AppErrorMessage`. Use these components for new theme-aware forms, and add new
semantic values centrally in `src/theme/tokens.ts` rather than in individual
screens.

Invoice line descriptions are read-only catalogue snapshots, not editable per invoice. New lines use the selected item's current description; saved draft lines retain their captured description, and issued invoices retain their frozen snapshots. Edit the catalogue item before adding a new line to use a different description.

Draft invoices can be issued from Invoice details; issuing freezes the invoice and
enables manual payment recording. Email sending is available for issued invoices
with an existing payment record because the backend resolves delivery from that
payment ID. The app does not create a payment merely to send an email. Invoice
filters expose only backend-supported statuses: Draft, Issued, Paid, Void and
Archived. Existing catalogue items can edit tax as a percentage (0–100, up to
two decimals); the active backend only supports tax on item updates, not creation.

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
- Secrets `ANDROID_RELEASE_KEYSTORE_BASE64`, `ANDROID_RELEASE_STORE_PASSWORD`,
  `ANDROID_RELEASE_KEY_ALIAS`, and `ANDROID_RELEASE_KEY_PASSWORD` — a private
  release keystore (base64 encoded) and its credentials.
- Optional variable `EXPO_PUBLIC_ENV` — `dev`, `staging`, or `prod`; defaults to `prod`.

The workflow distributes builds; it does not run automated tests. It caches npm and Gradle data and builds only for ARM64 devices to reduce build time; the APK will not run on x86 emulators or 32-bit devices. Increase `expo.android.versionCode` in `app.json` before sending updates to existing testers. A new signing key cannot update an installation signed by the old debug key; testers must uninstall it first. EAS configuration contains placeholders and is not ready for cloud builds/submission.

To add the keystore to the current GitHub repository without printing its
base64 contents, authenticate `gh` for the repo and pipe it directly to the
secret store:

```bash
base64 "$ANDROID_RELEASE_STORE_FILE" | tr -d '\n' | gh secret set ANDROID_RELEASE_KEYSTORE_BASE64
```

Add the three password/alias values as repository Actions secrets through
GitHub's secret UI (or `gh secret set` with secure standard input). Never put
them in workflow YAML, repository variables, Gradle properties, or command-line
arguments. Firebase App Distribution accepts the resulting signed APK; ensure
the Firebase app's Android application ID is `com.invoiceappclient`.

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

Create a private keystore outside the repository. `keytool` prompts for
passwords; do not put passwords on the command line:

```bash
mkdir -p "$HOME/.android/keys"
export ANDROID_RELEASE_STORE_FILE="$HOME/.android/keys/invoiceapp-release.jks"
keytool -genkeypair -v \
  -keystore "$ANDROID_RELEASE_STORE_FILE" \
  -storetype PKCS12 \
  -keyalg RSA -keysize 3072 -validity 10000 \
  -alias invoiceapp-release
```

In the same shell, supply the values securely (avoid shell history and shared
logs):

```bash
read -r -s -p "Keystore password: " ANDROID_RELEASE_STORE_PASSWORD; echo
export ANDROID_RELEASE_STORE_PASSWORD
export ANDROID_RELEASE_KEY_ALIAS=invoiceapp-release
read -r -s -p "Key password: " ANDROID_RELEASE_KEY_PASSWORD; echo
export ANDROID_RELEASE_KEY_PASSWORD
```

Release builds fail before task execution if any signing variable is missing,
the keystore file is absent, or its bytes match the checked-in debug keystore.
The release build type is assigned only the `secureRelease` signing config;
debug builds retain the standard Android debug key. Expo prebuild changes the
generated release config to `signingConfig null` and adds the guarded Gradle
script, so generated releases also cannot fall back to debug signing.

Regenerate the native Android project from Expo config and build the APK:

```bash
npx expo prebuild --clean --platform android --no-install
(cd android && ./gradlew assembleRelease)
```

Verify the APK signature and print its signing certificate SHA-256 fingerprint
(no password is printed):

```bash
APK=android/app/build/outputs/apk/release/app-release.apk
apksigner verify --verbose --print-certs "$APK"
keytool -list -v -keystore "$ANDROID_RELEASE_STORE_FILE" -alias "$ANDROID_RELEASE_KEY_ALIAS"
```

Use the APK certificate SHA-256 fingerprint reported by `apksigner` in
Android `assetlinks.json` for this installed/distributed signing key (use the
Play app-signing certificate instead if Google Play re-signs the APK). To test
association verification on an Android 12+ device after installing the APK:

```bash
adb shell pm verify-app-links --re-verify com.invoiceappclient
adb shell pm get-app-links com.invoiceappclient
```

Before creating or committing a release, confirm the local keystore path stays
ignored and no release key is tracked:

```bash
git check-ignore -v "$ANDROID_RELEASE_STORE_FILE"
git ls-files '*.jks' '*.p12' '*.keystore'
```

The last command should list only the repository's standard `android/app/debug.keystore`.

The APK is written to `android/app/build/outputs/apk/release/app-release.apk`.
The Expo plugin and release-signing Gradle guard are tested against the
installed Expo template, but an Android Gradle build requires the Android SDK
and signing credentials and has not been verified here. `prebuild --clean`
replaces the generated Android project; preserve other native customizations in
Expo config/plugins. The SDK path is machine-specific; `android/local.properties`
is ignored by Git if you prefer to set `sdk.dir` there.

## Password recovery on mobile

The backend sends `${FRONTEND_URL}/password-reset?token=...`. Recovery requests,
reset confirmations, and authenticated changes use the existing `/user/password-reset/request`,
`/user/password-reset/confirm`, and `/user/change-password` endpoints. The server
returns the same response for unknown addresses and mail-delivery failures; a
success response does not guarantee delivery.

The native app accepts the backend HTTPS link only when
`EXPO_PUBLIC_RESET_LINK_ORIGIN` is set at build time to the exact HTTPS origin of
`FRONTEND_URL` (without a path). Token-bearing custom-scheme reset links are not
supported because other apps can claim the scheme. The backend defaults to localhost and its
deployed frontend origin is not known here; its generated HTTPS links will **not**
open the app automatically until the following deployment work is completed:

1. Set the backend `FRONTEND_URL` to the controlled HTTPS origin, and set the
   matching `EXPO_PUBLIC_RESET_LINK_ORIGIN` when building the mobile app.
2. Configure an Android `https` VIEW intent filter for the host and
   `/password-reset` in both Expo `android.intentFilters` and the checked-in
   Android manifest, with `autoVerify`, `DEFAULT` and `BROWSABLE`. The current
   Android application ID is `com.invoiceappclient`. Serve
   `https://<host>/.well-known/assetlinks.json` over HTTPS without redirects:

   ```json
   [{
     "relation": ["delegate_permission/common.handle_all_urls"],
     "target": {
       "namespace": "android_app",
       "package_name": "com.invoiceappclient",
       "sha256_cert_fingerprints": ["<RELEASE_SIGNING_CERTIFICATE_SHA256>"]
     }
   }]
   ```

   Substitute the SHA-256 certificate fingerprint of the installed build
   (including the Play app-signing certificate for Play-distributed builds).
   Configure the private release signing credentials described above first.
3. Configure Expo `ios.associatedDomains` and the signed iOS target's
   `com.apple.developer.associated-domains` entitlement with `applinks:<host>`.
   Serve `https://<host>/.well-known/apple-app-site-association` as
   `application/json`, without a `.json` extension or redirects:

   ```json
   {
     "applinks": {
       "apps": [],
       "details": [{
         "appID": "<APP_IDENTIFIER_PREFIX>.<ACTUAL_BUNDLE_ID>",
         "paths": ["/password-reset"]
       }]
     }
   }
   ```

   Use the signed app's application-identifier prefix (usually the Apple Team
   ID) and actual bundle ID. Expo declares `com.invoiceappclient`, but the
   checked-in Xcode target currently uses
   `org.reactjs.native.example.InvoiceAppClient`; reconcile the signed target,
   provisioning profile, Expo config, and association file before release.
   No associated-domain entitlement is configured in the checked-in project.
   Rebuild and reinstall both native apps after configuring them.
4. Provide a secure web reset page for users without the app; never redirect
   reset tokens to a custom scheme, log URL query strings, or send tokens to analytics.

The reset token is held only in memory, not navigation parameters or persisted
state. Invalid, used, expired, and password-change-invalidated links share the
backend's generic invalid-or-expired message. HTTPS association must be verified
before password-reset links can open the mobile app.
The app checks the configured HTTPS origin; it cannot itself attest that the
operating system verified the domain association. Explicit or otherwise
unverified link delivery must not be treated as proof of verification.

Sentry's JavaScript callbacks filter sensitive fields, request/response bodies,
headers, URL queries, and console breadcrumbs. Configure Sentry's server-side
data scrubbing as defense in depth and verify native events and SDK settings
with synthetic data on release builds. Never put credentials or reset URLs in
free-form errors or logs: pattern-based filtering cannot identify every secret.

Manual verification on Android and iOS should cover cold and foreground opens
from an actual email, invalid/expired/reused links, reset and subsequent login,
authenticated password change and re-login, logout, and refresh after session
invalidation. Check both platforms' association verification on release-signed
builds. These steps require a deployed backend, mail service, domain, and devices.
