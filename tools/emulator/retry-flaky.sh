#!/usr/bin/env bash
# Runs a walk. If it fails AND its own output shows the emulator was at fault (Pixel Launcher frozen,
# no network on the emulator, a cut download, the emulator not reachable), runs it once more from a clean
# phone. Any other failure stays red at once, and a second failure stays red: nothing is relaxed.
log="$(mktemp)"
set +e
"$@" 2>&1 | tee "$log"
code=${PIPESTATUS[0]}
if [ "$code" -ne 0 ] && grep -qE "Pixel Launcher isn't responding|System UI isn't responding|Seen: No Wi-Fi|Premature EOF|could not connect to TCP port|Application does not have a focused window" "$log"; then
  echo "::warning::The emulator misbehaved (see the log above). Running the walk once more from a clean phone."
  adb uninstall io.github.thelion007.atlasos > /dev/null 2>&1
  "$@"
  code=$?
fi
exit "$code"
