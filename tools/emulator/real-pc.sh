#!/usr/bin/env bash
# The walk against Atlas OS's real phone server, run on the CI runner while the emulator is up.
# ATLAS_OS_DIR: a checkout of Atlas OS with its dependencies installed.
set -euo pipefail
here="$(pwd)"
(cd "$ATLAS_OS_DIR" && ATLAS_PHONE_LIVE=1 ATLAS_PHONE_CROWD="${ATLAS_PHONE_CROWD:-0}" npx vitest run tests/api/phone-live > "$here/live-server.log" 2>&1) &
server=$!
for _ in $(seq 1 90); do
  curl -sf http://127.0.0.1:47614/state > /dev/null && break
  sleep 2
done
status=0
node tools/emulator/${WALK:-unfinished}.mjs old.apk new.apk out || status=$?
curl -s http://127.0.0.1:47614/stop || true
wait "$server" || true
cp live-server.log out/ 2>/dev/null || true
exit "$status"
