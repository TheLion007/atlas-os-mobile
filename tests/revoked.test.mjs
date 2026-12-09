import assert from "node:assert/strict";
import crypto from "node:crypto";
import test from "node:test";
import { errorText } from "../src/i18n.ts";
import { createPairingStore, PAIRING_KEY } from "../src/pairing/store-core.ts";
import { checkPc } from "../src/protocol/hello.ts";

const pairing = {
  pcId: "0f8a6c1e-2b3d-4e5f-8a9b-0c1d2e3f4a5b",
  pcName: "PC",
  hosts: ["192.168.1.20", "192.168.1.21"],
  port: 47613,
  device: "aB3_dE5-fG7hI9jK1lM3",
  key: Buffer.alloc(32, 9).toString("base64url"),
  pairedAt: "2026-12-09T10:00:00.000Z",
};
const deps = (fetch) => ({ fetch, now: () => 1_700_000_000_000, randomBytes: (n) => new Uint8Array(crypto.randomBytes(n)), timeoutMs: 200 });
const answer = (status, body) => async () => ({ status, json: async () => body });

test("a PC that knows the phone: ok", async () => {
  assert.equal(await checkPc(pairing, deps(answer(200, { pc: { id: pairing.pcId } }))), "ok");
});

test("the neutral 404 means the PC no longer recognises the phone", async () => {
  assert.equal(await checkPc(pairing, deps(answer(404, { error: { code: "not_found" } }))), "not_recognised");
});

test("never 'ok' when we do not know: no answer, wrong PC, server error", async () => {
  assert.equal(await checkPc(pairing, deps(async () => { throw new Error("offline"); })), "unreachable");
  assert.equal(await checkPc(pairing, deps(answer(200, { pc: { id: "someone-else" } }))), "unreachable");
  assert.equal(await checkPc(pairing, deps(answer(500, null))), "unreachable");
});

test("tries the next address, and signs the hello", async () => {
  const seen = [];
  const r = await checkPc(pairing, deps(async (url, init) => {
    seen.push([url, init.headers]);
    if (url.includes("192.168.1.20")) throw new Error("down");
    return { status: 200, json: async () => ({ pc: { id: pairing.pcId } }) };
  }));
  assert.equal(r, "ok");
  assert.equal(seen[1][0], "http://192.168.1.21:47613/phone/v1/hello");
  assert.equal(seen[1][1]["x-atlas-device"], pairing.device);
  assert.match(seen[1][1]["x-atlas-sig"], /^[A-Za-z0-9_-]{43}$/);
});

test("the revoked message is the requested one, in both languages", () => {
  assert.deepEqual(errorText("revoked", "fr"), { title: "Ce PC ne te reconnaît plus.", body: "Réapparie ton téléphone." });
  assert.equal(errorText("revoked", "en").title, "This PC no longer recognises you.");
});

test("'Dissocier ce PC' forgets the pairing for good", async () => {
  const mem = new Map();
  const storage = { get: async (k) => mem.get(k) ?? null, set: async (k, v) => void mem.set(k, v), remove: async (k) => void mem.delete(k) };
  const store = createPairingStore(storage);
  let notified = 0;
  store.subscribe(() => notified++);
  await store.save(pairing);
  assert.equal(store.getState().pairing.pcName, "PC");
  assert.ok(mem.has(PAIRING_KEY));
  await store.forget();
  assert.deepEqual(store.getState(), { loaded: true, pairing: null });
  assert.ok(!mem.has(PAIRING_KEY)); // the key is gone from storage
  assert.ok(notified >= 2);
  // A fresh start finds nothing.
  const again = createPairingStore(storage);
  await again.load();
  assert.equal(again.getState().pairing, null);
});

test("a stored pairing is found again at the next start", async () => {
  const mem = new Map([[PAIRING_KEY, JSON.stringify(pairing)]]);
  const store = createPairingStore({ get: async (k) => mem.get(k) ?? null, set: async () => {}, remove: async () => {} });
  await store.load();
  assert.equal(store.getState().pairing.device, pairing.device);
});
