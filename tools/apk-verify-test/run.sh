#!/usr/bin/env bash
# Builds the test APKs with throw-away keys, then runs the instrumented tests on the emulator.
set -euo pipefail
cd "$(dirname "$0")"
src=../../modules/apk-install/android/src/main/java/expo/modules/apkinstall/ApkVerifier.kt
mkdir -p src/main/java/expo/modules/apkinstall src/androidTest/assets
cp "$src" src/main/java/expo/modules/apkinstall/

out=build/outputs/apk/debug
assets=src/androidTest/assets
build() { gradle --no-daemon -q assembleDebug "$@" && cp "$out"/*.apk "$assets/$name"; }
name=good.apk build -Pcode=2
name=same-version.apk build -Pcode=1
name=other-package.apk build -Pcode=2 -PappId=io.test.other

tmp="$(mktemp -d)"
keytool -genkeypair -keystore "$tmp/other.p12" -storetype PKCS12 -storepass throwaway -keypass throwaway \
  -alias other -keyalg RSA -keysize 2048 -validity 2 -dname "CN=throwaway"
bt="$(ls -d "$ANDROID_HOME"/build-tools/* | sort -V | tail -1)"
"$bt/apksigner" sign --ks "$tmp/other.p12" --ks-pass pass:throwaway --out "$assets/other-key.apk" "$assets/good.apk"
rm -rf "$tmp"

head -c 4096 /dev/urandom > "$assets/garbage.apk"
# A few bytes changed in the middle of a correctly signed file.
cp "$assets/good.apk" "$assets/tampered.apk"
size=$(stat -c %s "$assets/tampered.apk")
printf 'XXXXXXXX' | dd of="$assets/tampered.apk" bs=1 seek=$((size / 3)) conv=notrunc status=none
rm -f "$assets"/*.idsig

gradle --no-daemon connectedDebugAndroidTest -Pcode=1
