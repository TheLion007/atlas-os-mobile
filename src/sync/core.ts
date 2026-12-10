import { toBase64url } from "../protocol/bytes.ts";
import type { Bundle } from "../protocol/bundle.ts";
import { openEnvelope } from "../protocol/envelope.ts";
import { signedHeaders, type Pairing } from "../protocol/pairing.ts";
import { findPc } from "./find.ts";

/**
 * One sync: ask the PC for the plan, open it, keep it. Wi-Fi only, no account, nothing leaves the
 * local network. Pure: network, storage and clock are passed in, so Node tests run it as it is.
 */

/** The last copy received, and when the PC last confirmed it is still current. */
export interface Copy {
  pcId: string;
  device: string;
  rev: string;
  bundle: Bundle;
  /** ms, the phone's clock. */
  syncedAt: number;
}

export type SyncStatus =
  | "ok"
  | "no_wifi"
  | "unreachable"
  | "not_recognised"
  | "clock"
  | "failed";

export interface Network {
  /** Wi-Fi (or a cable): the only networks we talk on. */
  local: boolean;
  /** The phone's own IPv4 address, to look for a PC that moved. */
  ip: string | null;
}

export interface SyncResponse {
  status: number;
  json(): Promise<unknown>;
  headers: { get(name: string): string | null };
}

export type SyncFetch = (
  url: string,
  init: { method: string; headers: Record<string, string>; signal?: AbortSignal },
) => Promise<SyncResponse>;

export interface SyncDeps {
  pairing: Pairing;
  network: () => Promise<Network>;
  fetch: SyncFetch;
  now: () => number;
  randomBytes: (n: number) => Uint8Array;
  readCopy: () => Promise<Copy | null>;
  writeCopy: (copy: Copy) => Promise<void>;
  /** Keeps the addresses when the PC was found somewhere new. */
  savePairing: (pairing: Pairing) => Promise<void>;
  /** False once the phone was unpaired (or paired again) while we were waiting: keep nothing. */
  stillPaired: () => boolean;
  timeoutMs?: number;
  scanTimeoutMs?: number;
}

type Attempt =
  | { kind: "copy"; copy: Copy }
  | { kind: "no_answer" }
  | { kind: "not_found" }
  | { kind: "clock" }
  | { kind: "failed" };

async function ask(deps: SyncDeps, host: string, copy: Copy | null): Promise<Attempt> {
  const { pairing } = deps;
  const ctl = new AbortController();
  // The PC computes the plan on demand: leave it more time than a simple hello.
  const timer = setTimeout(() => ctl.abort(), deps.timeoutMs ?? 8000);
  try {
    const res = await deps.fetch(`http://${host}:${pairing.port}/phone/v1/bundle`, {
      method: "GET",
      headers: signedHeaders(pairing, deps.now(), toBase64url(deps.randomBytes(16)), copy?.rev),
      signal: ctl.signal,
    });
    if (res.status === 304 && copy) {
      // Only the PC knows this revision: anything else answering 304 is not it.
      const etag = res.headers.get("etag");
      return etag === copy.rev
        ? { kind: "copy", copy: { ...copy, syncedAt: deps.now() } }
        : { kind: "failed" };
    }
    if (res.status === 404) return { kind: "not_found" };
    if (res.status === 401) {
      const body = (await res.json().catch(() => null)) as { error?: { code?: string } } | null;
      return body?.error?.code === "stale_request" ? { kind: "clock" } : { kind: "failed" };
    }
    if (res.status !== 200) return { kind: "failed" };
    const opened = openEnvelope(await res.json(), pairing);
    if (!opened) return { kind: "failed" };
    return {
      kind: "copy",
      copy: {
        pcId: pairing.pcId,
        device: pairing.device,
        rev: opened.rev,
        bundle: opened.bundle,
        syncedAt: deps.now(),
      },
    };
  } catch {
    return { kind: "no_answer" };
  } finally {
    clearTimeout(timer);
  }
}

export const belongsTo = (copy: Copy, p: Pick<Pairing, "pcId" | "device">): boolean =>
  copy.pcId === p.pcId && copy.device === p.device;

export async function syncOnce(deps: SyncDeps): Promise<SyncStatus> {
  const net = await deps.network();
  if (!net.local) return "no_wifi";
  const stored = await deps.readCopy();
  const copy = stored && belongsTo(stored, deps.pairing) ? stored : null;

  const keep = async (host: string, next: Copy): Promise<SyncStatus> => {
    if (!deps.stillPaired()) return "ok";
    await deps.writeCopy(next);
    if (deps.pairing.hosts[0] !== host)
      await deps.savePairing({
        ...deps.pairing,
        hosts: [host, ...deps.pairing.hosts.filter((h) => h !== host)].slice(0, 6),
      });
    return "ok";
  };

  const seen = new Set<Attempt["kind"]>();
  for (const host of deps.pairing.hosts) {
    const a = await ask(deps, host, copy);
    if (a.kind === "copy") return keep(host, a.copy);
    seen.add(a.kind);
    if (a.kind === "clock") return "clock"; // signed and recognised: this is our PC
  }
  // None of the known addresses is our PC: it may have a new one (the router gave it another).
  const found = await findPc(deps, net.ip);
  if (found) {
    const a = await ask(deps, found, copy);
    if (a.kind === "copy") return keep(found, a.copy);
    seen.add(a.kind);
  }
  if (seen.has("not_found")) return "not_recognised";
  if (seen.has("clock")) return "clock";
  return seen.has("failed") ? "failed" : "unreachable";
}
