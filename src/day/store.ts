import * as Crypto from "expo-crypto";
import { File, Paths } from "expo-file-system";
import { useSyncExternalStore } from "react";
import { phoneLanguage } from "../i18n";
import { dayKey } from "../plan/format";
import type { Pairing } from "../protocol/pairing";
import { refreshWidgets } from "../widget";
import { entryFor, prune, record, sendDone, type DayEntry, type DayRow } from "./core";

/**
 * What the phone remembers of the day: tasks validated, left unfinished, or pulled from the plan.
 * It lives in the app's private storage and survives airplane mode, the app being closed and the
 * phone restarting. A done entry leaves only on the PC's proof. Locked projects never get here:
 * the PC leaves them out of the plan this is built from.
 */
const file = () => new File(Paths.document, "day-v1.json");
const draft = () => new File(Paths.document, "day-v1.tmp");
/** A task ticked by mistake can be taken back this long before it is sent. */
export const UNDO_MS = 6_000;

let log: DayEntry[] = [];
const listeners = new Set<() => void>();
const set = (next: DayEntry[]) => {
  log = next;
  listeners.forEach((l) => l());
  void refreshWidgets(next);
};

export const currentDayLog = (): DayEntry[] => log;

async function read(f: File): Promise<DayEntry[] | null> {
  try {
    if (!f.exists) return null;
    const value = JSON.parse(await f.text()) as unknown;
    return Array.isArray(value) ? (value as DayEntry[]) : null;
  } catch {
    return null;
  }
}

let loading: Promise<void> | null = null;
export function loadDay(): Promise<void> {
  loading ??= (async () => set((await read(file())) ?? (await read(draft())) ?? []))();
  return loading;
}

let writing: Promise<unknown> = Promise.resolve();
/** Writes aside first, then takes the place of the file: never a half-written log. */
function change(next: (l: DayEntry[]) => DayEntry[]): Promise<void> {
  const done = writing.then(async () => {
    await loadDay();
    const value = prune(next(log), dayKey(new Date()));
    const f = draft();
    if (!f.exists) f.create();
    await f.write(JSON.stringify(value));
    f.moveSync(file(), { overwrite: true });
    set(value);
  });
  writing = done.catch(() => {});
  return done;
}

export function useDayLog(): DayEntry[] {
  void loadDay();
  return useSyncExternalStore(
    (l) => {
      listeners.add(l);
      return () => void listeners.delete(l);
    },
    () => log,
  );
}

const random = () => Crypto.getRandomBytes(4).reduce((n, b) => n * 256 + b, 0) / 2 ** 32;
type Fields = Pick<DayRow, "taskId" | "title" | "projectId" | "start" | "minutes" | "intensity">;
const fields = (r: Fields): Fields => ({ taskId: r.taskId, title: r.title, projectId: r.projectId, start: r.start, minutes: r.minutes, intensity: r.intensity });

/** "Done". Rejects if the phone could not write it down. Returns the entry's id (to undo it). */
export async function markDone(pcId: string, row: Fields, worked: number, day: string): Promise<string> {
  const entry = entryFor("done", fields(row), { pcId, day, worked, now: Date.now(), random: random() });
  await change((l) => record(l, entry));
  return entry.id;
}

/** "Not finished": the day keeps the task, with its note and what is left. */
export function markResume(pcId: string, row: Fields, input: { note: string; left: number; worked: number; day: string }): Promise<void> {
  const entry = entryFor("resume", fields(row), { pcId, day: input.day, worked: input.worked, note: input.note.trim(), left: input.left, now: Date.now(), random: random() });
  return change((l) => record(l, entry));
}

/** "J'en veux plus". */
export function pullTask(pcId: string, row: Fields, day: string): Promise<void> {
  const entry = entryFor("pulled", fields(row), { pcId, day, now: Date.now(), random: random() });
  return change((l) => record(l, entry));
}

/** Takes back a "done" that was not sent yet. Returns false if it was too late. */
export async function undoDone(id: string): Promise<boolean> {
  await loadDay();
  const e = log.find((x) => x.id === id);
  if (!e || e.sent) return false;
  await change((l) => l.filter((x) => x.id !== id));
  return true;
}

/** Hands the PC what waits for it, after a sync that reached it. Returns how many it took. */
export async function sendDoneEntries(pairing: Pairing): Promise<number> {
  await loadDay();
  return sendDone({
    pairing,
    // An entry just ticked can still be undone: it waits for the next sync.
    log: () => log.filter((e) => Date.now() - e.madeAt > UNDO_MS),
    sent: (id) => change((l) => l.map((e) => (e.id === id ? { ...e, sent: true } : e))),
    fetch: (url, init) => fetch(url, init),
    now: Date.now,
    randomBytes: (n) => Crypto.getRandomBytes(n),
    lang: phoneLanguage(),
  });
}

/** Unpairing erases them with the rest. */
export async function forgetDay(): Promise<void> {
  await change(() => []);
}
