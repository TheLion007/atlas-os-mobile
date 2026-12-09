import { toBase64url } from "./bytes.ts";
import { helloHeaders, type Pairing } from "./pairing.ts";

/**
 * Does the PC still know this phone? A signed `GET /phone/v1/hello` (docs/PHONE-PAIRING.md):
 *   200 + the PC's id  → yes
 *   404 (neutral)      → no: the phone was removed in Settings › Phone (or never paired)
 * Atlas OS answers a removed phone with the very same 404 as an outsider, on purpose; the phone is
 * the one who knows what that means for itself.
 *
 * "unreachable" means we do not know: never shown as connected.
 */
export type PcStatus = "ok" | "not_recognised" | "unreachable";

type Fetch = (
  url: string,
  init: { method: string; headers: Record<string, string>; signal?: AbortSignal },
) => Promise<{ status: number; json(): Promise<unknown> }>;

export async function checkPc(
  pairing: Pairing,
  deps: { fetch: Fetch; now: () => number; randomBytes: (n: number) => Uint8Array; timeoutMs?: number },
): Promise<PcStatus> {
  for (const host of pairing.hosts) {
    const ctl = new AbortController();
    const id = setTimeout(() => ctl.abort(), deps.timeoutMs ?? 5000);
    try {
      const res = await deps.fetch(`http://${host}:${pairing.port}/phone/v1/hello`, {
        method: "GET",
        headers: helloHeaders(pairing, deps.now(), toBase64url(deps.randomBytes(16))),
        signal: ctl.signal,
      });
      if (res.status === 404) return "not_recognised";
      if (res.status === 200) {
        const body = (await res.json().catch(() => null)) as { pc?: { id?: string } } | null;
        if (body?.pc?.id === pairing.pcId) return "ok";
        // Something else answers at this address: look at the next one.
      }
    } catch {
      // does not answer: next address
    } finally {
      clearTimeout(id);
    }
  }
  return "unreachable";
}
