/**
 * Handing the phone's work sessions to the PC (Atlas OS's docs/PHONE-PAIRING.md, "Sessions from the
 * phone"): signed like the other requests, sealed with a key of this direction, and only believed
 * sent when the answer carries the PC's proof.
 */
import { chacha20poly1305 } from "@noble/ciphers/chacha.js";
import { hkdf } from "@noble/hashes/hkdf.js";
import { hmac } from "@noble/hashes/hmac.js";
import { sha256 } from "@noble/hashes/sha2.js";
import { fromBase64url, toBase64url, utf8 } from "./bytes.ts";
import { sessionHeaders, type Pairing } from "./pairing.ts";

export const SESSIONS_FORMAT = "atlas-phone-sessions/1";
export const BATCH = 40;

export interface SentSession {
  id: string;
  day: string;
  from: string;
  to: string;
  minutes: number;
  projectId: string | null;
  task: string | null;
}

export const upKey = (keyB64: string): Uint8Array =>
  hkdf(sha256, fromBase64url(keyB64), new Uint8Array(0), utf8("atlas-phone/1 up"), 32);

export function sessionsRequest(
  pairing: Pick<Pairing, "device" | "key">,
  sessions: SentSession[],
  timeMs: number,
  nonce: string,
  iv: Uint8Array,
): { headers: Record<string, string>; body: string } {
  const aad = utf8(`${SESSIONS_FORMAT}|${pairing.device}|${timeMs}|${nonce}`);
  const plain = utf8(
    JSON.stringify({
      // Only what the PC expects: nothing of the phone's own bookkeeping.
      sessions: sessions.map(({ id, day, from, to, minutes, projectId, task }) => ({
        id,
        day,
        from,
        to,
        minutes,
        projectId,
        task: task === null ? null : task.slice(0, 300),
      })),
    }),
  );
  const sealed = chacha20poly1305(upKey(pairing.key), iv, aad).encrypt(plain);
  return {
    headers: { ...sessionHeaders(pairing, timeMs, nonce), "content-type": "application/json" },
    body: JSON.stringify({ format: SESSIONS_FORMAT, nonce: toBase64url(iv), ciphertext: toBase64url(sealed) }),
  };
}

/** The ids the PC kept, or null if the answer is not from this phone's PC. */
export function acknowledged(value: unknown, keyB64: string, nonce: string): string[] | null {
  const v = value as { ids?: unknown; proof?: unknown } | null;
  if (!v || !Array.isArray(v.ids) || !v.ids.every((i) => typeof i === "string") || typeof v.proof !== "string") return null;
  const proof = toBase64url(hmac(sha256, upKey(keyB64), utf8(`atlas-ack/1|${nonce}|${(v.ids as string[]).join(",")}`)));
  return proof === v.proof ? (v.ids as string[]) : null;
}
