# Android device verification

| Field | Observed |
|---|---|
| Execution date | 2026-12-19 (IST); initial unauthorized state, then authorized after phone prompt |
| ADB connection | `RZ8R30NP83J`, `device`, `product:a31xx`, `model:SM_A315F`, `device:a31`, `transport_id:1` |
| Device | Samsung SM-A315F (Galaxy A31), Android 12, SDK/API 31, build `SP1A.210812.016.A315FXXS5DXB3`, ABI `arm64-v8a` |
| Display | Physical 1080×2400; `font_scale=1.3`; configured app orientation portrait |
| Storage | `/data/user/0`: 108G total, 37G used, 71G available, 35% used at discovery |
| Package / activity | `com.invoiceappclient` / `.MainActivity`; path `/data/app/~~V4BX0WmpIiuf4qvwc5jEow==/com.invoiceappclient-hlGBZAXwyzayQ4EG2KzpmQ==/base.apk` |
| Version | `versionName=1.0.0`; `versionCode=1`; `minSdk=24`; `targetSdk=36` |
| Installation | First install `2026-12-11 17:22:03`; last update `2026-12-15 15:47:56`; installer `com.google.android.packageinstaller`; `User 0: installed=true, enabled=0` |
| Build type | `dumpsys package` flags show `HAS_CODE ALLOW_CLEAR_USER_DATA ALLOW_BACKUP` and no `DEBUGGABLE` flag; no APK artifact/signature verification was performed. Existing native installation launched. |
| Metro / Expo | No `adb reverse` or `adb forward` mappings; host 127.0.0.1:8081 closed. Native package independently launched; Expo Go not found in the package command's filtered output. No Metro server or deployment started. |
| Foreground | Native app reached `com.invoiceappclient/.MainActivity`; login UI captured. No authenticated account was available for this execution. |
| Cold/warm measurements | Cold `LaunchState: COLD`: 1,577 ms total/1,583 ms wait (first), 1,611/1,617 ms (restart); warm: 95/99 ms. These are ADB launch times, not full UI or production performance benchmarks. |
| Network | Production health anonymous GET 200; anonymous protected invoice/payment GETs 401. No offline/timeout/5xx injection; no login request sent. |
| Crash/ANR | Sampled crash buffer and main log; no `com.invoiceappclient` fatal exception or ANR found in sampled window. Earlier crash buffer contained an unrelated `ileged_process0` `SIGSEGV` (12-16); not attributed to app. Scope limited to login/recovery/signup/appearance actions. |
| Accessibility | UI Automator observed Email/Password labels, required state, Show/Hide password, login/recovery/signup controls and theme labels. `enabled_accessibility_services` contained only an unrelated ChatGPT screen-context service. No TalkBack package found in `pm list packages` filtering; it was not installed/enabled, and existing service was not modified. |
| Layout | Login and signup captured at 1.3 scale; observed login controls fit. `Sign In` bounds `[129,1629][951,1771]` (142 px high); password toggle ~126 px high. At Android density 2.625 (derived from 1080 px / 411 dp), these are ~54 and 48 dp respectively. Authenticated invoice/customer sort clipping, action rows and FAB were not observed; no screenshot attachments were supplied. |
| iOS | Windows host; `xcrun` absent. No simulator/device verification claimed. |

## Device evidence

All screenshots and accessibility trees are safe login/signup states, with no real user, email, password or financial record entered. `not-an-email` was a synthetic invalid value; no valid credentials were entered.

| Evidence | Meaning |
|---|---|
| `evidence/login-initial.png`, `evidence/login-initial.xml` | Initial signed-out login and accessible controls |
| `evidence/login-empty.xml` | `Email is required`; `Password is required` |
| `evidence/login-invalid.xml` | `Invalid email format`; password still required |
| `evidence/password-show.xml` | `Hide password` label and password field behavior |
| `evidence/login-dark.png`, `evidence/login-dark.xml` | `Theme: Dark` |
| `evidence/login-system.xml` | `Theme: System` |
| `evidence/login-restored-light.xml`, `evidence/login-restart.xml`, `evidence/login-restart.png` | Light restored and persisted after cold restart |
| `evidence/forgot-initial.xml`, `evidence/forgot-empty.xml`, `evidence/login-return.xml` | Forgot screen; empty email validation; back navigation |
| `evidence/signup.png`, `evidence/signup.xml`, `evidence/login-final.xml` | Signup and labels; return to login |

No screenshots of invoice/customer sort controls were supplied in the attachment. The issue was unverified in the initial run; it was subsequently reproduced and captured in safe crops during authenticated testing.

## Authenticated continuation

The user supplied account credentials and confirmed USB debugging. The same Samsung device was authenticated against production. Dashboard and all four additional tabs loaded; invoice/customer/item/pending-payment counts were 28/56/74/9. Invoice and customer picker labels were visibly clipped at 1.3 font; the invoice FAB obscured a DRAFT badge. Safe crops are `evidence/invoice-sort.png`, `evidence/customer-sort.png`, and `evidence/invoice-fab.png`. No personal or financial text remains in these crops. Synthetic empty search, unsupported filters, Profile and Settings were exercised without business mutations. See `QA_AUTHENTICATED_READONLY_ADDENDUM.md`.
