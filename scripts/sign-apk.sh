#!/usr/bin/env bash
# Signs build/atlas-os-mobile.apk with the release key (CI only). The key never lives in the
# repository: it comes from the repository secrets set by scripts/make-signing-key.sh.
#   ANDROID_KEYSTORE_BASE64   the PKCS#12 key store, base64
#   ANDROID_KEYSTORE_PASSWORD its password
# Every release must be signed with the same key, or phones cannot update the app.
set -euo pipefail
cd "$(dirname "$0")/.."
out="${1:?usage: sign-apk.sh <output.apk>}"

if [ -z "${ANDROID_KEYSTORE_BASE64:-}" ] || [ -z "${ANDROID_KEYSTORE_PASSWORD:-}" ]; then
  echo "::error::No release key: run scripts/make-signing-key.sh once (see README)." >&2
  exit 1
fi
ks="${RUNNER_TEMP:-/tmp}/atlas-release.p12"
echo "$ANDROID_KEYSTORE_BASE64" | base64 -d > "$ks"
trap 'rm -f "$ks"' EXIT

bt="$(ls -d "$ANDROID_HOME"/build-tools/* | sort -V | tail -1)"
"$bt/apksigner" sign \
  --ks "$ks" --ks-type PKCS12 --ks-key-alias atlasos \
  --ks-pass env:ANDROID_KEYSTORE_PASSWORD --key-pass env:ANDROID_KEYSTORE_PASSWORD \
  --out "$out" build/atlas-os-mobile.apk
"$bt/apksigner" verify --print-certs "$out" | head -3
