import { hkdf } from "@noble/hashes/hkdf.js";
import { hmac } from "@noble/hashes/hmac.js";
import { sha256 } from "@noble/hashes/sha2.js";
import { fromBase64url, toBase64url, utf8 } from "./bytes.ts";

/**
 * Pairing with Atlas OS, as specified in Atlas OS's docs/PHONE-PAIRING.md (link in spec/README.md):
 * read the QR code's link, prove we hold the key, remember the PC. Pure: no network, no storage,
 * no randomness of its own (the caller passes the nonce), so it runs the same in tests.
 */

export interface PairingOffer {
  pcId: string;
  pcName: string;
  hosts: string[];
  port: number;
  device: string;
  /** base64url, 32 bytes. */
  key: string;
  /** Unix seconds. */
  exp: number;
}

/** What the phone keeps after pairing. */
export interface Pairing {
  pcId: string;
  pcName: string;
  /** The address that answered first comes first. */
  hosts: string[];
  port: number;
  device: string;
  key: string;
  pairedAt: string;
}

const PREFIX = "atlas-os://pair?";
const DEVICE = /^[A-Za-z0-9_-]{16,64}$/;
const KEY = /^[A-Za-z0-9_-]{43}$/;
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const IPV4 = /^(25[0-5]|2[0-4]\d|1?\d?\d)(\.(25[0-5]|2[0-4]\d|1?\d?\d)){3}$/;

export type LinkProblem = "not_atlas" | "version" | "invalid";

/**
 * Reads `a=1&b=x%20y` without relying on URLSearchParams, which React Native only partly
 * implements. `+` means a space, as in the form encoding Atlas OS writes.
 */
export function readQuery(query: string): Map<string, string> {
  const out = new Map<string, string>();
  for (const part of query.split("&")) {
    if (!part) continue;
    const i = part.indexOf("=");
    const raw = (s: string) => {
      try {
        return decodeURIComponent(s.replace(/\+/g, " "));
      } catch {
        return "";
      }
    };
    const k = raw(i < 0 ? part : part.slice(0, i));
    if (!out.has(k)) out.set(k, i < 0 ? "" : raw(part.slice(i + 1)));
  }
  return out;
}

/** Reads a scanned or pasted link. Same rules as Atlas OS's `parsePairingUri`. */
export function parsePairingLink(
  text: string,
): { ok: true; offer: PairingOffer } | { ok: false; problem: LinkProblem } {
  const t = text.trim();
  if (!t.startsWith(PREFIX)) return { ok: false, problem: "not_atlas" };
  const q = readQuery(t.slice(PREFIX.length));
  if (q.get("v") !== "1") return { ok: false, problem: "version" };
  const offer: PairingOffer = {
    pcId: q.get("pc") ?? "",
    pcName: (q.get("name") ?? "").slice(0, 60),
    hosts: (q.get("hosts") ?? "").split(",").filter((h) => IPV4.test(h)),
    port: Number(q.get("port")),
    device: q.get("device") ?? "",
    key: q.get("key") ?? "",
    exp: Number(q.get("exp")),
  };
  const valid =
    UUID.test(offer.pcId) &&
    DEVICE.test(offer.device) &&
    KEY.test(offer.key) &&
    Number.isInteger(offer.port) &&
    offer.port >= 1 &&
    offer.port <= 65535 &&
    Number.isInteger(offer.exp) &&
    offer.hosts.length > 0;
  return valid ? { ok: true, offer } : { ok: false, problem: "invalid" };
}

export const isExpired = (offer: PairingOffer, nowMs: number): boolean => offer.exp * 1000 <= nowMs;

/** authKey = HKDF-SHA256(key, salt = "", info = "atlas-phone/1 auth", 32 bytes). */
export function authKey(keyB64: string): Uint8Array {
  return hkdf(sha256, fromBase64url(keyB64), new Uint8Array(0), utf8("atlas-phone/1 auth"), 32);
}

/** The body of POST /phone/v1/pair. `nonce` is 16 random bytes, base64url. */
export function pairingRequest(offer: PairingOffer, name: string, nonce: string) {
  const proof = toBase64url(
    hmac(sha256, authKey(offer.key), utf8(`atlas-pair/1|${offer.device}|${nonce}`)),
  );
  return { device: offer.device, name: name.slice(0, 60), nonce, proof };
}

/** The signature headers of the two requests that hand something back to the PC. */
function postHeaders(
  what: "sessions" | "unfinished" | "done",
  pairing: Pick<Pairing, "device" | "key">,
  timeMs: number,
  nonce: string,
): Record<string, string> {
  const time = String(timeMs);
  const sig = toBase64url(
    hmac(sha256, authKey(pairing.key), utf8(`atlas-${what}/1|${pairing.device}|${time}|${nonce}`)),
  );
  return { "x-atlas-device": pairing.device, "x-atlas-time": time, "x-atlas-nonce": nonce, "x-atlas-sig": sig };
}

/** POST /phone/v1/sessions. */
export const sessionHeaders = (pairing: Pick<Pairing, "device" | "key">, timeMs: number, nonce: string) =>
  postHeaders("sessions", pairing, timeMs, nonce);

/** POST /phone/v1/unfinished. */
export const unfinishedHeaders = (pairing: Pick<Pairing, "device" | "key">, timeMs: number, nonce: string) =>
  postHeaders("unfinished", pairing, timeMs, nonce);

/** POST /phone/v1/done. */
export const doneHeaders = (pairing: Pick<Pairing, "device" | "key">, timeMs: number, nonce: string) =>
  postHeaders("done", pairing, timeMs, nonce);

/** The signature headers of GET /phone/v1/hello ("is this my PC, and am I paired?"). */
export function helloHeaders(
  pairing: Pick<Pairing, "device" | "key">,
  timeMs: number,
  nonce: string,
): Record<string, string> {
  const time = String(timeMs);
  const sig = toBase64url(
    hmac(sha256, authKey(pairing.key), utf8(`atlas-hello/1|${pairing.device}|${time}|${nonce}`)),
  );
  return { "x-atlas-device": pairing.device, "x-atlas-time": time, "x-atlas-nonce": nonce, "x-atlas-sig": sig };
}

/** The signature headers of GET /phone/v1/bundle (used from step M3 on). */
export function signedHeaders(
  pairing: Pick<Pairing, "device" | "key">,
  timeMs: number,
  nonce: string,
  rev?: string | null,
): Record<string, string> {
  const time = String(timeMs);
  const sig = toBase64url(
    hmac(sha256, authKey(pairing.key), utf8(`atlas-get/1|${pairing.device}|${time}|${nonce}`)),
  );
  return {
    "x-atlas-device": pairing.device,
    "x-atlas-time": time,
    "x-atlas-nonce": nonce,
    "x-atlas-sig": sig,
    ...(rev ? { "x-atlas-rev": rev } : {}),
  };
}

export type PairError =
  | "unreachable"
  | "expired_code"
  | "unknown_code"
  | "bad_proof"
  | "read_only"
  | "too_many"
  | "refused";

/** A signal that aborts after `ms`, without AbortSignal.timeout (missing in React Native). */
function timeoutSignal(ms: number): { signal: AbortSignal; clear: () => void } {
  const ctl = new AbortController();
  const id = setTimeout(() => ctl.abort(), ms);
  return { signal: ctl.signal, clear: () => clearTimeout(id) };
}

type Fetch = (url: string, init: { method: string; headers: Record<string, string>; body?: string; signal?: AbortSignal }) => Promise<{ status: number; json(): Promise<unknown> }>;

/** Asks the PC, with a signed hello, whether it already knows us: then the pairing did succeed. */
async function alreadyPaired(
  offer: PairingOffer,
  host: string,
  deps: { nonce: string; now: () => number; fetch: Fetch; timeoutMs?: number },
): Promise<boolean> {
  const limit = timeoutSignal(deps.timeoutMs ?? 6000);
  try {
    const res = await deps.fetch(`http://${host}:${offer.port}/phone/v1/hello`, {
      method: "GET",
      headers: helloHeaders(offer, deps.now(), deps.nonce),
      signal: limit.signal,
    });
    if (res.status !== 200) return false;
    const answer = (await res.json()) as { pc?: { id?: string } };
    return answer.pc?.id === offer.pcId;
  } catch {
    return false;
  } finally {
    limit.clear();
  }
}

/**
 * Pairs with the PC: tries each address from the QR code in turn, stops at the first that answers.
 * Returns what to keep, or why it failed (in words the screen can explain).
 */
export async function pairWithPc(
  offer: PairingOffer,
  deps: { name: string; nonce: string; now: () => number; fetch: Fetch; timeoutMs?: number },
): Promise<{ ok: true; pairing: Pairing } | { ok: false; error: PairError }> {
  if (isExpired(offer, deps.now())) return { ok: false, error: "expired_code" };
  const body = JSON.stringify(pairingRequest(offer, deps.name, deps.nonce));
  // An address that failed on us may still have received the request: the PC can have paired us
  // while its answer was lost. Then the next address says "unknown code" (the code is spent).
  let unsure = false;
  const keep = (host: string): Pairing => ({
    pcId: offer.pcId,
    pcName: offer.pcName,
    hosts: [host, ...offer.hosts.filter((h) => h !== host)],
    port: offer.port,
    device: offer.device,
    key: offer.key,
    pairedAt: new Date(deps.now()).toISOString(),
  });
  for (const host of offer.hosts) {
    let res;
    const limit = timeoutSignal(deps.timeoutMs ?? 6000);
    try {
      res = await deps.fetch(`http://${host}:${offer.port}/phone/v1/pair`, {
        method: "POST",
        headers: { "content-type": "application/json" },
        body,
        signal: limit.signal,
      });
    } catch {
      unsure = true;
      continue; // this address does not answer: try the next one
    } finally {
      limit.clear();
    }
    if (res.status === 201) {
      const answer = (await res.json()) as { pc?: { id?: string; name?: string } };
      if (answer.pc?.id !== offer.pcId) return { ok: false, error: "refused" };
      return {
        ok: true,
        pairing: {
          pcId: offer.pcId,
          pcName: (answer.pc.name ?? offer.pcName).slice(0, 60),
          hosts: [host, ...offer.hosts.filter((h) => h !== host)],
          port: offer.port,
          device: offer.device,
          key: offer.key,
          pairedAt: new Date(deps.now()).toISOString(),
        },
      };
    }
    // A PC with no code on screen any more answers a plain 404: for a pairing, that always means
    // the code was used, cancelled or replaced.
    if (res.status === 404) {
      if (unsure && (await alreadyPaired(offer, host, deps))) return { ok: true, pairing: keep(host) };
      return { ok: false, error: "unknown_code" };
    }
    // 429: the PC pauses a phone that asks too often.
    if (res.status === 429) return { ok: false, error: "too_many" };
    const code = ((await res.json().catch(() => null)) as { error?: { code?: string } } | null)
      ?.error?.code;
    if (code === "expired_code" || code === "unknown_code" || code === "bad_proof" || code === "read_only")
      return { ok: false, error: code };
    return { ok: false, error: "refused" };
  }
  return { ok: false, error: "unreachable" };
}
