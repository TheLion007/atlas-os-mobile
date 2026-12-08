#!/usr/bin/env bash
# Builds the Android APK without any Expo account or cloud service (used by CI, works locally
# with JDK 17 and the Android SDK). Output: build/atlas-os-mobile.apk, signed with the Android
# debug key. scripts/sign-apk.sh signs it with the release key for a GitHub release.
set -euo pipefail
cd "$(dirname "$0")/.."

# versionCode follows the version (1.2.3 -> 10203), so every release can update the previous one.
node -e '
  const fs = require("fs");
  const app = JSON.parse(fs.readFileSync("app.json", "utf8"));
  const [a, b, c] = app.expo.version.split(".").map(Number);
  app.expo.android.versionCode = a * 10000 + b * 100 + c;
  fs.writeFileSync("app.json", JSON.stringify(app, null, 2) + "\n");
  console.log(`version ${app.expo.version}, versionCode ${app.expo.android.versionCode}`);
'

npx expo prebuild --platform android --clean --no-install
(cd android && ./gradlew app:assembleRelease --no-daemon --stacktrace)
mkdir -p build
cp android/app/build/outputs/apk/release/app-release.apk build/atlas-os-mobile.apk
echo "Built build/atlas-os-mobile.apk"
