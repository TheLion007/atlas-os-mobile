import assert from "node:assert/strict";
import crypto from "node:crypto";
import test from "node:test";
import { enqueue, measuredMinutes, pendingFor, proposedMinutes, sendWaiting, stepMinutes } from "../src/unfinished/core.ts";
import { upKey } from "../src/protocol/sessions.ts";

const task = { intensity: "medium", effort: 180, left: null, note: "", since: "2026-12-01", sessions: [["a", 40]] };
const session = (id, more = {}) => ({ id, day: "2026-12-10", task: "Poncer", projectId: "p", minutes: 10, ...more });

test("the time proposed counts each session once and only this task's", () => {
  const measured = measuredMinutes(task, { title: "Poncer", projectId: "p" }, [
    session("a", { minutes: 40 }),
    session("b"),
    session("c", { day: "2026-11-30" }),
    session("d", { task: "Peindre" }),
    session("e", { projectId: null }),
  ]);
  assert.equal(measured, 50);
  assert.equal(proposedMinutes(task, measured), 130);
  assert.equal(proposedMinutes({ effort: 180, left: 60 }, 0), 60);
  assert.equal(proposedMinutes({ effort: 60, left: null }, 500), 15);
  assert.equal(stepMinutes(20, -1), 15);
  assert.equal(stepMinutes(60, 1), 75);
});

const input = { pcId: "pc", taskId: "t", title: "Poncer", note: " à finir ", minutes: 90, task: { note: "avant", left: 30 }, lang: "fr", now: new Date(2026, 11, 14, 18, 30).getTime(), random: 0.5 };

test("writing a task again replaces what waits, and keeps what the first one started from", () => {
  const first = enqueue([], input);
  assert.deepEqual(first[0].base, { note: "avant", minutes: 30 });
  assert.equal(first[0].note, "à finir");
  assert.equal(first[0].day, "2026-12-14");
  assert.equal(first[0].time, "18:30");
  const again = enqueue(first, { ...input, note: "mieux", task: { note: "changé sur le PC", left: null }, now: input.now + 1000 });
  assert.equal(again.length, 1);
  assert.equal(again[0].note, "mieux");
  assert.deepEqual(again[0].base, { note: "avant", minutes: 30 });
  assert.equal(pendingFor(enqueue(again, { ...input, pcId: "other" }), "pc").length, 1);
});

const key = crypto.randomBytes(32).toString("base64url");
const pairing = { pcId: "pc", device: "phone-1", key, hosts: ["127.0.0.1"], port: 1 };

/** Sends the queue to a PC played by `answer`, which gets the opened entry and the request nonce. */
async function send(queue, answer) {
  let waiting = queue;
  const seen = [];
  const count = await sendWaiting({
    pairing,
    queue: () => waiting,
    sent: async (id) => void (waiting = waiting.filter((e) => e.id !== id)),
    now: () => 1000,
    randomBytes: (n) => new Uint8Array(crypto.randomBytes(n)),
    fetch: async (url, init) => {
      assert.match(url, /\/phone\/v1\/unfinished$/);
      const nonce = init.headers["x-atlas-nonce"];
      const body = JSON.parse(init.body);
      const sealed = Buffer.from(body.ciphertext, "base64url");
      const d = crypto.createDecipheriv("chacha20-poly1305", Buffer.from(upKey(key)), Buffer.from(body.nonce, "base64url"), { authTagLength: 16 });
      d.setAAD(Buffer.from(`atlas-phone-unfinished/1|phone-1|1000|${nonce}`), { plaintextLength: sealed.length - 16 });
      d.setAuthTag(sealed.subarray(-16));
      const { entries } = JSON.parse(Buffer.concat([d.update(sealed.subarray(0, -16)), d.final()]).toString("utf8"));
      seen.push(entries[0]);
      return answer(entries[0], nonce);
    },
  });
  return { count, waiting, seen };
}

const ack = (entry, nonce) => ({
  status: 200,
  json: async () => ({ ids: [entry.id], proof: crypto.createHmac("sha256", Buffer.from(upKey(key))).update(`atlas-ack/1|${nonce}|${entry.id}`).digest("base64url") }),
});

test("an entry leaves only with the PC's proof, sealed and without the phone's bookkeeping", async () => {
  const queue = enqueue([], input);
  const ok = await send(queue, ack);
  assert.equal(ok.count, 1);
  assert.equal(ok.waiting.length, 0);
  assert.equal(ok.seen[0].pcId, undefined);
  assert.equal(ok.seen[0].note, "à finir");
  for (const answer of [
    () => ({ status: 404, json: async () => ({}) }),
    (e) => ({ status: 200, json: async () => ({ ids: [e.id], proof: "nope" }) }),
    () => {
      throw new Error("offline");
    },
  ]) {
    const no = await send(queue, answer);
    assert.equal(no.count, 0);
    assert.equal(no.waiting.length, 1);
  }
  const elsewhere = await send(enqueue([], { ...input, pcId: "another" }), ack);
  assert.equal(elsewhere.seen.length, 0);
});
