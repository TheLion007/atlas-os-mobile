import assert from "node:assert/strict";
import fs from "node:fs";
import test from "node:test";
import { widgetSnapshot } from "../src/widget/snapshot.ts";
import { sampleBundle } from "../tools/fake-pc.mjs";

test("the widget snapshot words the plan and keeps blocks in order", () => {
  const bundle = sampleBundle(new Date(2026, 11, 14));
  bundle.days[0].blocks.reverse();
  const s = widgetSnapshot(bundle, 1000, "unreachable", "fr");
  assert.equal(s.offline, "PC introuvable");
  assert.deepEqual(s.days[0].blocks.map((b) => [b.start, b.to, b.duration, b.project, b.tone]), [
    ["09:00", 630, "1 h 30", "Lancement boutique", "steel"],
    ["10:30", 660, "30 min", "Rénovation maison", "steel"],
  ]);
  assert.equal(s.days[0].total, "2 h");
  assert.equal(s.days[0].next, "Rien de prévu jusqu’à mardi");
  assert.equal(s.days[4].next, "");
  assert.equal(widgetSnapshot(bundle, 1000, "ok", "en").offline, "");
});

test("the widgets use the colours of the theme", () => {
  const theme = fs.readFileSync(new URL("../src/theme.ts", import.meta.url), "utf8");
  const xml = fs.readFileSync(new URL("../modules/atlas-widgets/android/src/main/res/values-night/atlas_widget_colors.xml", import.meta.url), "utf8");
  const found = [...xml.matchAll(/name="atlas_(?:bg_)?(\w+)">(#\w+)</g)];
  assert.equal(found.length, 8);
  for (const [, name, value] of found) assert.match(theme, new RegExp(`\\b${name}: "${value}"`), name);
});

// ----- 1.1.0: what the widgets show of the day

const NOW = new Date(2026, 11, 15, 10, 0).getTime();
const TODAY = "2026-12-15";
const blk = (id, start, more = {}) => ({ taskId: id, title: `Tâche ${id}`, projectId: "p1", start, minutes: 60, part: 1, due: null, reason: "priority", late: false, ...more });
const dayBundle = (blocks, done = [], projects = [{ id: "p1", title: "Projet", color: "#5B6CF0" }]) => ({
  format: "atlas-phone-bundle/1",
  generatedAt: "2026-12-15T08:00:00.000Z",
  today: TODAY,
  from: TODAY,
  to: TODAY,
  settings: { dailyMinutes: 240, dayStart: "09:00", workDays: [0, 1, 2, 3, 4] },
  projects,
  days: [{ day: TODAY, capacity: 240, minutes: 0, blocks }],
  done,
  items: [],
});

test("the snapshot keeps a finished task in the list, ticked, with its time and its intensity", () => {
  const after = dayBundle([blk("b", "10:00"), blk("c", "11:00"), blk("d", "12:00"), blk("e", "13:00")], [
    { taskId: "a", title: "Tâche a", projectId: "p1", intensity: "heavy", minutes: 60, worked: 55, at: "2026-12-15T09:50:00.000Z" },
  ]);
  const s = widgetSnapshot(after, NOW, "ok", "fr", { now: NOW });
  assert.deepEqual([s.today.done, s.today.total, s.today.percent, s.today.count], [1, 4, 25, "1/4 faites"]);
  const a = s.today.rows.find((r) => r.id === "a");
  assert.deepEqual([a.done, a.workedMinutes, a.workedText, a.intensity, a.intensityLevel], [true, 55, "55 min travaillées", "lourd", 3]);
  assert.equal(s.today.workedMinutes, 55);
  assert.equal(s.today.rows.length, 4);
});

test("a task left unfinished keeps its note and what is left, and is not counted as done", () => {
  const entries = [{ id: "1", pcId: "pc", day: TODAY, kind: "resume", taskId: "a", title: "Tâche a", projectId: "p1", start: "09:00", minutes: 60, worked: 20, intensity: "light", note: "reprendre au chapitre 3", left: 40, madeAt: 1, sent: true }];
  const s = widgetSnapshot(dayBundle([blk("b", "10:00")]), NOW, "ok", "fr", { now: NOW, entries });
  const a = s.today.rows.find((r) => r.id === "a");
  assert.deepEqual([a.state, a.done, a.partialNote, a.remainingMinutes, a.remainingText], ["resume", false, "reprendre au chapitre 3", 40, "Il reste 40 min"]);
  assert.equal(s.today.done, 0);
  assert.equal(s.today.total, 2);
});

test("a locked project never appears in a widget, nor in its counter or times", () => {
  const b = dayBundle(
    [blk("b", "10:00"), blk("secret", "11:00", { projectId: "locked" })],
    [{ taskId: "x", title: "Caché", projectId: "locked", intensity: "medium", minutes: 60, worked: 50, at: "2026-12-15T09:00:00.000Z" }],
  );
  const s = widgetSnapshot(b, NOW, "ok", "fr", { now: NOW, locked: ["locked"] });
  assert.deepEqual(s.today.rows.map((r) => r.id), ["b"]);
  assert.deepEqual([s.today.done, s.today.total, s.today.workedMinutes], [0, 1, 0]);
  assert.ok(!JSON.stringify(s).includes("Caché"));
  assert.ok(!JSON.stringify(s).includes("secret"));
});

test("the end of the day is told to the widgets", () => {
  const all = dayBundle([], [
    { taskId: "a", title: "A", projectId: "p1", intensity: "medium", minutes: 60, worked: 60, at: "2026-12-15T09:00:00.000Z" },
    { taskId: "b", title: "B", projectId: "p1", intensity: "medium", minutes: 60, worked: 60, at: "2026-12-15T10:00:00.000Z" },
  ]);
  assert.equal(widgetSnapshot(all, NOW, "ok", "en", { now: NOW }).today.end, "finished");
  assert.equal(widgetSnapshot(dayBundle([blk("b", "10:00")]), NOW, "ok", "en", { now: NOW }).today.end, "");
});

test("the dark and light colours have the same names", () => {
  const dir = new URL("../modules/atlas-widgets/android/src/main/res/", import.meta.url);
  const names = (f) => [...fs.readFileSync(new URL(f, dir), "utf8").matchAll(/color name="(\w+)"/g)].map((m) => m[1]).sort();
  assert.deepEqual(names("values/atlas_widget_colors.xml"), names("values-night/atlas_widget_colors.xml"));
  assert.deepEqual(names("values/atlas_widget_extra.xml"), names("values-night/atlas_widget_extra.xml"));
});

test("the native side only uses ids, layouts and drawables that exist", () => {
  const root = new URL("../modules/atlas-widgets/android/src/main/", import.meta.url);
  const kt = fs.readFileSync(new URL("java/expo/modules/atlaswidgets/Widgets.kt", root), "utf8");
  const res = (d) => fs.readdirSync(new URL(`res/${d}/`, root)).map((f) => f.replace(/\.\w+$/, ""));
  const layouts = fs.readdirSync(new URL("res/layout/", root)).map((f) => fs.readFileSync(new URL(`res/layout/${f}`, root), "utf8")).join("\n");
  const ids = new Set([...layouts.matchAll(/@\+id\/(\w+)/g)].map((m) => m[1]));
  for (const [, id] of kt.matchAll(/R\.id\.(\w+)/g)) assert.ok(ids.has(id), `R.id.${id}`);
  const files = { layout: res("layout"), drawable: [...res("drawable"), ...res("drawable-nodpi")], color: [] };
  for (const [, name] of kt.matchAll(/R\.layout\.(\w+)/g)) assert.ok(files.layout.includes(name), `R.layout.${name}`);
  for (const [, name] of kt.matchAll(/R\.drawable\.(\w+)/g)) assert.ok(files.drawable.includes(name), `R.drawable.${name}`);
  const colors = fs.readdirSync(new URL("res/values/", root)).map((f) => fs.readFileSync(new URL(`res/values/${f}`, root), "utf8")).join("\n");
  for (const [, name] of kt.matchAll(/R\.color\.(\w+)/g)) assert.match(colors, new RegExp(`color name="${name}"`), `R.color.${name}`);
});

test("every widget is declared, with its provider file and its strings", () => {
  const root = new URL("../modules/atlas-widgets/android/src/main/", import.meta.url);
  const manifest = fs.readFileSync(new URL("AndroidManifest.xml", root), "utf8");
  const strings = ["values", "values-fr"].map((d) => fs.readFileSync(new URL(`res/${d}/atlas_widget_strings.xml`, root), "utf8"));
  for (const name of ["next", "today", "done", "chrono", "progress", "assistant", "resume", "week", "worked", "sync", "due", "streak", "month", "shortcuts"]) {
    assert.ok(fs.existsSync(new URL(`res/xml/atlas_widget_${name}.xml`, root)), name);
    assert.match(manifest, new RegExp(`@xml/atlas_widget_${name}"`));
    for (const s of strings) assert.match(s, new RegExp(`name="atlas_widget_${name}_description"`));
  }
  assert.match(manifest, /ChronoReceiver/);
});

test("the week, the time worked, the next deadline and Pip's line", () => {
  const b = dayBundle([blk("b", "10:00"), blk("c", "11:00")], [{ taskId: "a", title: "A", projectId: "p1", intensity: "medium", minutes: 60, worked: 50, at: "2026-12-15T09:00:00.000Z" }]);
  b.items = [
    { id: "r", kind: "reminder", title: "Rappel", day: "2026-12-15", time: null, projectId: null },
    { id: "d", kind: "due", title: "Mise en ligne", day: "2026-12-18", time: null, projectId: "p1" },
    { id: "h", kind: "due", title: "Secret", day: "2026-12-16", time: null, projectId: "locked" },
  ];
  const sessions = [{ day: "2026-12-14", minutes: 90 }, { day: "2026-12-15", minutes: 40 }, { day: "2026-12-07", minutes: 500 }];
  const s = widgetSnapshot(b, NOW, "ok", "fr", { now: NOW, sessions, locked: ["locked"] });
  assert.equal(s.week.days.length, 7);
  assert.equal(s.week.days[0].day, "2026-12-14");
  assert.deepEqual(s.week.days.map((d) => d.label).join(""), "LMMJVSD");
  assert.ok(s.week.days[1].today);
  // Monday's 90 min and Tuesday's 50 worked on the tasks (more than the 40 timed here).
  assert.equal(s.week.workedMinutes, 140);
  assert.equal(s.week.workedToday, "50 min");
  assert.deepEqual([s.nextDue.title, s.nextDue.when, s.nextDue.project], ["Mise en ligne", "dans 3 j", "Projet"]);
  assert.equal(s.pipLine, "Ça avance.");
  assert.ok(!JSON.stringify(s).includes("Secret"));
});
