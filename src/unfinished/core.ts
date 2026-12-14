/**
 * "Not finished" on the phone: what is proposed, what waits to be sent, and the sending. Pure:
 * storage, network and clock are passed in, so Node tests run it as it is.
 */
import type { BundleTask } from "../protocol/bundle.ts";
import { toBase64url } from "../protocol/bytes.ts";
import type { Pairing } from "../protocol/pairing.ts";
import { acknowledged } from "../protocol/sessions.ts";
import { NOTE_LIMIT, unfinishedRequest, type SentUnfinished } from "../protocol/unfinished.ts";

/** An entry waiting for the PC it was written for. */
export interface Waiting extends SentUnfinished {
  pcId: string;
}

interface Timed {
  id: string;
  day: string;
  task: string | null;
  projectId: string | null;
  minutes: number;
}

/**
 * The minutes measured on a task: those the PC counted, plus the sessions of this phone it does not
 * have yet (the same id is counted once).
 */
export function measuredMinutes(
  task: BundleTask,
  about: { title: string; projectId: string | null },
  local: readonly Timed[],
): number {
  const all = new Map<string, number>();
  for (const s of local)
    if (s.task === about.title && s.projectId === about.projectId && s.day >= task.since) all.set(s.id, s.minutes);
  for (const [id, minutes] of task.sessions) all.set(id, minutes);
  return [...all.values()].reduce((n, m) => n + m, 0);
}

/** The effort less what was measured, never more than what was declared left, never under 15 min. */
export const proposedMinutes = (task: Pick<BundleTask, "effort" | "left">, measured: number): number =>
  Math.max(15, Math.round(Math.min(task.left ?? Infinity, task.effort - measured)));

export const STEP = 15;
export const stepMinutes = (minutes: number, steps: number): number =>
  Math.min(59_940, Math.max(STEP, minutes + steps * STEP));

export const pendingFor = (queue: readonly Waiting[], pcId: string): Waiting[] =>
  queue.filter((e) => e.pcId === pcId);

export const waitingOn = (queue: readonly Waiting[], pcId: string, taskId: string): Waiting | undefined =>
  queue.find((e) => e.pcId === pcId && e.taskId === taskId);

/**
 * Puts an entry in the queue. A task has at most one waiting: writing it again replaces it, and
 * keeps what the first one started from, so that a change made on the PC is still noticed.
 */
export function enqueue(
  queue: readonly Waiting[],
  input: {
    pcId: string;
    taskId: string;
    title: string;
    note: string;
    minutes: number;
    task: Pick<BundleTask, "note" | "left">;
    lang: "fr" | "en";
    now: number;
    random: number;
  },
): Waiting[] {
  const previous = waitingOn(queue, input.pcId, input.taskId);
  const at = new Date(input.now);
  const pad = (n: number) => String(n).padStart(2, "0");
  const entry: Waiting = {
    id: `${Math.round(input.now)}.${Math.floor(input.random * 1_000_000)}`,
    pcId: input.pcId,
    taskId: input.taskId,
    title: input.title.slice(0, 300),
    note: input.note.trim().slice(0, NOTE_LIMIT),
    minutes: input.minutes,
    madeAt: Math.round(input.now),
    day: `${at.getFullYear()}-${pad(at.getMonth() + 1)}-${pad(at.getDate())}`,
    time: `${pad(at.getHours())}:${pad(at.getMinutes())}`,
    lang: input.lang,
    base: previous?.base ?? { note: input.task.note, minutes: input.task.left },
  };
  return [...queue.filter((e) => e !== previous), entry];
}

export interface SendDeps {
  pairing: Pick<Pairing, "pcId" | "device" | "key" | "hosts" | "port">;
  queue: () => readonly Waiting[];
  /** The PC has it: it can leave the queue. */
  sent: (id: string) => Promise<void>;
  fetch: (
    url: string,
    init: { method: string; headers: Record<string, string>; body: string; signal?: AbortSignal },
  ) => Promise<{ status: number; json: () => Promise<unknown> }>;
  now: () => number;
  randomBytes: (n: number) => Uint8Array;
  timeoutMs?: number;
}

/**
 * Sends what waits for this PC, one entry at a time, oldest first. Anything but the PC's own proof
 * (an older Atlas OS, its light standby, no answer) leaves the entry for the next sync.
 */
export async function sendWaiting(deps: SendDeps): Promise<number> {
  const { pairing } = deps;
  let count = 0;
  for (const entry of pendingFor(deps.queue(), pairing.pcId)) {
    const nonce = toBase64url(deps.randomBytes(16));
    const request = unfinishedRequest(pairing, entry, deps.now(), nonce, deps.randomBytes(12));
    const ctl = new AbortController();
    const timer = setTimeout(() => ctl.abort(), deps.timeoutMs ?? 8000);
    let ids: string[] | null = null;
    try {
      const res = await deps.fetch(`http://${pairing.hosts[0]}:${pairing.port}/phone/v1/unfinished`, {
        method: "POST",
        ...request,
        signal: ctl.signal,
      });
      if (res.status === 200) ids = acknowledged(await res.json(), pairing.key, nonce);
    } catch {
      break;
    } finally {
      clearTimeout(timer);
    }
    if (!ids?.includes(entry.id)) continue;
    await deps.sent(entry.id);
    count++;
  }
  return count;
}
