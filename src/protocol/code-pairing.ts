import { toBase64url, fromBase64url } from "./bytes.ts";
import {
  CI,
  confirmation,
  deviceKeyFrom,
  generator,
  publicShare,
  same,
  sessionKey,
  sharedPoint,
} from "./cpace.ts";
import { normalizeCode, parseAddress } from "./manual.ts";
import type { PairError, Pairing } from "./pairing.ts";

/**
 * Pairing by hand: the PC's address and the 8-character backup code (Atlas OS docs/PHONE-PAIRING.md,
 * "Backup code"). The code is the password of a CPace key exchange: it is never sent, and neither
 * is the phone's key, which both sides derive. Two requests:
 *
 *   POST /phone/v1/pair-code/start   { sid, ya }                       → { yb }
 *   POST /phone/v1/pair-code/finish  { sid, ya, confirm, name }        → 201 { pc, device, confirm }
 *
 * Pure apart from the injected fetch and random bytes, so it runs the same in tests, against Atlas
 * OS's real phone server (see tests/e2e).
 */

type Fetch = (
  url: string,
  init: { method: string; headers: Record<string, string>; body: string; signal?: AbortSignal },
) => Promise<{ status: number; json(): Promise<unknown> }>;

export type CodePairError = PairError | "invalid";

export interface CodePairDeps {
  name: string;
  randomBytes: (n: number) => Uint8Array;
  now: () => number;
  fetch: Fetch;
  timeoutMs?: number;
}

/** The refusal of the PC, as the screen explains it. */
function refusal(status: number, code: string | undefined, round: "start" | "finish"): CodePairError {
  if (status === 429) return "too_many"; // code burned (5 wrong tries) or this address paused
  if (status === 410 || code === "expired_code") return "expired_code";
  if (status === 404) return "unknown_code"; // no code on screen: used, cancelled or replaced
  if (status === 403 && round === "finish") return "bad_proof"; // the typed code is wrong
  return "refused";
}

export async function pairWithCode(
  input: { address: string; code: string },
  deps: CodePairDeps,
): Promise<{ ok: true; pairing: Pairing } | { ok: false; error: CodePairError }> {
  const where = parseAddress(input.address);
  if (!where) return { ok: false, error: "unreachable" };
  const typed = normalizeCode(input.code);
  if (!typed || typed.length !== 8) return { ok: false, error: "invalid" };

  const sid = deps.randomBytes(16);
  const secret = deps.randomBytes(64);
  const ya = publicShare(generator(new TextEncoder().encode(typed), CI, sid), secret);
  const base = `http://${where.host}:${where.port}/phone/v1/pair-code`;

  const post = async (step: "start" | "finish", body: unknown) => {
    const ctl = new AbortController();
    const id = setTimeout(() => ctl.abort(), deps.timeoutMs ?? 6000);
    try {
      const res = await deps.fetch(`${base}/${step}`, {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify(body),
        signal: ctl.signal,
      });
      const json = (await res.json().catch(() => null)) as Record<string, any> | null;
      return { status: res.status, json };
    } catch {
      return null; // the PC does not answer
    } finally {
      clearTimeout(id);
    }
  };

  const first = await post("start", { sid: toBase64url(sid), ya: toBase64url(ya) });
  if (!first) return { ok: false, error: "unreachable" };
  if (first.status !== 200) return { ok: false, error: refusal(first.status, first.json?.error?.code, "start") };
  let yb: Uint8Array;
  let isk: Uint8Array;
  try {
    yb = fromBase64url(String(first.json?.yb));
    const empty = new Uint8Array(0);
    isk = sessionKey(sharedPoint(secret, yb), sid, ya, empty, yb, empty);
  } catch {
    return { ok: false, error: "refused" };
  }

  const second = await post("finish", {
    sid: toBase64url(sid),
    ya: toBase64url(ya),
    confirm: toBase64url(confirmation(isk, "phone", sid)),
    name: deps.name.slice(0, 60),
  });
  if (!second) return { ok: false, error: "unreachable" };
  if (second.status !== 201) return { ok: false, error: refusal(second.status, second.json?.error?.code, "finish") };
  const answer = second.json as { pc?: { id?: string; name?: string }; device?: string; confirm?: string } | null;
  // The PC must prove it knew the code too: someone answering in its place cannot.
  let pcProof = false;
  try {
    pcProof = same(fromBase64url(String(answer?.confirm)), confirmation(isk, "pc", sid));
  } catch {
    pcProof = false;
  }
  if (!pcProof || !answer?.pc?.id || !answer.device) return { ok: false, error: "refused" };
  return {
    ok: true,
    pairing: {
      pcId: answer.pc.id,
      pcName: (answer.pc.name ?? "").slice(0, 60) || where.host,
      hosts: [where.host],
      port: where.port,
      device: answer.device,
      key: toBase64url(deviceKeyFrom(isk)),
      pairedAt: new Date(deps.now()).toISOString(),
    },
  };
}
