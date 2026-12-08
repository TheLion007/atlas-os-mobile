@AGENTS.md

# What this app is

**A separate companion app to Atlas OS, not a port of it.** It shows the plan that Atlas OS on the
PC sends it (pairing by QR code, sync over the home Wi-Fi, no account) and keeps the last copy so
it works offline. It never edits projects or tasks, and it holds no data of its own beyond that
copy. Atlas OS's features (graph, map, finance, documents, the assistant…) are not to be brought
here.

# Absolute visual rule

**The Claude Design artifact for the mobile app is the absolute visual reference.** The owner will
send it; it has **not been received yet** (2026-12-08).

- **Until it is received, do not touch the interface.** The current screens (`src/app/`) are
  provisional: logic, data and tests may change, layout and style may not.
- Once received, follow it exactly. In a conflict between the current screens and the artifact,
  the artifact wins. Do not add an element, button, panel or style that the artifact does not
  contain, on your own initiative.
- Record here where the artifact lives as soon as it is received.

# Before each commit

`npm run check` (typecheck + tests). Do not start a new step (M3 and after) without the owner's go-ahead.
