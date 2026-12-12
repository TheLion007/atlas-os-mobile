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
  const xml = fs.readFileSync(new URL("../modules/atlas-widgets/android/src/main/res/values/atlas_widget_colors.xml", import.meta.url), "utf8");
  const found = [...xml.matchAll(/name="atlas_(?:bg_)?(\w+)">(#\w+)</g)];
  assert.equal(found.length, 8);
  for (const [, name, value] of found) assert.match(theme, new RegExp(`\\b${name}: "${value}"`), name);
});
