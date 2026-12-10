import { toBase64url } from "../protocol/bytes.ts";
import { helloHeaders } from "../protocol/pairing.ts";
import type { SyncDeps } from "./core.ts";

/**
 * Finds a PC whose address changed: a signed "are you my PC?" to every address of the Wi-Fi's
 * /24. No broadcast, no mDNS. Only an answer carrying the paired PC's id counts.
 */
const PRIVATE = /^(10\.|192\.168\.|172\.(1[6-9]|2\d|3[01])\.)\d/;
const AT_ONCE = 32;

export async function findPc(deps: SyncDeps, phoneIp: string | null): Promise<string | null> {
  if (!phoneIp || !PRIVATE.test(phoneIp)) return null;
  const { pairing } = deps;
  const prefix = phoneIp.slice(0, phoneIp.lastIndexOf(".") + 1);
  const hosts = Array.from({ length: 254 }, (_, i) => `${prefix}${i + 1}`).filter(
    (h) => h !== phoneIp && !pairing.hosts.includes(h),
  );

  const isOurs = async (host: string): Promise<boolean> => {
    const ctl = new AbortController();
    const timer = setTimeout(() => ctl.abort(), deps.scanTimeoutMs ?? 1200);
    try {
      const res = await deps.fetch(`http://${host}:${pairing.port}/phone/v1/hello`, {
        method: "GET",
        headers: helloHeaders(pairing, deps.now(), toBase64url(deps.randomBytes(16))),
        signal: ctl.signal,
      });
      if (res.status !== 200) return false;
      const body = (await res.json()) as { pc?: { id?: string } } | null;
      return body?.pc?.id === pairing.pcId;
    } catch {
      return false;
    } finally {
      clearTimeout(timer);
    }
  };

  for (let i = 0; i < hosts.length; i += AT_ONCE) {
    const batch = hosts.slice(i, i + AT_ONCE);
    const ok = await Promise.all(batch.map(isOurs));
    const at = ok.indexOf(true);
    if (at >= 0) return batch[at]!;
  }
  return null;
}
