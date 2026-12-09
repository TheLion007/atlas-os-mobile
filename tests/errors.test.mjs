import assert from "node:assert/strict";
import test from "node:test";
import { errorText, errorTone, t } from "../src/i18n.ts";
import { pairWithPc } from "../src/protocol/pairing.ts";

const KINDS = ["expired_code", "unknown_code", "unreachable", "too_many", "bad_proof", "read_only", "refused", "storage", "not_atlas", "version", "invalid"];

test("every error has a title and a sentence, in French and English", () => {
  for (const lang of ["fr", "en"])
    for (const k of KINDS) {
      const { title, body } = errorText(k, lang);
      assert.ok(title.length > 0 && !title.includes("{"), `${lang} ${k} title`);
      assert.ok(body.length > 0 && !body.includes("{"), `${lang} ${k} body`);
    }
});

test("the four design errors use the design's words (\"Trop d'essais\" says the code is blocked)", () => {
  assert.equal(errorText("expired_code", "fr").title, "Ce code a expiré");
  assert.equal(errorText("unknown_code", "fr").title, "Ce code a déjà servi");
  assert.equal(errorText("unreachable", "fr").title, "Je ne trouve pas ce PC");
  assert.equal(errorText("too_many", "fr").title, "Trop d’essais");
  assert.equal(errorText("too_many", "fr").body, "Ce code est bloqué, affiche un nouveau code sur le PC.");
});

test("salmon when the code is the problem, yellow when the network is", () => {
  assert.equal(errorTone("expired_code"), "salmon");
  assert.equal(errorTone("unknown_code"), "salmon");
  assert.equal(errorTone("unreachable"), "amber");
  assert.equal(errorTone("too_many"), "amber");
});

test("French and English define the same words", () => {
  assert.equal(t("pairButton", {}, "fr"), "Appairer");
  assert.equal(t("pairButton", {}, "en"), "Pair");
});

test("a 429 from the PC is 'too many tries'", async () => {
  const offer = {
    pcId: "11111111-1111-4111-8111-111111111111",
    pcName: "PC",
    hosts: ["192.168.0.2"],
    port: 47613,
    device: "d".repeat(20),
    key: "k".repeat(43),
    exp: 4102444800,
  };
  const res = await pairWithPc(offer, {
    name: "Phone",
    nonce: "n".repeat(22),
    now: () => 1_700_000_000_000,
    fetch: async () => ({ status: 429, json: async () => ({ error: { code: "slow_down" } }) }),
  });
  assert.deepEqual(res, { ok: false, error: "too_many" });
});
