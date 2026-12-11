import { randomBytes } from "node:crypto";
import { pairWithCode } from "../src/protocol/code-pairing.ts";
import assert from "node:assert/strict";
import crypto from "node:crypto";
import fs from "node:fs";
import { after, before, describe, it } from "node:test";
import { createFakePc, sampleBundle, seal, revisionOf } from "../tools/fake-pc.mjs";

/**
 * The fake PC must speak exactly Atlas OS's protocol, or the app would be tested against the wrong
 * thing. Its sealing is checked against the vectors Atlas OS publishes (spec/vectors-v1.json), and
 * a client written here from the spec pairs and syncs with it.
 */

const b64 = (b) => Buffer.from(b).toString("base64url");
const sub = (key, use) =>
  Buffer.from(crypto.hkdfSync("sha256", key, Buffer.alloc(0), `atlas-phone/1 ${use}`, 32));
const hmac = (k, t) => crypto.createHmac("sha256", k).update(t, "utf8").digest();

function open(env, key) {
  const sealed = Buffer.from(env.ciphertext, "base64url");
  const d = crypto.createDecipheriv("chacha20-poly1305", sub(key, "enc"), Buffer.from(env.nonce, "base64url"), { authTagLength: 16 });
  d.setAAD(Buffer.from(`atlas-phone-envelope/1|${env.device}|${env.rev}`, "utf8"), { plaintextLength: 0 });
  d.setAuthTag(sealed.subarray(sealed.length - 16));
  return JSON.parse(Buffer.concat([d.update(sealed.subarray(0, sealed.length - 16)), d.final()]).toString("utf8"));
}

describe("the fake PC matches Atlas OS", () => {
  it("seals the published test vector byte for byte", () => {
    const v = JSON.parse(fs.readFileSync(new URL("../spec/vectors-v1.json", import.meta.url), "utf8"));
    const key = Buffer.from(v.key, "base64url");
    assert.deepEqual(seal(v.bundle, v.device, key, Buffer.from(v.nonce, "base64url")), v.envelope);
    assert.equal(revisionOf(key, v.bundle), v.envelope.rev);
    assert.deepEqual(open(v.envelope, key), v.bundle);
  });
});

describe("pairing and syncing with the fake PC", () => {
  const fake = createFakePc();
  let base;
  before(async () => {
    const port = await fake.listen(0);
    base = `http://127.0.0.1:${port}`;
  });
  after(() => fake.close());

  const signed = (device, key, extra = {}) => {
    const time = String(extra.time ?? Date.now());
    const nonce = extra.nonce ?? b64(crypto.randomBytes(16));
    const headers = {
      "x-atlas-device": device,
      "x-atlas-time": time,
      "x-atlas-nonce": nonce,
      "x-atlas-sig": b64(hmac(sub(key, "auth"), `atlas-get/1|${device}|${time}|${nonce}`)),
    };
    if (extra.rev) headers["x-atlas-rev"] = extra.rev;
    return fetch(`${base}/phone/v1/bundle`, { headers });
  };

  it("pairs once from the link, then serves a sealed plan and 304 when unchanged", async () => {
    const q = new URLSearchParams(fake.offer().split("?")[1]);
    const device = q.get("device");
    const key = Buffer.from(q.get("key"), "base64url");
    const nonce = b64(crypto.randomBytes(16));
    const body = JSON.stringify({ device, name: "Test", nonce, proof: b64(hmac(sub(key, "auth"), `atlas-pair/1|${device}|${nonce}`)) });
    const paired = await fetch(`${base}/phone/v1/pair`, { method: "POST", body });
    assert.equal(paired.status, 201);
    assert.equal((await paired.json()).pc.id, q.get("pc"));
    assert.equal((await fetch(`${base}/phone/v1/pair`, { method: "POST", body })).status, 404);

    const res = await signed(device, key);
    assert.equal(res.status, 200);
    const env = await res.json();
    const bundle = open(env, key);
    assert.equal(bundle.format, "atlas-phone-bundle/1");
    assert.equal(bundle.days.length, 14);
    assert.equal((await signed(device, key, { rev: env.rev })).status, 304);
  });

  it("refuses a forged proof, a forged signature, an old request and an unknown phone", async () => {
    // (Like Atlas OS: a forged signature and an unknown phone both get the same 404.)
    const q = new URLSearchParams(fake.offer().split("?")[1]);
    const device = q.get("device");
    const key = Buffer.from(q.get("key"), "base64url");
    const bad = await fetch(`${base}/phone/v1/pair`, {
      method: "POST",
      body: JSON.stringify({ device, name: "x", nonce: "n".repeat(16), proof: "nope" }),
    });
    assert.equal(bad.status, 403);
    const nonce = b64(crypto.randomBytes(16));
    await fetch(`${base}/phone/v1/pair`, {
      method: "POST",
      body: JSON.stringify({ device, name: "x", nonce, proof: b64(hmac(sub(key, "auth"), `atlas-pair/1|${device}|${nonce}`)) }),
    });
    assert.equal((await signed(device, crypto.randomBytes(32))).status, 404);
    assert.equal((await signed(device, key, { time: Date.now() - 600_000 })).status, 401);
    assert.equal((await signed("x".repeat(24), key)).status, 404);
  });

  it("answers hello only to a paired phone, and pairing only while a code is shown", async () => {
    const anon = await fetch(`${base}/phone/v1/hello`);
    assert.deepEqual([anon.status, await anon.text()], [404, '{"error":{"code":"not_found"}}']);
    const q = new URLSearchParams(fake.offer().split("?")[1]);
    const device = q.get("device");
    const key = Buffer.from(q.get("key"), "base64url");
    const nonce = b64(crypto.randomBytes(16));
    await fetch(`${base}/phone/v1/pair`, {
      method: "POST",
      body: JSON.stringify({ device, name: "x", nonce, proof: b64(hmac(sub(key, "auth"), `atlas-pair/1|${device}|${nonce}`)) }),
    });
    const time = String(Date.now());
    const n2 = b64(crypto.randomBytes(16));
    const hello = await fetch(`${base}/phone/v1/hello`, {
      headers: {
        "x-atlas-device": device,
        "x-atlas-time": time,
        "x-atlas-nonce": n2,
        "x-atlas-sig": b64(hmac(sub(key, "auth"), `atlas-hello/1|${device}|${time}|${n2}`)),
      },
    });
    assert.deepEqual(await hello.json(), { format: "atlas-phone-server/1", pc: { id: fake.pc.id } });
    // No code on screen any more: pairing is not even considered.
    const late = await fetch(`${base}/phone/v1/pair`, { method: "POST", body: "{}" });
    assert.deepEqual([late.status, await late.text()], [404, '{"error":{"code":"not_found"}}']);
  });

  it("makes a sample plan that starts today", () => {
    const b = sampleBundle(new Date(2026, 11, 8, 10));
    assert.equal(b.today, "2026-12-08");
    assert.equal(b.days[0].blocks.length, 2);
  });
});

test("it pairs by backup code with the app's own code, and serves that phone", async () => {
  const fake = createFakePc({ hosts: ["127.0.0.1"] });
  const port = await fake.listen(0);
  fake.offerCode("7K4M9QX2");
  const deps = { name: "Test", randomBytes: (n) => randomBytes(n), now: Date.now, fetch };
  const wrong = await pairWithCode({ address: `127.0.0.1:${port}`, code: "7K4M9QX3" }, deps);
  assert.deepEqual(wrong, { ok: false, error: "bad_proof" });
  const right = await pairWithCode({ address: `127.0.0.1:${port}`, code: "7K4M9QX2" }, deps);
  assert.equal(right.ok, true);
  assert.equal(fake.phones.get(right.pairing.device).status, "paired");
  await fake.close();
});
