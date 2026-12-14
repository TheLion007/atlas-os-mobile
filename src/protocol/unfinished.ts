/**
 * "Not finished" on its way to the PC (Atlas OS's docs/PHONE-PAIRING.md, "Not finished from the
 * phone"): signed like the sessions, sealed with the same key of this direction under its own name,
 * and only believed sent when the answer carries the PC's proof.
 */
import { chacha20poly1305 } from "@noble/ciphers/chacha.js";
import { toBase64url, utf8 } from "./bytes.ts";
import { unfinishedHeaders, type Pairing } from "./pairing.ts";
import { upKey } from "./sessions.ts";

export const UNFINISHED_FORMAT = "atlas-phone-unfinished/1";
/** As long as a note can get on the PC, once two have been merged. */
export const NOTE_LIMIT = 6000;

export interface SentUnfinished {
  id: string;
  taskId: string;
  title: string;
  note: string;
  minutes: number;
  madeAt: number;
  day: string;
  time: string;
  lang: "fr" | "en";
  /** What the plan said when it was written: how the PC knows whether it changed meanwhile. */
  base: { note: string; minutes: number | null };
}

export function unfinishedRequest(
  pairing: Pick<Pairing, "device" | "key">,
  entry: SentUnfinished,
  timeMs: number,
  nonce: string,
  iv: Uint8Array,
): { headers: Record<string, string>; body: string } {
  const aad = utf8(`${UNFINISHED_FORMAT}|${pairing.device}|${timeMs}|${nonce}`);
  const { id, taskId, title, note, minutes, madeAt, day, time, lang, base } = entry;
  // Only what the PC expects: nothing of the phone's own bookkeeping.
  const plain = utf8(
    JSON.stringify({
      entries: [{ id, taskId, title: title.slice(0, 300), note, minutes, madeAt, day, time, lang, base }],
    }),
  );
  const sealed = chacha20poly1305(upKey(pairing.key), iv, aad).encrypt(plain);
  return {
    headers: { ...unfinishedHeaders(pairing, timeMs, nonce), "content-type": "application/json" },
    body: JSON.stringify({ format: UNFINISHED_FORMAT, nonce: toBase64url(iv), ciphertext: toBase64url(sealed) }),
  };
}
