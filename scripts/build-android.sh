#!/usr/bin/env bash
set -euo pipefail

cd "$(dirname "$0")/.."
export EXPO_NO_TELEMETRY=1
: "${ANDROID_HOME:?Set ANDROID_HOME to the installed Android SDK}"
: "${HINDIFLOW_KEYSTORE:?Set HINDIFLOW_KEYSTORE to an absolute path to your personal signing key}"
: "${HINDIFLOW_STORE_PASSWORD:?Set HINDIFLOW_STORE_PASSWORD using a local secret store}"
test -r "$HINDIFLOW_KEYSTORE"

npx expo prebuild --platform android --no-install
if [[ "${HINDIFLOW_BUILD_BUNDLE:-0}" == 1 ]]; then
  target=bundleRelease
else
  target=assembleRelease
fi
(
  cd android
  "${HINDIFLOW_GRADLE:-./gradlew}" "$target" --console=plain
)
mkdir -p dist
if [[ "$target" == bundleRelease ]]; then
  cp android/app/build/outputs/bundle/release/app-release.aab dist/HindiFlow.aab
else
  verifier="$ANDROID_HOME/build-tools/37.0.0/apksigner"
  inspector="$ANDROID_HOME/build-tools/37.0.0/aapt"
  apk=android/app/build/outputs/apk/release/app-release.apk
  "$verifier" verify "$apk"
  permissions="$("$inspector" dump permissions "$apk")"
  if awk '/android.permission.INTERNET/ { found=1 } END { exit !found }' <<< "$permissions"; then
    printf '%s\n' 'Release unexpectedly requests Internet access.' >&2
    exit 1
  fi
  unzip -l "$apk" assets/index.android.bundle
  cp "$apk" dist/HindiFlow.apk
  ls -lh dist/HindiFlow.apk
fi
