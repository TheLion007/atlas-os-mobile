import assert from "node:assert/strict";
import test from "node:test";
import {
  CODE_ALPHABET,
  cleanGroup,
  isCompleteCode,
  normalizeCode,
  parseAddress,
} from "../src/protocol/manual.ts";

test("the code alphabet has no 0, O, 1, I or L", () => {
  for (const bad of "01OIL") assert.ok(!CODE_ALPHABET.includes(bad));
  assert.equal(CODE_ALPHABET.length, 31);
  assert.equal(new Set(CODE_ALPHABET).size, 31);
});

test("the design's example code is valid", () => {
  assert.equal(normalizeCode("7K4M-9QX2"), "7K4M9QX2");
  assert.equal(normalizeCode("7k4m 9qx2"), "7K4M9QX2");
});

test("a code with a confusable character is refused, not corrected", () => {
  for (const code of ["0K4M9QX2", "7K4MOQX2", "1K4M9QX2", "7I4M9QX2", "7L4M9QX2"])
    assert.equal(normalizeCode(code), null);
});

test("one group keeps only allowed characters, at most four", () => {
  assert.equal(cleanGroup("7k0m9"), "7KM9");
  assert.equal(cleanGroup("ABCDEFG"), "ABCD");
  assert.ok(isCompleteCode("7K4M", "9QX2"));
  assert.ok(!isCompleteCode("7K4", "9QX2"));
});

test("the address gets the default port when it has none", () => {
  assert.deepEqual(parseAddress("192.168.0.138"), { host: "192.168.0.138", port: 47613 });
  assert.deepEqual(parseAddress(" 192.168.0.138:47613 "), { host: "192.168.0.138", port: 47613 });
  assert.deepEqual(parseAddress("10.0.0.2:5000"), { host: "10.0.0.2", port: 5000 });
});

test("a bad address is refused", () => {
  for (const a of ["", "pc.local", "192.168.0", "192.168.0.300", "192.168.0.1:0", "192.168.0.1:99999", "192.168.0.1:x"])
    assert.equal(parseAddress(a), null, a);
});
