# Protocol

This app speaks the protocol defined by Atlas OS. The specifications live in the Atlas OS
repository; this folder only keeps what the tests here need.

- **Pairing, phone server, signed requests:**
  [docs/PHONE-PAIRING.md](https://github.com/TheLion007/atlas-os/blob/feat/phone-server/docs/PHONE-PAIRING.md)
- **Bundle and envelope (`atlas-phone-bundle/1`, `atlas-phone-envelope/1`):**
  [docs/PHONE-BUNDLE.md](https://github.com/TheLion007/atlas-os/blob/feat/phone-server/docs/PHONE-BUNDLE.md)
- **`vectors-v1.json`:** a copy of Atlas OS's `docs/phone-bundle/vectors-v1.json` (Atlas OS commit
  `707a424`). Both repositories check these bytes in their tests: if one side changes the format,
  the other side's tests fail. Never edit this file by hand; copy it again from Atlas OS.

- **`pairing-links-v1.json`:** a copy of Atlas OS's `docs/phone-bundle/pairing-links-v1.json`:
  pairing links exactly as Atlas OS writes them (and as its QR image decodes), with the offer the
  app must read from each, and links it must refuse. `tests/pairing-links.test.mjs` checks them.

(The links point at the branch where the protocol is being reviewed; they move to `main` once it
is merged.)
