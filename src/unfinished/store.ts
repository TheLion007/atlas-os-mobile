import * as Crypto from "expo-crypto";
import { File, Paths } from "expo-file-system";
import { useSyncExternalStore } from "react";
import type { Pairing } from "../protocol/pairing";
import { enqueue, sendWaiting, type Waiting } from "./core";

export { pendingFor, waitingOn } from "./core";

/**
 * The "Not finished" entries not sent yet, in the app's private storage: they survive airplane mode,
 * the app being closed and the phone restarting. Each leaves only on the PC's proof.
 */
const file = () => new File(Paths.document, "unfinished-v1.json");
const draft = () => new File(Paths.document, "unfinished-v1.tmp");

let queue: Waiting[] = [];
const listeners = new Set<() => void>();
const set = (next: Waiting[]) => {
  queue = next;
  listeners.forEach((l) => l());
};

async function read(f: File): Promise<Waiting[] | null> {
  try {
    if (!f.exists) return null;
    const value = JSON.parse(await f.text()) as unknown;
    return Array.isArray(value) ? (value as Waiting[]) : null;
  } catch {
    return null;
  }
}

let loading: Promise<void> | null = null;
export function loadUnfinished(): Promise<void> {
  // The draft is only read if the app was stopped between writing it and putting it in place.
  loading ??= (async () => set((await read(file())) ?? (await read(draft())) ?? []))();
  return loading;
}

let writing: Promise<unknown> = Promise.resolve();
/** Writes aside first, then takes the place of the file: never a half-written queue. */
function change(next: (q: Waiting[]) => Waiting[]): Promise<void> {
  const done = writing.then(async () => {
    await loadUnfinished();
    const value = next(queue);
    const f = draft();
    if (!f.exists) f.create();
    await f.write(JSON.stringify(value));
    f.moveSync(file(), { overwrite: true });
    set(value);
  });
  writing = done.catch(() => {});
  return done;
}

export function useUnfinished(): Waiting[] {
  void loadUnfinished();
  return useSyncExternalStore(
    (l) => {
      listeners.add(l);
      return () => void listeners.delete(l);
    },
    () => queue,
  );
}

/** Rejects if the phone could not write it down. */
export function markUnfinished(input: Omit<Parameters<typeof enqueue>[1], "now" | "random">): Promise<void> {
  const random = Crypto.getRandomBytes(4).reduce((n, b) => n * 256 + b, 0) / 2 ** 32;
  return change((q) => enqueue(q, { ...input, now: Date.now(), random }));
}

/** Hands the PC what waits for it, after a sync that reached it. Returns how many it took. */
export async function sendUnfinished(pairing: Pairing): Promise<number> {
  await loadUnfinished();
  return sendWaiting({
    pairing,
    queue: () => queue,
    sent: (id) => change((q) => q.filter((e) => e.id !== id)),
    fetch: (url, init) => fetch(url, init),
    now: Date.now,
    randomBytes: (n) => Crypto.getRandomBytes(n),
  });
}

/** Unpairing erases them with the rest (the confirmation says so). */
export async function forgetUnfinished(): Promise<void> {
  await change(() => []);
}
