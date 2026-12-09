# HindiFlow

HindiFlow is a React Native Android app for English speakers learning how words agree in Hindi. It teaches noun gender through phrases, then works through possessives, adjectives, habitual and progressive forms, and perfective agreement with ने and को.

The app bundles its course, illustrations, and fonts and stores progress in SQLite. It has no account, backend, analytics SDK, or update service. Offline Hindi speech uses Android's installed voice and recognition services. Text and local recording are available when the device has no suitable Hindi language pack.

## Run the checks

Use Node.js 24 and the checked-in lockfile.

```sh
npm ci
npm run lint
npm run typecheck
npm test
npm run validate:curriculum
```

The requested design skills can be restored into this checkout with `scripts/install-design-skills.sh`.

## Build and install an APK

1. Install JDK 21 and JDK 17. Gradle runs with JDK 21, and the React Native Gradle plugin also requests a JDK 17 toolchain. If Gradle cannot find the latter, configure `org.gradle.java.installations.paths` in your local Gradle user properties.
2. Set `ANDROID_HOME` to an Android SDK with platform-tools, platform `android-37.0`, Build-Tools `37.0.0`, NDK `27.1.12297006`, and CMake `3.30.5`. Accept SDK licenses through the official SDK manager.
3. Run `npm ci`. Gradle needs Google's Android Maven repository, Maven Central, the Gradle plugin portal, and **repo.reactnative.dev**, the redirect target for the React Native Android artifact. Build-time access is separate from APK runtime access.
4. Create a personal signing key if you do not already have one. Run the command below and enter a strong password at the prompt. Keep the key and password backed up outside the checkout.

   ```sh
   keytool -genkeypair -storetype PKCS12 -keystore /absolute/private/path/hindiflow.p12 \
     -alias hindiflow -keyalg RSA -keysize 3072 -validity 10000 -dname "CN=HindiFlow Personal"
   ```

5. Set `HINDIFLOW_KEYSTORE` to that absolute path and inject `HINDIFLOW_STORE_PASSWORD` from local secret storage. Set `HINDIFLOW_KEY_ALIAS` and `HINDIFLOW_KEY_PASSWORD` only if they differ from the defaults. Run:

   ```sh
   npm run build:apk
   ```

The build script prebuilds the Android project, runs Gradle `assembleRelease`, verifies the signature, checks for the packaged JS bundle and rejects a release with Internet permission. On success it writes `dist/HindiFlow.apk`. Install it on Android 7.0 or later using the device file manager or `adb install -r dist/HindiFlow.apk`. The installed release uses its bundled Hermes code and assets.

For future updates, increment the Android version code in the Expo configuration, use the same application ID and signing key, and install over the existing app. To build a Play Store upload bundle, use your upload key and run `HINDIFLOW_BUILD_BUNDLE=1 npm run build:apk`. That writes `dist/HindiFlow.aab` after a successful `bundleRelease`. Play Console enrollment and upload are separate steps.

## Project notes

- [Architecture and design](docs/architecture.md)
- [Curriculum coverage, test results and current build status](docs/validation.md)
