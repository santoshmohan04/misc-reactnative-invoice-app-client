# Automated E2E Tests (Maestro)

## 1. Install Maestro (one time)
Follow the official Windows instructions from https://docs.maestro.dev/getting-started/installing-maestro (or install inside WSL/Git Bash via `curl -Ls "https://get.maestro.mobile.dev" | bash`).

## 2. Prepare Device & Local Backend
```powershell
adb reverse tcp:3333 tcp:3333
adb reverse tcp:8081 tcp:8081

$env:EXPO_PUBLIC_API_URL='http://localhost:3333'
$env:EXPO_PUBLIC_ENV='dev'
npx expo start --localhost --port 8081
```
Open the app in Expo Go on your phone (or emulator):
```powershell
adb shell am start -a android.intent.action.VIEW -d "exp://127.0.0.1:8081" host.exp.exponent
```

## 3. Run the Suite (One Command)
Sign in first (or run `auth_login.yaml` with your test credentials), then run:
```powershell
npm run e2e:maestro
```
Or run the optional login flow:
```powershell
maestro test -e TEST_EMAIL=markrayn@gmail.com -e TEST_PASSWORD=06c01a1036 .maestro/auth_login.yaml
```

> **Note:** For a native debug build (`com.invoiceappclient`) instead of Expo Go, pass `--app-id com.invoiceappclient` or update `appId` in the YAML files.
