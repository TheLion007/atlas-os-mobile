import assert from "node:assert/strict";
import crypto from "node:crypto";
import { after, before, describe, it } from "node:test";
import { fromBase64url, toBase64url } from "../src/protocol/bytes.ts";
import {
  authKey,
  pairingRequest,
  pairWithPc,
  parsePairingLink,
  readQuery,
  signedHeaders,
} from "../src/protocol/pairing.ts";
import { createFakePc } from "../tools/fake-pc.mjs";

/**
 * The app's pairing logic (React Native code, run here by Node). Its crypto (@noble/hashes) is
 * checked against Node's own, and it pairs for real with the fake PC, which is itself checked
 * against Atlas OS's published vectors.
 */

const offerLink = (over = {}) => {
  const q = new URLSearchParams({
    v: "1",
    pc: "0f8a6c1e-2b3d-4e5f-8a9b-0c1d2e3f4a5b",
    name: "PC de Tim",
    hosts: "192.168.1.20,10.0.0.5",
    port: "47613",
    device: "aB3_dE5-fG7hI9jK1lM3",
    key: "AAECAwQFBgcICQoLDA0ODxAREhMUFRYXGBkaGxwdHh8",
    exp: "1796000000",
    ...over,
  });
  return `atlas-os://pair?${q}`;
};

describe("base64url", () => {
  it("matches Node's for every length", () => {
    for (let n = 0; n < 70; n++) {
      const b = crypto.randomBytes(n);
      assert.equal(toBase64url(b), b.toString("base64url"));
      assert.deepEqual(Buffer.from(fromBase64url(b.toString("base64url"))), b);
    }
    assert.throws(() => fromBase64url("a+b/"));
  });
});

describe("the pairing link", () => {
  it("reads a valid link, trimming spaces", () => {
    const r = parsePairingLink(`  ${offerLink()}\n`);
    assert.equal(r.ok, true);
    assert.deepEqual(r.offer.hosts, ["192.168.1.20", "10.0.0.5"]);
    assert.equal(r.offer.port, 47613);
  });

  it("reads the query exactly like URLSearchParams (accents, spaces, + and %20)", () => {
    const q = new URLSearchParams({ name: "PC de Timéo & co+1 ✓", hosts: "1.2.3.4,5.6.7.8", empty: "" }).toString();
    const mine = readQuery(`${q}&name=second`);
    const ref = new URLSearchParams(`${q}&name=second`);
    for (const k of ["name", "hosts", "empty"]) assert.equal(mine.get(k), ref.get(k));
    assert.equal(readQuery("a=%E0%A4%A").get("a"), "");
  });

  it("says why a link is refused", () => {
    assert.deepEqual(parsePairingLink("https://example.com"), { ok: false, problem: "not_atlas" });
    assert.deepEqual(parsePairingLink(offerLink({ v: "2" })), { ok: false, problem: "version" });
    for (const bad of [{ key: "short" }, { device: "x" }, { pc: "nope" }, { port: "0" }, { hosts: "evil.example" }])
      assert.deepEqual(parsePairingLink(offerLink(bad)), { ok: false, problem: "invalid" });
  });
});

describe("crypto, against Node's own", () => {
  const key = "AAECAwQFBgcICQoLDA0ODxAREhMUFRYXGBkaGxwdHh8";
  const nodeAuth = Buffer.from(
    crypto.hkdfSync("sha256", Buffer.from(key, "base64url"), Buffer.alloc(0), "atlas-phone/1 auth", 32),
  );

  it("derives the same auth key", () => {
    assert.deepEqual(Buffer.from(authKey(key)), nodeAuth);
  });

  it("makes the same pairing proof and request signature", () => {
    const { offer } = parsePairingLink(offerLink());
    const req = pairingRequest(offer, "Pixel", "bm9uY2Utbm9uY2Utbm9uY2U");
    const proof = crypto.createHmac("sha256", nodeAuth).update(`atlas-pair/1|${offer.device}|bm9uY2Utbm9uY2Utbm9uY2U`).digest("base64url");
    assert.equal(req.proof, proof);
    const h = signedHeaders(offer, 1796000000123, "bm9uY2Utbm9uY2Utbm9uY2U", "rev1");
    const sig = crypto.createHmac("sha256", nodeAuth).update(`atlas-get/1|${offer.device}|1796000000123|bm9uY2Utbm9uY2Utbm9uY2U`).digest("base64url");
    assert.equal(h["x-atlas-sig"], sig);
    assert.equal(h["x-atlas-rev"], "rev1");
  });
});

describe("pairing with the fake PC", () => {
  const fake = createFakePc({ name: "PC de démo" });
  let port;
  before(async () => {
    port = await fake.listen(0);
  });
  after(() => fake.close());

  const nonce = () => crypto.randomBytes(16).toString("base64url");
  const linkFromFake = () => {
    const link = fake.offer();
    // The fake PC listens on loopback: put an address that does not answer first, to check the
    // app tries the next one.
    return link.replace(/hosts=[^&]*/, "hosts=127.0.0.2%2C127.0.0.1").replace(/port=\d+/, `port=${port}`);
  };
  // 127.0.0.2 is not a private address for the link rules; allow it here through a direct offer.
  const offerOf = (link) => {
    const q = new URLSearchParams(link.split("?")[1]);
    return {
      pcId: q.get("pc"),
      pcName: q.get("name"),
      hosts: q.get("hosts").split(","),
      port: Number(q.get("port")),
      device: q.get("device"),
      key: q.get("key"),
      exp: Number(q.get("exp")),
    };
  };

  it("pairs once, keeping the address that answered first", async () => {
    const offer = offerOf(linkFromFake());
    const r = await pairWithPc(offer, { name: "Pixel 8", nonce: nonce(), now: Date.now, fetch, timeoutMs: 1500 });
    assert.equal(r.ok, true, JSON.stringify(r));
    assert.equal(r.pairing.pcName, "PC de démo");
    assert.deepEqual(r.pairing.hosts, ["127.0.0.1", "127.0.0.2"]);
    assert.equal(r.pairing.key, offer.key);
    // One address only, and it answers: nothing is ambiguous, so a used code is just a used code.
    const again = await pairWithPc({ ...offer, hosts: ["127.0.0.1"] }, { name: "Autre", nonce: nonce(), now: Date.now, fetch });
    assert.deepEqual(again, { ok: false, error: "unknown_code" });
  });

  it("explains an expired code without asking the PC", async () => {
    const offer = offerOf(linkFromFake());
    let asked = false;
    const r = await pairWithPc(offer, {
      name: "x",
      nonce: nonce(),
      now: () => offer.exp * 1000 + 1,
      fetch: async () => {
        asked = true;
        throw new Error("no");
      },
    });
    assert.deepEqual(r, { ok: false, error: "expired_code" });
    assert.equal(asked, false);
  });

  it("explains a wrong key, and a PC that cannot be reached", async () => {
    const offer = { ...offerOf(linkFromFake()), key: toBase64url(crypto.randomBytes(32)) };
    assert.deepEqual(await pairWithPc(offer, { name: "x", nonce: nonce(), now: Date.now, fetch }), {
      ok: false,
      error: "bad_proof",
    });
    const nowhere = { ...offer, hosts: ["127.0.0.1"], port: 9 };
    assert.deepEqual(
      await pairWithPc(nowhere, { name: "x", nonce: nonce(), now: Date.now, fetch, timeoutMs: 800 }),
      { ok: false, error: "unreachable" },
    );
  });
});
