import { chacha20poly1305 } from "@noble/ciphers/chacha.js";
import { hkdf } from "@noble/hashes/hkdf.js";
import { hmac } from "@noble/hashes/hmac.js";
import { sha256 } from "@noble/hashes/sha2.js";
import { fromBase64url, fromUtf8, toBase64url, utf8 } from "./bytes.ts";
import { isBundle, type Bundle } from "./bundle.ts";

/**
 * Opening what the PC sends (`atlas-phone-envelope/1`, Atlas OS's docs/PHONE-BUNDLE.md).
 * ChaCha20-Poly1305 with a key only this phone and the PC have: a changed byte, another phone's
 * envelope or another PC's answer simply does not open.
 */

export interface Envelope {
  format: string;
  alg: string;
  device: string;
  rev: string;
  nonce: string;
  ciphertext: string;
}

const subKey = (keyB64: string, use: "enc" | "rev"): Uint8Array =>
  hkdf(sha256, fromBase64url(keyB64), new Uint8Array(0), utf8(`atlas-phone/1 ${use}`), 32);

/** Canonical JSON: sorted keys, no spaces, absent keys left out. */
export function canonical(v: unknown): string {
  if (Array.isArray(v)) return `[${v.map(canonical).join(",")}]`;
  if (v && typeof v === "object") {
    const o = v as Record<string, unknown>;
    return `{${Object.keys(o)
      .filter((k) => o[k] !== undefined)
      .sort()
      .map((k) => `${JSON.stringify(k)}:${canonical(o[k])}`)
      .join(",")}}`;
  }
  return JSON.stringify(v ?? null);
}

export function revisionOf(keyB64: string, bundle: object): string {
  const content = canonical({ ...bundle, generatedAt: undefined });
  return toBase64url(hmac(sha256, subKey(keyB64, "rev"), utf8(content)).subarray(0, 16));
}

/** The bundle inside, or null if this envelope is not for us, was altered, or is another version. */
export function openEnvelope(
  value: unknown,
  phone: { device: string; key: string },
): { bundle: Bundle; rev: string } | null {
  const e = value as Partial<Envelope> | null;
  if (
    !e ||
    e.format !== "atlas-phone-envelope/1" ||
    e.alg !== "chacha20-poly1305" ||
    e.device !== phone.device ||
    typeof e.rev !== "string" ||
    typeof e.nonce !== "string" ||
    typeof e.ciphertext !== "string"
  )
    return null;
  try {
    const aad = utf8(`atlas-phone-envelope/1|${e.device}|${e.rev}`);
    const cipher = chacha20poly1305(subKey(phone.key, "enc"), fromBase64url(e.nonce), aad);
    const plain = cipher.decrypt(fromBase64url(e.ciphertext));
    const bundle: unknown = JSON.parse(fromUtf8(plain));
    return isBundle(bundle) ? { bundle, rev: e.rev } : null;
  } catch {
    return null;
  }
}
