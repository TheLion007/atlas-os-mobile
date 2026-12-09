import assert from "node:assert/strict";
import fs from "node:fs";
import { describe, it } from "node:test";
import { parsePairingLink } from "../src/protocol/pairing.ts";

/**
 * The pairing links Atlas OS writes (spec/pairing-links-v1.json, copied from Atlas OS's
 * docs/phone-bundle/). Atlas OS checks it writes exactly these links and that its QR image decodes
 * to them; here the app must read each one to exactly the same offer, and refuse the bad ones.
 */
const cases = JSON.parse(fs.readFileSync(new URL("../spec/pairing-links-v1.json", import.meta.url), "utf8"));

describe("links written by Atlas OS", () => {
  for (const c of cases.accepted)
    it(`reads: ${c.why}`, () => {
      const r = parsePairingLink(c.link);
      assert.equal(r.ok, true);
      assert.deepEqual(r.offer, c.offer);
    });
  for (const c of cases.refused)
    it(`refuses: ${c.why}`, () => {
      assert.equal(parsePairingLink(c.link).ok, false);
    });
});
