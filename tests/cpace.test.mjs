import assert from "node:assert/strict";
import test from "node:test";
import {
  generator, lvCat, prependLen, publicShare, sessionKey, sharedPoint, deviceKeyFrom, confirmation, same,
} from "../src/protocol/cpace.ts";

const hex = (s) => Uint8Array.from(Buffer.from(s.replace(/\s/g, ""), "hex"));
const toHex = (b) => Buffer.from(b).toString("hex");
const utf8 = (s) => new TextEncoder().encode(s);

// draft-irtf-cfrg-cpace-20, appendix B.3 (CPACE-RISTRETTO255-SHA512)
const PRS = utf8("Password");
const CI = hex("0b415f696e69746961746f720b425f726573706f6e646572");
const SID = hex("7e4b4791d6a8ef019b936c79fb7f2c57");
const ya = hex("da3d23700a9e5699258aef94dc060dfda5ebb61f02a5ea77fad53f4ff0976d08");
const yb = hex("d2316b454718c35362d83d69df6320f38578ed5984651435e2949762d900b80d");

test("prepend_len vectors (draft A.1.2)", () => {
  assert.equal(toHex(prependLen(new Uint8Array())), "00");
  assert.equal(toHex(prependLen(utf8("1234"))), "0431323334");
  assert.equal(toHex(prependLen(Uint8Array.from({ length: 128 }, (_, i) => i))).slice(0, 6), "800100");
  assert.equal(toHex(lvCat(utf8("a"), utf8("bc"))), "01610262" + "63");
});

test("generator, messages, shared point and ISK match the draft's vectors", () => {
  const g = generator(PRS, CI, SID);
  assert.equal(toHex(g.toBytes()), "222b6b195fe84b1652badb6f6a3ae3d24341e7306967f0b8115b40d5698c7e56");
  const Ya = publicShare(g, ya);
  const Yb = publicShare(g, yb);
  assert.equal(toHex(Ya), "d6bac480f2c386c394efc7c47adb9925dcd2630b64f240c50f8d0eec482b9157");
  assert.equal(toHex(Yb), "3ea7e0b19560d7c0b0f5734f63b955286dfa8232b5ebe63324e2d9e7433f7258");
  const K = "80b69a8a76457ab6a4d7f887a4bf6b55a2f80ac19c333f917a05fc9887c8b40f";
  assert.equal(toHex(sharedPoint(ya, Yb)), K);
  assert.equal(toHex(sharedPoint(yb, Ya)), K);
  const isk = sessionKey(sharedPoint(ya, Yb), SID, Ya, utf8("ADa"), Yb, utf8("ADb"));
  assert.equal(
    toHex(isk),
    "b69effbf61b51d56401c0f65601abe428de8206feaaf0e32198896dcae7b35cd2b38950a39dfd5d4a79164614c2984f7daa460b588c1e80c3fa2068af7900447",
  );
});

test("a different code gives a different key, so the confirmation fails", () => {
  const run = (codeA, codeB) => {
    const gA = generator(utf8(codeA), CI, SID);
    const gB = generator(utf8(codeB), CI, SID);
    const Ya = publicShare(gA, ya);
    const Yb = publicShare(gB, yb);
    const iskA = sessionKey(sharedPoint(ya, Yb), SID, Ya, new Uint8Array(), Yb, new Uint8Array());
    const iskB = sessionKey(sharedPoint(yb, Ya), SID, Ya, new Uint8Array(), Yb, new Uint8Array());
    return [iskA, iskB];
  };
  const [a1, b1] = run("7K4M9QX2", "7K4M9QX2");
  assert.ok(same(confirmation(a1, "phone", SID), confirmation(b1, "phone", SID)));
  assert.ok(same(deviceKeyFrom(a1), deviceKeyFrom(b1)));
  assert.equal(deviceKeyFrom(a1).length, 32);
  const [a2, b2] = run("7K4M9QX2", "7K4M9QX3");
  assert.ok(!same(confirmation(a2, "phone", SID), confirmation(b2, "phone", SID)));
  assert.ok(!same(deviceKeyFrom(a2), deviceKeyFrom(b2)));
});

test("an invalid or identity message is refused", () => {
  assert.throws(() => sharedPoint(ya, new Uint8Array(32)), /identity|invalid/);
  assert.throws(() => sharedPoint(ya, new Uint8Array(32).fill(0xff)), /invalid/);
});
