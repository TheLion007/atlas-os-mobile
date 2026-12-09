import assert from "node:assert/strict";
import crypto from "node:crypto";
import test from "node:test";
import { pairWithCode } from "../src/protocol/code-pairing.ts";
import { CI, confirmation, generator, publicShare, same, sessionKey, sharedPoint } from "../src/protocol/cpace.ts";
import { pairWithPc, parsePairingLink } from "../src/protocol/pairing.ts";

const b64 = (b) => Buffer.from(b).toString("base64url");
const unb64 = (s) => new Uint8Array(Buffer.from(s, "base64url"));
const deps = (fetch, extra = {}) => ({
  name: "Pixel 8",
  randomBytes: (n) => new Uint8Array(crypto.randomBytes(n)),
  now: () => 1_700_000_000_000,
  fetch,
  timeoutMs: 200,
  ...extra,
});
const reply = (status, body) => async () => ({ status, json: async () => body });

/** A PC with one code on screen, written from the protocol (the real server is tested end to end). */
function stubPc(code, { badConfirm = false } = {}) {
  const calls = [];
  const secret = crypto.randomBytes(64);
  let state = null;
  const fetch = async (url, init) => {
    calls.push(url);
    const body = JSON.parse(init.body);
    const sid = unb64(body.sid);
    const ya = unb64(body.ya);
    const g = generator(new TextEncoder().encode(code), CI, sid);
    const yb = publicShare(g, secret);
    if (url.endsWith("/start")) return { status: 200, json: async () => ({ yb: b64(yb) }) };
    const e = new Uint8Array();
    const isk = sessionKey(sharedPoint(secret, ya), sid, ya, e, yb, e);
    if (!same(confirmation(isk, "phone", sid), unb64(body.confirm)))
      return { status: 403, json: async () => ({ error: { code: "bad_proof" } }) };
    state = { name: body.name, isk };
    const confirm = badConfirm ? b64(crypto.randomBytes(32)) : b64(confirmation(isk, "pc", sid));
    return { status: 201, json: async () => ({ pc: { id: "0f8a6c1e-2b3d-4e5f-8a9b-0c1d2e3f4a5b", name: "ATLAS-PC" }, device: "dev_" + "a".repeat(20), confirm }) };
  };
  return { fetch, calls, get state() { return state; } };
}

test("pairs with the right code; the key is derived, not received", async () => {
  const pc = stubPc("7K4M9QX2");
  const r = await pairWithCode({ address: "192.168.0.138", code: "7k4m-9qx2" }, deps(pc.fetch));
  assert.equal(r.ok, true);
  assert.equal(r.pairing.pcName, "ATLAS-PC");
  assert.deepEqual(r.pairing.hosts, ["192.168.0.138"]);
  assert.equal(r.pairing.port, 47613);
  assert.match(r.pairing.key, /^[A-Za-z0-9_-]{43}$/);
  assert.equal(pc.state.name, "Pixel 8");
  assert.deepEqual(pc.calls, [
    "http://192.168.0.138:47613/phone/v1/pair-code/start",
    "http://192.168.0.138:47613/phone/v1/pair-code/finish",
  ]);
});

test("neither the code nor the key is ever sent", async () => {
  const sent = [];
  const pc = stubPc("7K4M9QX2");
  const r = await pairWithCode({ address: "192.168.0.138:47613", code: "7K4M-9QX2" }, deps(async (u, i) => {
    sent.push(i.body);
    return pc.fetch(u, i);
  }));
  const wire = sent.join("");
  assert.ok(!wire.includes("7K4M9QX2") && !wire.includes("7K4M-9QX2"));
  assert.ok(!wire.includes(r.pairing.key));
});

test("a wrong code is bad_proof", async () => {
  const pc = stubPc("7K4M9QX2");
  const r = await pairWithCode({ address: "192.168.0.138", code: "7K4M-9QX3" }, deps(pc.fetch));
  assert.deepEqual(r, { ok: false, error: "bad_proof" });
});

test("what the PC answers is turned into the design's errors", async () => {
  const run = (fetch) => pairWithCode({ address: "192.168.0.138", code: "7K4M-9QX2" }, deps(fetch));
  assert.deepEqual(await run(reply(410, { error: { code: "expired_code" } })), { ok: false, error: "expired_code" });
  assert.deepEqual(await run(reply(404, { error: { code: "unknown_code" } })), { ok: false, error: "unknown_code" });
  assert.deepEqual(await run(reply(429, { error: { code: "too_many" } })), { ok: false, error: "too_many" });
  assert.deepEqual(await run(reply(429, { error: { code: "slow_down" } })), { ok: false, error: "too_many" });
  assert.deepEqual(await run(async () => { throw new Error("offline"); }), { ok: false, error: "unreachable" });
  assert.deepEqual(await run(reply(500, null)), { ok: false, error: "refused" });
});

test("a burned code on the 5th try is too_many", async () => {
  const pc = stubPc("7K4M9QX2");
  const r = await pairWithCode({ address: "192.168.0.138", code: "7K4M-9QX2" }, deps(async (u, i) =>
    u.endsWith("/finish") ? { status: 429, json: async () => ({ error: { code: "too_many" } }) } : pc.fetch(u, i)));
  assert.deepEqual(r, { ok: false, error: "too_many" });
});

test("a PC that cannot prove it knew the code is refused", async () => {
  const pc = stubPc("7K4M9QX2", { badConfirm: true });
  const r = await pairWithCode({ address: "192.168.0.138", code: "7K4M-9QX2" }, deps(pc.fetch));
  assert.deepEqual(r, { ok: false, error: "refused" });
});

test("a bad address or a confusable code never reaches the network", async () => {
  const never = async () => assert.fail("no request expected");
  assert.deepEqual(await pairWithCode({ address: "pc.local", code: "7K4M-9QX2" }, deps(never)), { ok: false, error: "unreachable" });
  for (const code of ["0K4M-9QX2", "7K4M-9QXO", "7K4M-9QX", ""])
    assert.deepEqual(await pairWithCode({ address: "192.168.0.138", code }, deps(never)), { ok: false, error: "invalid" }, code);
});

// --- QR pairing across several addresses --------------------------------------------------

const KEY = Buffer.alloc(32, 7).toString("base64url");
const link =
  "atlas-os://pair?v=1&pc=0f8a6c1e-2b3d-4e5f-8a9b-0c1d2e3f4a5b&name=PC&hosts=192.168.1.20,192.168.1.21&port=47613" +
  `&device=aB3_dE5-fG7hI9jK1lM3&key=${KEY}&exp=4102444800`;
const offer = parsePairingLink(link).offer;
const pdeps = (fetch) => ({ name: "Pixel 8", nonce: "n".repeat(22), now: () => 1_700_000_000_000, fetch, timeoutMs: 200 });

test("keeps a pairing the PC made when its answer was lost on the first address", async () => {
  const seen = [];
  const fetch = async (url) => {
    seen.push(url);
    if (url.includes("192.168.1.20")) throw new Error("answer lost");
    if (url.endsWith("/pair")) return { status: 404, json: async () => ({ error: { code: "unknown_code" } }) };
    if (url.endsWith("/hello")) return { status: 200, json: async () => ({ pc: { id: offer.pcId } }) };
    throw new Error("unexpected " + url);
  };
  const r = await pairWithPc(offer, pdeps(fetch));
  assert.equal(r.ok, true);
  assert.equal(r.pairing.hosts[0], "192.168.1.21");
  assert.ok(seen.some((u) => u.endsWith("/hello")));
});

test("still says 'already used' when the PC does not know the phone", async () => {
  const fetch = async (url) => {
    if (url.includes("192.168.1.20")) throw new Error("answer lost");
    return { status: 404, json: async () => ({ error: { code: "not_found" } }) };
  };
  assert.deepEqual(await pairWithPc(offer, pdeps(fetch)), { ok: false, error: "unknown_code" });
});

test("does not ask hello when no address failed before", async () => {
  const seen = [];
  const fetch = async (url) => {
    seen.push(url);
    return { status: 404, json: async () => ({}) };
  };
  assert.deepEqual(await pairWithPc(offer, pdeps(fetch)), { ok: false, error: "unknown_code" });
  assert.ok(!seen.some((u) => u.endsWith("/hello")));
});
