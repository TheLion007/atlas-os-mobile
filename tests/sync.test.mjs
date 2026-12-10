import assert from "node:assert/strict";
import crypto from "node:crypto";
import fs from "node:fs";
import test from "node:test";
import { ago, dayHeader, dayKey, dueCount, isStale, load, dayOfPlan, duration, reason, summary, timeline } from "../src/plan/format.ts";
import { isBundle } from "../src/protocol/bundle.ts";
import { reminders, stepTime } from "../src/reminder/plan.ts";
import { findUpdate, isNewer, pickUpdate, RELEASES_URL, REPO } from "../src/update/core.ts";
import { openEnvelope, revisionOf } from "../src/protocol/envelope.ts";
import { pairWithPc, parsePairingLink } from "../src/protocol/pairing.ts";
import { syncOnce } from "../src/sync/core.ts";
import { createFakePc, sampleBundle } from "../tools/fake-pc.mjs";

const vector = JSON.parse(fs.readFileSync(new URL("../spec/vectors-v1.json", import.meta.url), "utf8"));
const phone = { device: vector.device, key: vector.key };

test("opens Atlas OS's published vector to exactly its bundle, with its revision", () => {
  const opened = openEnvelope(vector.envelope, phone);
  assert.deepEqual(opened?.bundle, vector.bundle);
  assert.equal(opened.rev, vector.envelope.rev);
  assert.equal(revisionOf(vector.key, vector.bundle), vector.envelope.rev);
  assert.equal(revisionOf(vector.key, { ...vector.bundle, generatedAt: "2031-01-01T00:00:00Z" }), vector.envelope.rev);
});

test("refuses anything altered, someone else's, or another version", () => {
  const e = vector.envelope;
  const flipped = (e.ciphertext[0] === "A" ? "B" : "A") + e.ciphertext.slice(1);
  for (const [env, who] of [
    [{ ...e, ciphertext: flipped }, phone],
    [{ ...e, rev: e.nonce }, phone],
    [{ ...e, format: "atlas-phone-envelope/2" }, phone],
    [e, { ...phone, device: "another-phone-0001" }],
    [e, { ...phone, key: Buffer.alloc(32, 1).toString("base64url") }],
    [null, phone],
  ])
    assert.equal(openEnvelope(env, who), null);
});

/** A paired phone against the fake PC over real HTTP, with its storage in memory. */
async function paired(t, bundle) {
  const pc = createFakePc({ bundle: () => bundle.current });
  const port = await pc.listen(0);
  t.after(() => pc.close());
  const parsed = parsePairingLink(pc.offer());
  const r = await pairWithPc(parsed.offer, {
    name: "Pixel",
    nonce: crypto.randomBytes(16).toString("base64url"),
    now: Date.now,
    fetch,
  });
  assert.ok(r.ok, JSON.stringify(r));
  const mem = { copy: null, pairing: r.pairing, writes: 0 };
  const requests = [];
  const deps = (extra = {}) => ({
    pairing: mem.pairing,
    network: async () => ({ local: true, ip: null }),
    fetch: (url, init) => {
      requests.push(url);
      return fetch(url, init);
    },
    now: Date.now,
    randomBytes: (n) => new Uint8Array(crypto.randomBytes(n)),
    readCopy: async () => mem.copy,
    writeCopy: async (c) => {
      mem.copy = c;
      mem.writes++;
    },
    savePairing: async (p) => void (mem.pairing = p),
    stillPaired: () => true,
    timeoutMs: 1000,
    scanTimeoutMs: 200,
    ...extra,
  });
  return { pc, port, mem, deps, requests };
}

test("syncs, then 304 keeps the copy fresh, then a change replaces it", async (t) => {
  const bundle = { current: sampleBundle() };
  const { mem, deps } = await paired(t, bundle);
  assert.equal(await syncOnce(deps()), "ok");
  const first = mem.copy;
  assert.deepEqual(first.bundle, JSON.parse(JSON.stringify(bundle.current)));
  assert.equal(await syncOnce(deps({ now: () => Date.now() + 5000 })), "ok");
  assert.equal(mem.copy.rev, first.rev);
  assert.ok(mem.copy.syncedAt > first.syncedAt);
  bundle.current = { ...bundle.current, projects: [...bundle.current.projects].reverse(), items: [] };
  assert.equal(await syncOnce(deps()), "ok");
  assert.notEqual(mem.copy.rev, first.rev);
  assert.equal(mem.copy.bundle.items.length, 0);
});

test("nothing is asked without Wi-Fi", async (t) => {
  const { deps, requests } = await paired(t, { current: sampleBundle() });
  assert.equal(await syncOnce(deps({ network: async () => ({ local: false, ip: "10.0.0.2" }) })), "no_wifi");
  assert.equal(requests.length, 0);
});

test("a skewed clock is named; a removed phone is told so and gets nothing", async (t) => {
  const { pc, mem, deps } = await paired(t, { current: sampleBundle() });
  assert.equal(await syncOnce(deps({ now: () => Date.now() - 3_600_000 })), "clock");
  pc.phones.clear();
  assert.equal(await syncOnce(deps()), "not_recognised");
  assert.equal(mem.copy, null);
});

test("unpaired while waiting: the answer is thrown away", async (t) => {
  const { mem, deps } = await paired(t, { current: sampleBundle() });
  await syncOnce(deps({ stillPaired: () => false }));
  assert.equal(mem.writes, 0);
});

test("a 304 or an envelope from something else is not believed", async (t) => {
  const { mem, deps } = await paired(t, { current: sampleBundle() });
  await syncOnce(deps());
  const before = mem.copy.syncedAt;
  const impostor = (status) => async () => ({ status, headers: { get: () => null }, json: async () => vector.envelope });
  for (const status of [304, 200])
    assert.equal(await syncOnce(deps({ fetch: impostor(status), now: () => before + 9000 })), "failed");
  assert.equal(mem.copy.syncedAt, before);
});

test("finds the PC again on the Wi-Fi when its address changed, and remembers it", async (t) => {
  const { port, mem, deps } = await paired(t, { current: sampleBundle() });
  mem.pairing = { ...mem.pairing, hosts: ["192.168.7.10"] };
  const moved = (url, init) => {
    const u = new URL(url);
    if (u.hostname !== "192.168.7.42") return Promise.reject(new Error("nobody"));
    return fetch(`http://127.0.0.1:${port}${u.pathname}`, init);
  };
  const net = { network: async () => ({ local: true, ip: "192.168.7.5" }), fetch: moved };
  assert.equal(await syncOnce(deps(net)), "ok");
  assert.deepEqual(mem.pairing.hosts, ["192.168.7.42", "192.168.7.10"]);
  assert.ok(mem.copy);
});

test("no PC anywhere: unreachable, the old copy stays", async (t) => {
  const { mem, deps } = await paired(t, { current: sampleBundle() });
  await syncOnce(deps());
  const kept = mem.copy;
  const dead = async () => Promise.reject(new Error("down"));
  const net = async () => ({ local: true, ip: "192.168.7.5" });
  assert.equal(await syncOnce(deps({ fetch: dead, network: net })), "unreachable");
  assert.equal(mem.copy, kept);
});

test("the words of the plan", () => {
  const b = (start, minutes, extra = {}) => ({
    taskId: start, title: "x", projectId: null, start, minutes, part: 1, due: null, reason: "priority", late: false, ...extra,
  });
  assert.equal(duration(30), "30 min");
  assert.equal(duration(90), "1 h 30");
  assert.equal(duration(240), "4 h");
  assert.equal(ago(12 * 60_000, "fr"), "il y a 12 min");
  assert.equal(ago(26 * 3_600_000, "en"), "1 d ago");
  const late = b("09:00", 90, { reason: "overdue", due: "2026-12-05" });
  assert.equal(summary([late, b("11:00", 165)], "fr"), "2 blocs, 4 h 15 de travail. Un retard à rattraper en premier.");
  assert.equal(reason(late, "2026-12-09", "fr").text, "En retard depuis le 5 déc.");
  assert.equal(reason(b("09:00", 30, { reason: "due", due: "2026-12-09" }), "2026-12-09", "fr").text, "À rendre ce jour");
  assert.deepEqual(timeline([b("11:00", 30), late]).map((r) => r.kind), ["block", "gap", "block"]);
  const today = new Date(2026, 11, 9);
  assert.equal(dayOfPlan(sampleBundle(today), dayKey(today)).day, "2026-12-09");
});

test("a copy older than a day is stale", () => {
  assert.equal(isStale(0, 24 * 3_600_000), false);
  assert.equal(isStale(0, 24 * 3_600_000 + 60_000), true);
});

test("the days ahead: headers, load, deadlines", () => {
  assert.equal(dayHeader("2026-12-10", "fr"), "Jeudi 10 déc.");
  assert.equal(load({ day: "2026-12-10", capacity: 240, minutes: 180, blocks: [] }), 0.75);
  assert.equal(load({ day: "2026-12-12", capacity: 0, minutes: 0, blocks: [] }), 0);
  const bundle = sampleBundle(new Date(2026, 11, 9));
  assert.equal(dueCount(bundle, bundle.items[0].day), 1);
});

test("the list of what does not fit is optional, and checked when there", () => {
  const bundle = sampleBundle();
  const task = { taskId: "t", title: "Grande tâche", projectId: null, minutesLeft: 480 };
  assert.ok(isBundle(bundle));
  assert.ok(isBundle({ ...bundle, unscheduled: [task] }));
  assert.ok(!isBundle({ ...bundle, unscheduled: [{ title: "x" }] }));
});

test("the morning reminder: one per coming day with work, at the chosen hour", () => {
  const start = new Date(2026, 11, 9, 6, 0);
  const bundle = sampleBundle(start);
  const [first] = bundle.days;
  const all = reminders(bundle, start.getTime(), 7 * 60 + 30, "fr");
  assert.ok(all.length >= 1 && all.length <= 7);
  assert.equal(all[0].id, `plan-${first.day}`);
  assert.deepEqual([all[0].at.getHours(), all[0].at.getMinutes()], [7, 30]);
  assert.match(all[0].title, /^Ton plan du jour · /);
  assert.equal(all[0].body.split("\n").length, first.blocks.length);
  assert.ok(all.every((r) => bundle.days.find((d) => `plan-${d.day}` === r.id).blocks.length > 0));
});

test("an hour already past is not scheduled, and nothing beyond the copy", () => {
  const start = new Date(2026, 11, 9, 8, 0);
  const bundle = sampleBundle(start);
  const all = reminders(bundle, start.getTime(), 7 * 60 + 30, "en");
  assert.ok(all.every((r) => r.at.getTime() > start.getTime()));
  assert.ok(!all.some((r) => r.id === `plan-${bundle.days[0].day}`));
  assert.deepEqual(reminders(bundle, new Date(2027, 5, 1).getTime(), 450, "en"), []);
});

test("the hour moves by 5 minutes and wraps around midnight", () => {
  assert.equal(stepTime(450, 1), 455);
  assert.equal(stepTime(0, -1), 1435);
  assert.equal(stepTime(1435, 1), 0);
});

// A made-up releases list, shaped like GitHub's answer.
const release = (version, extra = {}) => ({
  tag_name: `v${version}`,
  draft: false,
  prerelease: false,
  assets: [{ browser_download_url: `https://github.com/${REPO}/releases/download/v${version}/atlas-os-v${version}.apk` }],
  ...extra,
});

test("updates: only a newer, published release with its own APK", () => {
  assert.ok(isNewer("0.10.0", "0.9.9"));
  assert.ok(!isNewer("0.7.0", "0.7.0"));
  assert.equal(pickUpdate([release("0.8.0"), release("0.9.0")], "0.7.0").version, "0.9.0");
  assert.equal(pickUpdate([release("0.7.0"), release("0.6.0")], "0.7.0"), null);
  assert.equal(pickUpdate([release("0.8.0", { draft: true }), release("0.9.0", { prerelease: true })], "0.7.0"), null);
  assert.equal(pickUpdate([release("0.8.0", { assets: [] })], "0.7.0"), null);
  assert.equal(pickUpdate([release("0.8.0", { assets: [{ browser_download_url: "https://example.com/atlas-os-v0.8.0.apk" }] })], "0.7.0"), null);
  assert.equal(pickUpdate({ message: "rate limited" }, "0.7.0"), null);
});

test("updates: asks only the releases list of this repository, and says when it cannot", async () => {
  const asked = [];
  const found = await findUpdate(async (url) => (asked.push(url), { ok: true, json: async () => [release("1.0.0")] }), "0.7.0");
  assert.equal(found.version, "1.0.0");
  assert.deepEqual(asked, [RELEASES_URL]);
  await assert.rejects(findUpdate(async () => ({ ok: false, json: async () => ({}) }), "0.7.0"));
});
