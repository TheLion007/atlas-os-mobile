@AGENTS.md

# What this app is

**A separate companion app to Atlas OS, not a port of it.** It shows the plan that Atlas OS on the
PC sends it (pairing by QR code, sync over the home Wi-Fi, no account) and keeps the last copy so
it works offline. It never edits projects or tasks, and it holds no data of its own beyond that
copy. Atlas OS's features (graph, map, finance, documents, the assistant…) are not to be brought
here.

# Absolute visual rule

**The Claude Design artifact for the mobile app is the absolute visual reference:**
https://claude.ai/artifact/TSjRW2TShNrfQ33kC7xFiC (received 2026-12-09).

- Follow it exactly. In a conflict between the current screens and the artifact, the artifact wins.
  Do not add an element, button, panel or style that the artifact does not contain, on your own
  initiative.
- Its tokens (colours, fonts Instrument Sans / Bricolage Grotesque / JetBrains Mono, radii 12 for
  controls and 20 for cards) live in one place: `src/theme.ts`. Screens never write a hex value.
- Screens show only what the PC sent (since M3). Parts not built yet (28 days, notification,
  widgets) have their structure only, no invented data.

# Pip, the mascot

Pip is the **3D character of Atlas OS** (`src/design/mascot3d` in the PC app, procedural three.js,
no model files), **not** the 2D drawing in the design file. Screens use only
`<Mascot state size />` (`src/mascot/`). Four renders of it (idle, cheer = happy, nap = sleeping, icon = greeting; 512 px, transparent) are in
`assets/mascot/`, listed in `src/mascot/assets.ts`; the movement is added in `Mascot.tsx`. The
`icon` render is the fixed picture for widgets and the notification. Never substitute the 2D Pip.
To re-render: serve Atlas OS's `Pip3D` in a small Vite page and screenshot it with a transparent
background (expressions idle / happy / sleeping / greeting).

# Pairing by hand (backup code)

Done on both sides (Atlas OS 1.4.0, docs/PHONE-PAIRING.md "Backup code"). The 8-character code
(alphabet `23456789ABCDEFGHJKMNPQRSTUVWXYZ`, shown 4–4) is the password of a **CPace** key
exchange (`src/protocol/cpace.ts`, identical to Atlas OS's `src/server/phone/cpace.ts`, checked
against the IETF draft's test vectors): neither the code nor the phone's key crosses the network.
5 wrong tries burn the code on the PC, and an address is paused for a minute; the phone then shows
"Trop d'essais. Ce code est bloqué, affiche un nouveau code sur le PC."
`npm run e2e:atlas` runs the phone's pairing code against Atlas OS's real phone server.

# Before each commit

`npm run check` (typecheck + tests). Do not start a new step (M3 and after) without the owner's go-ahead.
