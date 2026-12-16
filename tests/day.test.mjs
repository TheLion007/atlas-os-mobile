import assert from "node:assert/strict";
import test from "node:test";
import { composeDay } from "../src/day/core.ts";

const TODAY = "2026-12-15";
const block = (id, start, more = {}) => ({ taskId: id, title: `Tâche ${id}`, projectId: null, start, minutes: 60, part: 1, due: null, reason: "priority", late: false, ...more });
const bundle = (blocks, done = []) => ({
  format: "atlas-phone-bundle/1",
  generatedAt: "2026-12-15T08:00:00.000Z",
  today: TODAY,
  from: TODAY,
  to: TODAY,
  settings: { dailyMinutes: 240, dayStart: "09:00", workDays: [0, 1, 2, 3, 4] },
  projects: [],
  days: [{ day: TODAY, capacity: 240, minutes: blocks.reduce((n, b) => n + b.minutes, 0), blocks }],
  done,
  items: [],
});
const entry = (taskId, more = {}) => ({
  id: `1.${taskId}`, pcId: "pc", day: TODAY, kind: "done", taskId, title: `Tâche ${taskId}`, projectId: null, start: "09:00",
  minutes: 60, worked: 0, intensity: null, note: "", left: null, madeAt: 1, sent: false, ...more,
});

const morning = bundle([block("a", "09:00"), block("b", "10:00"), block("c", "11:00"), block("d", "12:00")]);

test("the morning plan has four tasks, none done", () => {
  const v = composeDay(morning, TODAY, []);
  assert.deepEqual([v.done, v.total, v.percent], [0, 4, 0]);
  assert.equal(v.end, null);
});

// The bug of 1.0.0: finish a task and the PC, planning again, puts a new one in its place.
test("a finished task stays in the day, ticked, and nothing replaces it", () => {
  // After the sync, the PC no longer plans "a" and has planned "e" to fill the hour.
  const after = bundle([block("b", "10:00"), block("c", "11:00"), block("d", "12:00"), block("e", "13:00")], [
    { taskId: "a", title: "Tâche a", projectId: null, intensity: "medium", minutes: 60, worked: 55, at: "2026-12-15T09:50:00.000Z" },
  ]);
  const v = composeDay(after, TODAY, []);
  assert.equal(v.rows.length, 4);
  assert.deepEqual(v.rows.map((r) => [r.taskId, r.state]), [["a", "done"], ["b", "todo"], ["c", "todo"], ["d", "todo"]]);
  assert.deepEqual([v.done, v.total, v.percent], [1, 4, 25]);
  assert.equal(v.rows[0].worked, 55);
});

test("the same holds the moment it is ticked on the phone, before any sync", () => {
  const v = composeDay(morning, TODAY, [entry("a", { worked: 40 })]);
  assert.deepEqual(v.rows.map((r) => [r.taskId, r.state]), [["a", "done"], ["b", "todo"], ["c", "todo"], ["d", "todo"]]);
  assert.deepEqual([v.done, v.total], [1, 4]);
});

test("what the phone and the PC both know of a done task is counted once", () => {
  const pc = bundle([block("b", "10:00"), block("c", "11:00"), block("d", "12:00")], [
    { taskId: "a", title: "Tâche a", projectId: null, intensity: "medium", minutes: 60, worked: 30, at: "2026-12-15T09:50:00.000Z" },
  ]);
  const v = composeDay(pc, TODAY, [entry("a", { worked: 45, sent: true })]);
  assert.equal(v.rows.filter((r) => r.taskId === "a").length, 1);
  assert.equal(v.rows[0].worked, 45);
  assert.equal(v.total, 4);
});

import crypto from "node:crypto";
import { doneSupported, entryFor, nextTask, prune, record, sendDone, workedToday } from "../src/day/core.ts";
import { upKey } from "../src/protocol/sessions.ts";

const allDone = ["a", "b", "c", "d"].map((id) => entry(id, { start: `${9 + "abcd".indexOf(id)}:00`.padStart(5, "0") }));

test("four of four: the day is finished and the ring is full", () => {
  const v = composeDay(bundle([]), TODAY, allDone);
  assert.deepEqual([v.done, v.total, v.percent, v.end], [4, 4, 100, "finished"]);
});

test("a task to pick up again is in the total, never counted as done, and closes the day without finishing it", () => {
  const log = [entry("a"), entry("b"), entry("c"), entry("d", { kind: "resume", note: "finir le plafond", left: 45 })];
  const v = composeDay(bundle([]), TODAY, log);
  assert.deepEqual([v.done, v.total, v.percent, v.end], [3, 4, 75, "closed"]);
  const r = v.rows.find((x) => x.state === "resume");
  assert.deepEqual([r.taskId, r.note, r.left], ["d", "finir le plafond", 45]);
  // Two done, one to pick up again, one left to do: still a day in progress.
  const mid = composeDay(bundle([block("x", "12:00")]), TODAY, [entry("a"), entry("b"), entry("d", { kind: "resume" })]);
  assert.deepEqual([mid.done, mid.total, mid.end], [2, 4, null]);
});

test("the ring counts planned minutes of done tasks over the planned minutes of the day", () => {
  const v = composeDay(bundle([block("b", "10:00", { minutes: 30 }), block("c", "11:00", { minutes: 90 })]), TODAY, [entry("a", { minutes: 60 })]);
  assert.deepEqual([v.done, v.total, v.percent], [1, 3, 33]);
});

test("a task whose date put it in the day is never hidden, even over the day's capacity", () => {
  const full = bundle([block("b", "10:00", { minutes: 120 }), block("c", "12:00", { minutes: 120, reason: "overdue", late: true }), block("e", "14:00", { minutes: 60 })]);
  const v = composeDay(full, TODAY, [entry("a", { minutes: 60 })]);
  assert.deepEqual(v.rows.map((r) => r.taskId), ["a", "b", "c"]);
});

test("with nothing finished the PC's plan is the day, whatever it holds", () => {
  const over = bundle([block("a", "09:00", { minutes: 200 }), block("b", "12:30", { minutes: 120 })]);
  assert.equal(composeDay(over, TODAY, []).rows.length, 2);
});

test("an older PC, or a day without a bundle list, does not claim to receive Done", () => {
  assert.equal(doneSupported(bundle([])), true);
  assert.equal(doneSupported({}), false);
});

test("'J'en veux plus' takes the next task of the plan, never one already in the day", () => {
  const b = bundle([block("a", "09:00")]);
  b.days.push({ day: "2026-12-16", capacity: 240, minutes: 120, blocks: [block("a", "09:00"), block("z", "10:00", { minutes: 45 })] });
  const v = composeDay(b, TODAY, []);
  assert.deepEqual(nextTask(b, TODAY, v)?.taskId, "z");
  b.unscheduled = [{ taskId: "u", title: "Gros chantier", projectId: null, minutesLeft: 500 }];
  const pulled = composeDay(b, TODAY, [entryFor("pulled", nextTask(b, TODAY, v), { pcId: "pc", day: TODAY, now: 5, random: 0.1 })]);
  assert.deepEqual(pulled.rows.map((r) => r.taskId), ["a", "z"]);
  assert.deepEqual(nextTask(b, TODAY, pulled)?.taskId, "u");
  assert.equal(nextTask(b, TODAY, pulled).minutes, 60);
});

test("one outcome a day per task, old days pruned, unsent done kept", () => {
  const first = entryFor("resume", { taskId: "a", title: "A", projectId: null, start: null, minutes: 60, intensity: null }, { pcId: "pc", day: TODAY, now: 1, random: 0.1 });
  const second = entryFor("done", { taskId: "a", title: "A", projectId: null, start: null, minutes: 60, intensity: null }, { pcId: "pc", day: TODAY, now: 2, random: 0.2 });
  const log = record([first], second);
  assert.deepEqual(log.map((e) => e.kind), ["done"]);
  assert.equal(second.sent, false);
  assert.equal(first.sent, true);
  const old = { ...second, id: "9.9", day: "2026-12-01" };
  assert.equal(prune([old, { ...old, id: "8.8", sent: true }], TODAY).length, 1);
});

test("worked minutes are those of today, of this task only", () => {
  const s = (more) => ({ day: TODAY, task: "Poncer", projectId: "p", minutes: 20, ...more });
  assert.equal(workedToday([s(), s({ minutes: 15 }), s({ day: "2026-12-14" }), s({ task: "Autre" }), s({ projectId: null })], { title: "Poncer", projectId: "p" }, TODAY), 35);
});

const key = crypto.randomBytes(32).toString("base64url");
const pairing = { pcId: "pc", device: "phone-1", key, hosts: ["127.0.0.1"], port: 1 };

async function sendAll(log, answer) {
  let waiting = log;
  const seen = [];
  const count = await sendDone({
    pairing,
    log: () => waiting,
    sent: async (id) => void (waiting = waiting.map((e) => (e.id === id ? { ...e, sent: true } : e))),
    now: () => 1000,
    lang: "fr",
    randomBytes: (n) => new Uint8Array(crypto.randomBytes(n)),
    fetch: async (url, init) => {
      assert.match(url, /\/phone\/v1\/done$/);
      const nonce = init.headers["x-atlas-nonce"];
      const body = JSON.parse(init.body);
      assert.equal(body.format, "atlas-phone-done/1");
      const sealed = Buffer.from(body.ciphertext, "base64url");
      const d = crypto.createDecipheriv("chacha20-poly1305", Buffer.from(upKey(key)), Buffer.from(body.nonce, "base64url"), { authTagLength: 16 });
      d.setAAD(Buffer.from(`atlas-phone-done/1|phone-1|1000|${nonce}`), { plaintextLength: sealed.length - 16 });
      d.setAuthTag(sealed.subarray(-16));
      const { entries } = JSON.parse(Buffer.concat([d.update(sealed.subarray(0, -16)), d.final()]).toString("utf8"));
      seen.push(entries[0]);
      return answer(entries[0], nonce);
    },
  });
  return { count, waiting, seen };
}
const ack = (e, nonce) => ({
  status: 200,
  json: async () => ({ ids: [e.id], proof: crypto.createHmac("sha256", Buffer.from(upKey(key))).update(`atlas-ack/1|${nonce}|${e.id}`).digest("base64url") }),
});

test("a done entry leaves only with the PC's proof, sealed and without the phone's bookkeeping", async () => {
  const log = [entryFor("done", { taskId: "t", title: "Poncer", projectId: "p", start: "09:00", minutes: 60, intensity: "heavy" }, { pcId: "pc", day: TODAY, now: new Date(2026, 11, 15, 10, 30).getTime(), random: 0.5, worked: 40 })];
  const ok = await sendAll(log, ack);
  assert.equal(ok.count, 1);
  assert.equal(ok.waiting[0].sent, true);
  assert.deepEqual(Object.keys(ok.seen[0]).sort(), ["day", "id", "lang", "madeAt", "taskId", "time", "title"]);
  assert.equal(ok.seen[0].time, "10:30");
  const bad = await sendAll(log, async () => ({ status: 200, json: async () => ({ ids: [log[0].id], proof: "x" }) }));
  assert.equal(bad.count, 0);
  assert.equal(bad.waiting[0].sent, false);
  const old = await sendAll(log, async () => ({ status: 404, json: async () => ({}) }));
  assert.equal(old.count, 0);
  // Another PC's entries are not sent here.
  assert.equal((await sendAll(log.map((e) => ({ ...e, pcId: "other" })), ack)).count, 0);
});

// Review of #25: a task cut in blocks is judged and counted whole.
test("a task cut in two blocks is counted once, whole, in the ring", () => {
  const b = bundle([block("b", "10:00", { minutes: 30 }), block("b", "10:30", { minutes: 30, part: 2 })], [
    { taskId: "a", title: "Tâche a", projectId: null, intensity: "medium", minutes: 60, worked: 60, at: "2026-12-15T09:00:00.000Z" },
  ]);
  const v = composeDay(b, TODAY, []);
  assert.deepEqual([v.done, v.total, v.minutes, v.doneMinutes, v.percent], [1, 2, 120, 60, 50]);
});

test("a task cut in blocks does not get in when only its first block would fit", () => {
  const b = bundle([block("b", "10:00", { minutes: 60 }), block("c", "11:00", { minutes: 120 }), block("c", "13:00", { minutes: 60, part: 2 }), block("d", "14:00", { minutes: 30 })], [
    { taskId: "a", title: "Tâche a", projectId: null, intensity: "medium", minutes: 60, worked: 60, at: "2026-12-15T09:00:00.000Z" },
  ]);
  // Capacity 240: a (60) + b (60) leave 120; c is 180 whole and does not fit, d does.
  const v = composeDay(b, TODAY, []);
  assert.deepEqual([...new Set(v.rows.map((r) => r.taskId))], ["a", "b", "d"]);
});

// Seen on the emulator: the PC closes a task and plans another today. The phone keeps it out of the
// day, so "J'en veux plus" is where it must come from.
test("'J'en veux plus' offers what the PC has planned today in place of a finished task", () => {
  const after = bundle([block("b", "10:00"), block("c", "11:00"), block("d", "12:00"), block("e", "13:00")], [
    { taskId: "a", title: "Tâche a", projectId: null, intensity: "medium", minutes: 60, worked: 55, at: "2026-12-15T09:50:00.000Z" },
  ]);
  const v = composeDay(after, TODAY, []);
  assert.deepEqual(nextTask(after, TODAY, v)?.taskId, "e");
});
