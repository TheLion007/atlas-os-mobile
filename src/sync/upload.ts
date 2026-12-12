/**
 * Sends the sessions the PC does not have yet, a batch at a time. Anything but the PC's own proof
 * (an older Atlas OS, its light standby, no answer) leaves them for the next sync.
 */
import { toBase64url } from "../protocol/bytes.ts";
import type { Pairing } from "../protocol/pairing.ts";
import { acknowledged, BATCH, sessionsRequest, type SentSession } from "../protocol/sessions.ts";

export interface UploadDeps {
  pairing: Pick<Pairing, "device" | "key" | "hosts" | "port">;
  pending: () => SentSession[];
  sent: (ids: string[]) => Promise<void>;
  fetch: (
    url: string,
    init: { method: string; headers: Record<string, string>; body: string; signal?: AbortSignal },
  ) => Promise<{ status: number; json: () => Promise<unknown> }>;
  now: () => number;
  randomBytes: (n: number) => Uint8Array;
  timeoutMs?: number;
}

export async function uploadSessions(deps: UploadDeps): Promise<void> {
  const { pairing } = deps;
  for (;;) {
    const batch = deps.pending().slice(0, BATCH);
    if (batch.length === 0) return;
    const nonce = toBase64url(deps.randomBytes(16));
    const request = sessionsRequest(pairing, batch, deps.now(), nonce, deps.randomBytes(12));
    let ids: string[] | null = null;
    const ctl = new AbortController();
    const timer = setTimeout(() => ctl.abort(), deps.timeoutMs ?? 8000);
    try {
      // The address that just answered the sync comes first.
      const res = await deps.fetch(`http://${pairing.hosts[0]}:${pairing.port}/phone/v1/sessions`, {
        method: "POST",
        ...request,
        signal: ctl.signal,
      });
      if (res.status === 200) ids = acknowledged(await res.json(), pairing.key, nonce);
    } catch {
      return;
    } finally {
      clearTimeout(timer);
    }
    if (!ids || !batch.every((s) => ids.includes(s.id))) return;
    await deps.sent(ids);
  }
}
