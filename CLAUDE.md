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
- Screens that depend on data (home, 28 days, offline, notification, widgets) have their structure
  only, no invented data, until M3 (plan sync).

# Pip, the mascot

Pip is the **3D character of Atlas OS** (`src/design/mascot3d` in the PC app, procedural three.js,
no model files), **not** the 2D drawing in the design file. Screens use only
`<Mascot state size />` (`src/mascot/`). Four renders of it (idle, cheer = happy, nap = sleeping, icon = greeting; 512 px, transparent) are in
`assets/mascot/`, listed in `src/mascot/assets.ts`; the movement is added in `Mascot.tsx`. The
`icon` render is the fixed picture for widgets and the notification. Never substitute the 2D Pip.
To re-render: serve Atlas OS's `Pip3D` in a small Vite page and screenshot it with a transparent
background (expressions idle / happy / sleeping / greeting).

# Open decisions (Atlas OS side, not done)

- **Backup code (8 characters, 4–4).** Atlas OS pairs by QR code only. The phone checks the
  alphabet `23456789ABCDEFGHJKMNPQRSTUVWXYZ` (no 0, O, 1, I, L) but the manual screen cannot pair
  until the PC issues such a code (short, 5 minutes, single use). `pairFromCode` is a marked stub.
- **"Trop d'essais".** Atlas OS only rate-limits (120 requests per minute per IP, answer 429). The
  design's copy matches that. Brief: burn the code after 5 wrong tries, plus a one-minute pause per
  address; then change the copy to say the code is blocked.

# Before each commit

`npm run check` (typecheck + tests). Do not start a new step (M3 and after) without the owner's go-ahead.
