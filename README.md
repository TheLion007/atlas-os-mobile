# Atlas OS — phone app

[Atlas OS](https://github.com/TheLion007/atlas-os) on your Android phone: your plan, copied from
your PC over your home Wi-Fi. **No account, no server, no cloud.** Pair once by scanning a QR code
in Atlas OS (Settings › Phone); the phone keeps the last copy, so your day is there even with the
PC off. Locked projects never leave the PC.

_Français : voir [README.fr.md](./README.fr.md)._ User guide: [docs/GUIDE.md](./docs/GUIDE.md) · [docs/GUIDE.fr.md](./docs/GUIDE.fr.md).

## Status

Early development, Android first. **Today the app pairs with Atlas OS, copies your plan over Wi-Fi,
shows today and the next 28 days even with the PC off, and reminds you in the morning.** Widgets are
still to come.

| Step                                         | State   |
| -------------------------------------------- | ------- |
| M1 — App skeleton, APK built by CI           | ✅      |
| M2 — Pairing by QR code and by backup code   | ✅      |
| M3 — Sync over Wi-Fi                         | ✅      |
| M4 — Offline plan, "last sync X ago"         | ✅      |
| M5 — Morning reminder with the day's plan    | ✅      |
| M6 — Home-screen widgets                     | planned |

The plan and its reasons: Atlas OS's
[decision record 0003](https://github.com/TheLion007/atlas-os/blob/main/docs/decisions/0003-phone-sync-proposal.fr.md).

## Install

Download `atlas-os-vX.Y.Z.apk` from the [releases](../../releases) on your phone and open it
(Android asks once to allow installing apps from your browser). Updates install over the previous
version.

A signed APK of `main`, without releasing anything: run the **Signed preview APK** workflow (Actions
tab) and download the file from the run.

## Develop

Requirements: Node 24 (the tests run the TypeScript in `src/protocol` directly). To build the APK yourself: JDK 17 and the Android SDK.

```
npm ci
npm run check        # typecheck + tests
npm run fake-pc      # a stand-in for Atlas OS on the PC (add -- --lan for a real phone on your Wi-Fi)
bash scripts/build-apk.sh
```

`tools/fake-pc.mjs` speaks Atlas OS's protocol (see [spec/](./spec/README.md)) and prints a pairing
QR code in the terminal, so the app can be developed without Atlas OS. Its tests check it against
the test vectors Atlas OS publishes.

## Trying pairing on a real phone

Install the test APK from the CI run, then either:

- **Without Atlas OS:** `npm run fake-pc -- --lan` on a computer on the same Wi-Fi, and scan the
  QR code printed in the terminal (Windows asks once to allow Node on private networks).
- **With Atlas OS 1.4.2+:** open Settings › Phone › Pair a phone, then scan the QR code or enter the
  backup code and the PC's address. `npm run e2e:atlas` runs the app's pairing and sync code against Atlas OS's
  real phone server (needs an Atlas OS checkout).

The pairing (including the phone's key)
is kept in `expo-secure-store`, encrypted with an Android Keystore key.

## Releases (maintainer)

1. Once: `bash scripts/make-signing-key.sh` creates the release signing key outside the repository
   and stores it as GitHub secrets. **Back the key up**: every release must be signed with it.
2. Set `version` and `android.versionCode` in `app.json`, commit, then publish a GitHub release
   tagged `vX.Y.Z`, **not** marked as a pre-release (phones ignore pre-releases). The
   _Release APK_ workflow builds, signs and attaches the APK.

Every push also builds a test APK (debug-signed), downloadable from the CI run.

## License

MIT.
