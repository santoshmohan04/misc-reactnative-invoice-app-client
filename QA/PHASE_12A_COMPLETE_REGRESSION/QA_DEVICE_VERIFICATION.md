# Phase 12A – Android Device & Build Verification

## 1. Connected Device Discovery (ADB)

| Property | Command | Observed Value |
|---|---|---|
| ADB Device | `adb devices -l` | `RZ8R30NP83J` (`product:a31xx model:SM_A315F device:a31`) |
| Model | `adb shell getprop ro.product.model` | `SM-A315F` (Samsung Galaxy A31) |
| Android Version | `adb shell getprop ro.build.version.release` | `12` |
| SDK / API Level | `adb shell getprop ro.build.version.sdk` | `31` |
| Screen Resolution | `adb shell wm size` | `Physical size: 1080x2400` |
| Font Scale | `adb shell settings get system font_scale` | `1.3` |

## 2. Installed Application Verification

| Property | Observed Value |
|---|---|
| Package Name | `com.invoiceappclient` |
| Version Name | `1.0.0` |
| Version Code | `1` |
| Min SDK / Target SDK | `minSdk=24` / `targetSdk=36` |
| First Install Time | `2026-12-11 17:22:03` |
| Last Update Time | `2026-12-19 20:27:13` |

## 3. Build & Export Verification

| Check | Command | Result |
|---|---|---|
| TypeScript | `npm run typecheck` | **PASS** (exit code 0) |
| Expo Android JS Export | `npx expo export --platform android --output-dir <scratch>` | **PASS** (`2785 modules`, `AppEntry-2b62d5c4099db48344f304280c647340.hbc`, `8.7MB`) |
| Native Release APK Build | `assembleRelease` | **BLOCKED** (no release signing keystore/credentials configured; `plugins/withReleaseSigning` intentionally fails closed without release credentials) |
| Maestro E2E | `npm run e2e:maestro` | **BLOCKED** (`maestro` CLI not installed / not on PATH) |
| TalkBack | `pm list packages com.google.android.marvin.talkback` | **BLOCKED** (TalkBack package not installed on device) |

## 4. Runtime Stability & Logcat

- App launched cleanly via `adb shell monkey -p com.invoiceappclient -c android.intent.category.LAUNCHER 1`.
- Force-stop (`adb shell am force-stop com.invoiceappclient`) and cold relaunch restored both **authenticated session** and **Dark theme** preference (`evidence/29_restart_dark_session.png`, `evidence/30_dashboard_dark.png`).
- `adb logcat -d -t 100 *:E` filtered for `ReactNative|AndroidRuntime|invoiceappclient|FATAL` showed **0 fatal crashes or unhandled runtime exceptions**.
