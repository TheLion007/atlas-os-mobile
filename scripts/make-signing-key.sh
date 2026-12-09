#!/usr/bin/env bash
# Run ONCE, by the maintainer, in Git Bash (Windows) or any shell with openssl and the GitHub CLI
# (`gh auth login` done). It creates the app's release signing key and gives it to GitHub Actions
# as repository secrets. Nothing is committed.
#
#   bash scripts/make-signing-key.sh [--no-secrets] [folder outside the repository]
#
#   --no-secrets   only create the key and check it; do not touch GitHub (also used by the tests)
#
# KEEP the created folder safe (and back it up): every future release must be signed with this
# same key, otherwise phones cannot install the update and must uninstall and pair again.
#
# The script never writes a secret before the key store exists, opens with its password and gives a
# non-empty value: a failure stops it with a message and leaves the secrets as they were.
set -euo pipefail

fail() { echo "ERROR: $*" >&2; exit 1; }

secrets=1
if [ "${1:-}" = "--no-secrets" ]; then secrets=0; shift; fi
dir="${1:-$HOME/atlas-os-mobile-signing}"

command -v openssl >/dev/null || fail "openssl was not found (it comes with Git for Windows)."
command -v base64 >/dev/null || fail "base64 was not found."
if [ "$secrets" = 1 ]; then
  command -v gh >/dev/null || fail "The GitHub CLI (gh) was not found."
  gh auth status >/dev/null 2>&1 || fail "Not logged in to GitHub: run 'gh auth login' first."
fi

# OpenSSL on Windows may be a native program that does not understand Git Bash paths such as
# /c/Users/...: give it Windows paths (C:/Users/...) when cygpath exists, the paths as they are
# elsewhere. MSYS_NO_PATHCONV also keeps Git Bash from rewriting "/CN=..." into a file path.
winpath() { if command -v cygpath >/dev/null; then cygpath -m "$1"; else printf '%s' "$1"; fi; }
ossl() { MSYS_NO_PATHCONV=1 MSYS2_ARG_CONV_EXCL='*' openssl "$@"; }

if [ -e "$dir/release.p12" ]; then
  fail "A key already exists in $dir: not overwriting it."
fi
mkdir -p "$dir"
dir="$(cd "$dir" && pwd)"
key="$dir/key.pem" cert="$dir/cert.pem" p12="$dir/release.p12" log="$dir/openssl.log"
# Never leave a half-made key behind: the private key file only exists while the script runs.
trap 'rm -f "$key" "$cert" "$log"' EXIT

read -r -s -p "Choose a password for the key (at least 12 characters): " PASS; echo
read -r -s -p "Type it again: " PASS2; echo
[ "$PASS" = "$PASS2" ] || fail "The passwords differ."
[ "${#PASS}" -ge 12 ] || fail "The password is too short (12 characters at least)."
export PASS

ossl req -x509 -newkey rsa:4096 -sha256 -days 10000 \
  -subj "/CN=Atlas OS mobile" -keyout "$(winpath "$key")" -out "$(winpath "$cert")" \
  -passout env:PASS 2>"$log" || { cat "$log" >&2; fail "openssl could not create the key."; }
[ -s "$key" ] && [ -s "$cert" ] || fail "The key or the certificate was not written in $dir."

ossl pkcs12 -export -name atlasos -inkey "$(winpath "$key")" -in "$(winpath "$cert")" \
  -out "$(winpath "$p12")" -passin env:PASS -passout env:PASS \
  || fail "openssl could not create the key store."
[ -s "$p12" ] || { rm -f "$p12"; fail "The key store release.p12 was not written in $dir."; }

# The key store must open with the password, and hold the alias the release workflow signs with.
ossl pkcs12 -info -in "$(winpath "$p12")" -passin env:PASS -nokeys -nocerts >/dev/null 2>&1 \
  || { rm -f "$p12"; fail "The key store does not open with the password."; }
ossl pkcs12 -in "$(winpath "$p12")" -passin env:PASS -nokeys 2>/dev/null | grep -q "friendlyName: atlasos" \
  || { rm -f "$p12"; fail "The key store does not hold the 'atlasos' key."; }

b64="$(base64 -w0 "$p12")"
[ "${#b64}" -gt 1000 ] || { rm -f "$p12"; fail "The encoded key store is empty or too small."; }

if [ "$secrets" = 1 ]; then
  printf '%s' "$b64" | gh secret set ANDROID_KEYSTORE_BASE64 || fail "Could not set ANDROID_KEYSTORE_BASE64."
  printf '%s' "$PASS" | gh secret set ANDROID_KEYSTORE_PASSWORD || fail "Could not set ANDROID_KEYSTORE_PASSWORD."
  echo "Done. Key in $p12 (back it up with its password). GitHub secrets are set."
else
  echo "Done. Key in $p12 (back it up with its password). GitHub secrets were NOT touched."
fi
unset PASS PASS2
