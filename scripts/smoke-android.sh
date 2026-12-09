#!/usr/bin/env bash
set -euo pipefail
cd "$(dirname "$0")/.."
apk="${1:-dist/HindiFlow.apk}"
app=com.hindiflow.learn
test -f "$apk"
: "${ANDROID_HOME:?Set ANDROID_HOME to the installed Android SDK}"
adb="$ANDROID_HOME/platform-tools/adb"
aapt="$ANDROID_HOME/build-tools/37.0.0/aapt"
apksigner="$ANDROID_HOME/build-tools/37.0.0/apksigner"
"$apksigner" verify "$apk"
manifest="$("$aapt" dump badging "$apk")"
grep -F "package: name='$app'" <<< "$manifest"
if grep -Fq 'android.permission.INTERNET' <<< "$manifest"; then
  printf '%s\n' 'Internet permission is present in the APK.' >&2
  exit 1
fi
if [[ "$("$adb" shell settings get global airplane_mode_on | tr -d '\r')" != 1 ]]; then
  printf '%s\n' 'Turn on airplane mode on the selected test device to run the offline smoke check.' >&2
  exit 1
fi
if [[ "$("$adb" shell settings get global wifi_on | tr -d '\r')" == 1 ]]; then
  printf '%s\n' 'Turn off Wi-Fi on the selected test device to run the offline smoke check.' >&2
  exit 1
fi
"$adb" install -r "$apk"
launch="$("$adb" shell am start -W -n "$app/.MainActivity")"
printf '%s\n' "$launch"
grep -Fq 'Status: ok' <<< "$launch"
sleep 3
"$adb" shell pidof "$app"
printf '%s\n' 'Offline package installation and process launch passed.'
