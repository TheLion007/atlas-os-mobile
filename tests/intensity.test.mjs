import assert from "node:assert/strict";
import test from "node:test";
import { intensityWord, reason, resumeNote } from "../src/plan/format.ts";
import { isBundle } from "../src/protocol/bundle.ts";

const block = (extra = {}) => ({ taskId: "t", title: "Poncer", projectId: null, start: "09:00", minutes: 60, part: 1, due: null, reason: "priority", late: false, ...extra });
const bundle = (b) => ({
  format: "atlas-phone-bundle/1",
  generatedAt: "2026-12-14T08:00:00.000Z",
  today: "2026-12-14",
  from: "2026-12-14",
  to: "2026-12-14",
  settings: { dailyMinutes: 240, dayStart: "09:00", workDays: [0] },
  projects: [],
  items: [],
  days: [{ day: "2026-12-14", capacity: 240, minutes: 60, blocks: [b] }],
});

test("a plan with intensity and a note is accepted and shown", () => {
  const b = block({ intensity: "heavy", resume: true, note: "Deuxième couche" });
  assert.equal(isBundle(bundle(b)), true);
  assert.equal(intensityWord(b, "fr"), "lourd");
  assert.equal(resumeNote(b, "fr"), "Reprise : Deuxième couche");
  assert.equal(reason(b, "2026-12-14", "fr").text, "Reprise");
  assert.equal(reason({ ...b, reason: "overdue", due: "2026-12-01" }, "2026-12-14", "en").tone, "salmon");
});

test("a plan from an older PC shows nothing more", () => {
  assert.equal(isBundle(bundle(block())), true);
  assert.equal(intensityWord(block(), "fr"), "");
  assert.equal(resumeNote(block(), "fr"), "");
  assert.equal(reason(block(), "2026-12-14", "fr").text, "Priorité");
});
