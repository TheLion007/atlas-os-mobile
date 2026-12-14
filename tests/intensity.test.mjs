import assert from "node:assert/strict";
import test from "node:test";
import { intensityWord, reason, resumeNote } from "../src/plan/format.ts";
import { isBundle } from "../src/protocol/bundle.ts";
import { widgetSnapshot } from "../src/widget/snapshot.ts";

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

test("a PC that describes its tasks names all three levels, in the app and in the widgets", () => {
  const b = block();
  const tasks = { t: { intensity: "medium", effort: 60, left: null, note: "", since: "2026-12-01", sessions: [] } };
  const plan = { ...bundle(b), tasks };
  assert.equal(isBundle(plan), true);
  assert.equal(intensityWord(b, "fr", plan), "moyen");
  assert.equal(widgetSnapshot(plan, 0, "ok", "en").days[0].blocks[0].intensity, "medium");
  assert.equal(widgetSnapshot(bundle(block({ intensity: "light" })), 0, "ok", "fr").days[0].blocks[0].intensity, "léger");
  assert.equal(isBundle({ ...plan, tasks: { t: { effort: "1" } } }), false);
});

