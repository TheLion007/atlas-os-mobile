/**
 * "Done" on its way to the PC (Atlas OS's docs/PHONE-PAIRING.md, "Done from the phone"): signed
 * like "Not finished", sealed with the same key of this direction under its own name, and only
 * believed sent when the answer carries the PC's proof. Atlas OS 1.6.0 and newer.
 */
import { chacha20poly1305 } from "@noble/ciphers/chacha.js";
import { toBase64url, utf8 } from "./bytes.ts";
import { doneHeaders, type Pairing } from "./pairing.ts";
import { upKey } from "./sessions.ts";

export const DONE_FORMAT = "atlas-phone-done/1";

export interface SentDone {
  id: string;
  taskId: string;
  title: string;
  madeAt: number;
  day: string;
  time: string;
  lang: "fr" | "en";
}

export function doneRequest(
  pairing: Pick<Pairing, "device" | "key">,
  entry: SentDone,
  timeMs: number,
  nonce: string,
  iv: Uint8Array,
): { headers: Record<string, string>; body: string } {
  const aad = utf8(`${DONE_FORMAT}|${pairing.device}|${timeMs}|${nonce}`);
  const { id, taskId, title, madeAt, day, time, lang } = entry;
  // Only what the PC expects: nothing of the phone's own bookkeeping.
  const plain = utf8(JSON.stringify({ entries: [{ id, taskId, title: title.slice(0, 300), madeAt, day, time, lang }] }));
  const sealed = chacha20poly1305(upKey(pairing.key), iv, aad).encrypt(plain);
  return {
    headers: { ...doneHeaders(pairing, timeMs, nonce), "content-type": "application/json" },
    body: JSON.stringify({ format: DONE_FORMAT, nonce: toBase64url(iv), ciphertext: toBase64url(sealed) }),
  };
}
