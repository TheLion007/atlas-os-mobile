#!/usr/bin/env bash
# Run ONCE, by the maintainer, in Git Bash (Windows) or any shell with openssl and the GitHub CLI
# (`gh auth login` done). It creates the app's release signing key and gives it to GitHub Actions
# as repository secrets. Nothing is committed.
#
#   bash scripts/make-signing-key.sh [folder outside the repository]
#
# KEEP the created folder safe (and back it up): every future release must be signed with this
# same key, otherwise phones cannot install the update and must uninstall and pair again.
set -euo pipefail
dir="${1:-$HOME/atlas-os-mobile-signing}"
if [ -e "$dir/release.p12" ]; then
  echo "A key already exists in $dir: not overwriting it." >&2
  exit 1
fi
mkdir -p "$dir"
read -r -s -p "Choose a password for the key (at least 12 characters): " PASS; echo
read -r -s -p "Type it again: " PASS2; echo
[ "$PASS" = "$PASS2" ] || { echo "The passwords differ." >&2; exit 1; }
[ "${#PASS}" -ge 12 ] || { echo "Too short." >&2; exit 1; }
export PASS

openssl req -x509 -newkey rsa:4096 -sha256 -days 10000 \
  -subj "/CN=Atlas OS mobile" -keyout "$dir/key.pem" -out "$dir/cert.pem" -passout env:PASS
openssl pkcs12 -export -name atlasos -inkey "$dir/key.pem" -in "$dir/cert.pem" \
  -out "$dir/release.p12" -passin env:PASS -passout env:PASS
rm -f "$dir/key.pem"

base64 -w0 "$dir/release.p12" | gh secret set ANDROID_KEYSTORE_BASE64
printf '%s' "$PASS" | gh secret set ANDROID_KEYSTORE_PASSWORD
unset PASS PASS2
echo "Done. Key in $dir/release.p12 (back it up with its password). GitHub secrets are set."
