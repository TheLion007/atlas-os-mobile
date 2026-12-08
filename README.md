# Atlas OS — phone app

[Atlas OS](https://github.com/TheLion007/atlas-os) on your Android phone: your plan, copied from
your PC over your home Wi-Fi. **No account, no server, no cloud.** Pair once by scanning a QR code
in Atlas OS (Settings › Phone); the phone keeps the last copy, so your day is there even with the
PC off. Locked projects never leave the PC.

_Français : voir [README.fr.md](./README.fr.md)._

## Status

Early development, Android first.

| Step                                         | State   |
| -------------------------------------------- | ------- |
| M1 — App skeleton, APK built by CI           | ✅      |
| M2 — Pairing by QR code                      | planned |
| M3 — Sync over Wi-Fi                         | planned |
| M4 — Offline plan, "last sync X ago"         | planned |
| M5 — Morning reminder with the day's plan    | planned |
| M6 — Home-screen widgets                     | planned |

The plan and its reasons: Atlas OS's
[decision record 0003](https://github.com/TheLion007/atlas-os/blob/feat/phone-server/docs/decisions/0003-phone-sync-proposal.fr.md).

## Install

Download `atlas-os-vX.Y.Z.apk` from the [releases](../../releases) on your phone and open it
(Android asks once to allow installing apps from your browser). Updates install over the previous
version.

## Develop

Requirements: Node 22.13+. To build the APK yourself: JDK 17 and the Android SDK.

```
npm ci
npm run check        # typecheck + tests
npm run fake-pc      # a stand-in for Atlas OS on the PC (add -- --lan for a real phone on your Wi-Fi)
bash scripts/build-apk.sh
```

`tools/fake-pc.mjs` speaks Atlas OS's protocol (see [spec/](./spec/README.md)) and prints a pairing
QR code in the terminal, so the app can be developed without Atlas OS. Its tests check it against
the test vectors Atlas OS publishes.

## Releases (maintainer)

1. Once: `bash scripts/make-signing-key.sh` creates the release signing key outside the repository
   and stores it as GitHub secrets. **Back the key up**: every release must be signed with it.
2. Set `version` in `app.json`, commit, then publish a GitHub release tagged `vX.Y.Z`. The
   _Release APK_ workflow builds, signs and attaches the APK.

Every push also builds a test APK (debug-signed), downloadable from the CI run.

## License

MIT.
