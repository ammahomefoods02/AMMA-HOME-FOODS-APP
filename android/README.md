# Amma Home Foods Android app

## Build the Android APK

The repository's **Amma Home Foods Android APK** GitHub Actions workflow builds the production-configured Android debug APK. It runs on qualifying pushes to `main` and can also be started manually from GitHub Actions.

The build uses the production API endpoint `https://api.ammahomepickles.in/api` and requires the repository variable `VITE_GOOGLE_CLIENT_ID` plus the repository secret `ANDROID_DEBUG_KEYSTORE_BASE64`. The keystore must match the signing certificate used by the installed app so the APK can update it in place.

The workflow verifies the package name and version before uploading the artifact named `Amma-Home-Foods-Android-APK`.

## Local build

From the repository root, install dependencies and build the web assets, then sync Capacitor and assemble the Android debug APK:

```bash
npm ci
npm run build
npx cap sync android
cd android
./gradlew assembleDebug
```

The APK output is `android/app/build/outputs/apk/debug/app-debug.apk`.

Do not commit signing keys, passwords, API secrets, or generated build outputs.
