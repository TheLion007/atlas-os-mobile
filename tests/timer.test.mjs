import assert from "node:assert/strict";
import { randomBytes } from "node:crypto";
import test from "node:test";
import { createFakePc } from "../tools/fake-pc.mjs";
import { pairWithPc, parsePairingLink } from "../src/protocol/pairing.ts";
import { sessionsRequest, acknowledged, upKey } from "../src/protocol/sessions.ts";
import { uploadSessions } from "../src/sync/upload.ts";
import { advance, clockText, finish, history, initialWork, markSent, nextAlert, setMode, setTarget, toggle } from "../src/timer/state.ts";

const T0 = new Date(2026, 11, 12, 14, 0).getTime();
const MIN = 60_000;

test("a countdown that ran out while the app was closed ended then, not now", () => {
  let w = setTarget(initialWork(), { projectId: "p", task: "Peindre" });
  w = toggle(w, T0);
  assert.deepEqual(nextAlert(w), { at: T0 + 25 * MIN, kind: "focusEnd" });
  w = advance(w, T0 + 3 * 60 * MIN, 0.5);
  assert.equal(w.sessions.length, 1);
  assert.deepEqual([w.sessions[0].from, w.sessions[0].to, w.sessions[0].minutes, w.sessions[0].task], ["14:00", "14:25", 25, "Peindre"]);
  assert.equal(w.timer.mode, "focus"); // the break is over too
  assert.equal(w.timer.running, false);
});

test("the stopwatch counts real time, and under a minute counts for nothing", () => {
  let w = toggle(setMode(initialWork(), "stopwatch"), T0);
  assert.deepEqual(nextAlert(w), { at: T0 + 60 * MIN, kind: "breakDue" });
  assert.equal(finish(w, T0 + 30_000, 0).sessions.length, 0);
  w = finish(w, T0 + 12 * MIN, 0.25);
  assert.equal(w.sessions[0].minutes, 12);
  assert.equal(nextAlert(w), null);
  assert.equal(history(w.sessions)[0].minutes, 12);
  assert.equal(markSent(w, [w.sessions[0].id]).sessions[0].sent, true);
  assert.equal(clockText(25 * MIN), "25:00");
  assert.equal(clockText(3723_000), "1:02:03");
});

const pairing = { device: "d".repeat(24), key: randomBytes(32).toString("base64url"), hosts: ["192.168.0.2"], port: 47613 };
const sessions = [{ id: "1.5", day: "2026-12-12", from: "14:00", to: "14:25", minutes: 25, projectId: null, task: null }];

test("sessions are sent only on the PC's own proof", async () => {
  const { createHmac } = await import("node:crypto");
  let stored = [...sessions];
  const run = (proofKey) =>
    uploadSessions({
      pairing,
      pending: () => stored,
      sent: async (ids) => void (stored = stored.filter((s) => !ids.includes(s.id))),
      now: () => T0,
      randomBytes: (n) => new Uint8Array(randomBytes(n)),
      fetch: async (url, init) => {
        assert.equal(url, "http://192.168.0.2:47613/phone/v1/sessions");
        assert.ok(!init.body.includes("14:25"));
        const nonce = init.headers["x-atlas-nonce"];
        const proof = createHmac("sha256", proofKey).update(`atlas-ack/1|${nonce}|1.5`).digest("base64url");
        return { status: 200, json: async () => ({ ids: ["1.5"], proof }) };
      },
    });
  await run(randomBytes(32));
  assert.equal(stored.length, 1);
  await run(upKey(pairing.key));
  assert.equal(stored.length, 0);
  assert.equal(acknowledged({ ids: ["x"] }, pairing.key, "n"), null);
  assert.ok(sessionsRequest(pairing, sessions, T0, "n".repeat(22), new Uint8Array(12)).headers["x-atlas-sig"]);
});

test("the whole way to a PC: paired, sent once, marked", async () => {
  const fake = createFakePc({ hosts: ["127.0.0.1"] });
  const port = await fake.listen(0, "127.0.0.1");
  try {
    const { offer } = parsePairingLink(fake.offer());
    const paired = await pairWithPc({ ...offer, port: port ?? offer.port }, { name: "Pixel", nonce: randomBytes(16).toString("base64url"), now: Date.now, fetch });
    assert.ok(paired.ok, JSON.stringify(paired));
    let stored = [...sessions];
    await uploadSessions({
      pairing: paired.pairing,
      pending: () => stored,
      sent: async (ids) => void (stored = stored.filter((s) => !ids.includes(s.id))),
      now: Date.now,
      randomBytes: (n) => new Uint8Array(randomBytes(n)),
      fetch,
    });
    assert.equal(stored.length, 0);
    assert.deepEqual(fake.received, sessions);
  } finally {
    await fake.close();
  }
});
