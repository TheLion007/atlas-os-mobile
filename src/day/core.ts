/**
 * The day on the "Today" screen: planned tasks, finished ones and tasks to pick up again, in one
 * list. Pure.
 */
import { dayOfPlan, toMinutes } from "../plan/format.ts";
import type { Block, Bundle, Intensity } from "../protocol/bundle.ts";
import { toBase64url } from "../protocol/bytes.ts";
import { doneRequest } from "../protocol/done.ts";
import type { Pairing } from "../protocol/pairing.ts";
import { acknowledged } from "../protocol/sessions.ts";

export type RowState = "todo" | "done" | "resume";

export interface DayRow {
  state: RowState;
  taskId: string;
  title: string;
  projectId: string | null;
  start: string | null;
  minutes: number;
  worked: number;
  intensity: Intensity | null;
  block: Block | null;
  note: string;
  left: number | null;
}

export interface DayView {
  rows: DayRow[];
  done: number;
  total: number;
  percent: number;
  /** Planned minutes of the day, and of what is done (a task cut in blocks counts once, whole). */
  minutes: number;
  doneMinutes: number;
  end: "finished" | "closed" | null;
}

/** What the phone remembers of a task it validated or left unfinished, or pulled from the plan. */
export interface DayEntry {
  id: string;
  pcId: string;
  day: string;
  kind: "done" | "resume" | "pulled";
  taskId: string;
  title: string;
  projectId: string | null;
  start: string | null;
  minutes: number;
  worked: number;
  intensity: Intensity | null;
  note: string;
  left: number | null;
  madeAt: number;
  /** "done" only: the PC has it. */
  sent: boolean;
}

/** Finished tasks the PC did not time come first; a task pulled in last comes after the day. */
const SLOT = (row: DayRow): number => (row.start !== null ? toMinutes(row.start) : row.state === "done" ? -1 : 10_000);

/** A block is a "hard" one when the PC put it there for a date, not to fill the hours. */
const hard = (b: Block, today: string): boolean => b.reason === "overdue" || b.reason === "due" || b.due === today;

/**
 * What "Today" shows.
 *
 * The PC plans only what is still to do, so when a task is finished it is no longer in the plan and
 * the PC plans another to fill the hour. Here a finished task keeps its place: it comes from the
 * PC's own list of today's finished tasks (`bundle.done`) and from what this phone validated, and
 * its minutes count in the day. A task is only added to the day if there is room left after them,
 * unless its date is what put it there. Tasks "to pick up again" stay in the day (and in its total)
 * but are never counted as done.
 */
export function composeDay(bundle: Bundle, today: string, entries: readonly DayEntry[]): DayView {
  const day = dayOfPlan(bundle, today);
  const mine = entries.filter((e) => e.day === today);
  const rows = new Map<string, DayRow>();

  const base = (b: Block): DayRow => ({
    state: "todo",
    taskId: b.taskId,
    title: b.title,
    projectId: b.projectId,
    start: b.start,
    minutes: b.minutes,
    worked: 0,
    intensity: bundle.tasks?.[b.taskId]?.intensity ?? b.intensity ?? null,
    block: b,
    note: b.note ?? "",
    left: null,
  });

  // Finished: the PC's list, then this phone's (it may be more recent, and has the start).
  for (const d of bundle.done ?? [])
    rows.set(d.taskId, {
      state: "done", taskId: d.taskId, title: d.title, projectId: d.projectId, start: null, minutes: d.minutes,
      worked: d.worked, intensity: d.intensity, block: null, note: "", left: null,
    });
  for (const e of mine.filter((x) => x.kind === "done")) {
    const known = rows.get(e.taskId);
    rows.set(e.taskId, {
      state: "done", taskId: e.taskId, title: e.title, projectId: e.projectId, start: e.start ?? known?.start ?? null,
      minutes: known?.minutes ?? e.minutes, worked: Math.max(e.worked, known?.worked ?? 0),
      intensity: e.intensity ?? known?.intensity ?? null, block: null, note: "", left: null,
    });
  }
  // To pick up again: kept in the day and in its total, never counted as done.
  for (const e of mine.filter((x) => x.kind === "resume" && !rows.has(x.taskId)))
    rows.set(e.taskId, {
      state: "resume", taskId: e.taskId, title: e.title, projectId: e.projectId, start: e.start, minutes: e.minutes,
      worked: e.worked, intensity: e.intensity, block: null, note: e.note, left: e.left,
    });

  const closed = [...rows.values()];
  let used = closed.reduce((n, r) => n + r.minutes, 0);
  const capacity = day?.capacity ?? bundle.settings.dailyMinutes;
  // Without anything finished the PC's plan is the day, whatever it holds.
  const full = closed.length > 0;

  const planned = [...(day?.blocks ?? [])].sort((a, b) => toMinutes(a.start) - toMinutes(b.start));
  const seen = new Set<string>();
  // The blocks of one task (parts, a task cut by a free hour) stay together or go together: the room
  // is judged on the whole task.
  const whole = new Map<string, number>();
  for (const b of planned) whole.set(b.taskId, (whole.get(b.taskId) ?? 0) + b.minutes);
  for (const b of planned) {
    if (rows.has(b.taskId)) continue;
    if (!seen.has(b.taskId) && full && !hard(b, today) && used + (whole.get(b.taskId) ?? b.minutes) > capacity) {
      seen.add(`skip:${b.taskId}`);
      continue;
    }
    if (seen.has(`skip:${b.taskId}`)) continue;
    seen.add(b.taskId);
    used += b.minutes;
    rows.set(`${b.taskId}@${b.start}`, base(b));
  }
  // Pulled with "J'en veux plus": kept as long as the day lasts.
  for (const e of mine.filter((x) => x.kind === "pulled")) {
    if ([...rows.values()].some((r) => r.taskId === e.taskId)) continue;
    rows.set(e.taskId, {
      state: "todo", taskId: e.taskId, title: e.title, projectId: e.projectId, start: e.start, minutes: e.minutes,
      worked: 0, intensity: e.intensity, block: null, note: e.note, left: null,
    });
  }

  const list = [...rows.values()].sort((a, b) => SLOT(a) - SLOT(b));
  // A task counts once, with the minutes of all its blocks.
  const counted = new Map<string, DayRow>();
  const sum = new Map<string, number>();
  for (const r of list) {
    if (!counted.has(r.taskId)) counted.set(r.taskId, r);
    sum.set(r.taskId, (sum.get(r.taskId) ?? 0) + r.minutes);
  }
  const counts = [...counted.values()];
  const done = counts.filter((r) => r.state === "done");
  const minutes = counts.reduce((n, r) => n + (sum.get(r.taskId) ?? r.minutes), 0);
  const doneMinutes = done.reduce((n, r) => n + (sum.get(r.taskId) ?? r.minutes), 0);
  const todo = counts.filter((r) => r.state === "todo").length;
  const resumed = list.some((r) => r.state === "resume");
  return {
    rows: list,
    done: done.length,
    total: counts.length,
    percent: minutes ? Math.round((doneMinutes * 100) / minutes) : 0,
    minutes,
    doneMinutes,
    end: todo === 0 && (done.length > 0 || resumed) ? (resumed ? "closed" : "finished") : null,
  };
}

/** The PC can receive "Done" (Atlas OS 1.6.0 and newer): its bundle carries the day's done list. */
export const doneSupported = (bundle: Pick<Bundle, "done">): boolean => Array.isArray(bundle.done);

/** Minutes timed today on a task, from this phone's sessions. */
export function workedToday(
  sessions: readonly { day: string; task: string | null; projectId: string | null; minutes: number }[],
  about: { title: string; projectId: string | null },
  day: string,
): number {
  return sessions
    .filter((s) => s.day === day && s.task === about.title && s.projectId === about.projectId)
    .reduce((n, s) => n + s.minutes, 0);
}

const pad = (n: number) => String(n).padStart(2, "0");
const clock = (ms: number) => {
  const d = new Date(ms);
  return { day: `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`, time: `${pad(d.getHours())}:${pad(d.getMinutes())}` };
};

/** What "Done" and "Not finished" remember of a row (the other fields come from the row). */
export function entryFor(
  kind: DayEntry["kind"],
  row: Pick<DayRow, "taskId" | "title" | "projectId" | "start" | "minutes" | "intensity">,
  more: { pcId: string; day: string; worked?: number; note?: string; left?: number | null; now: number; random: number },
): DayEntry {
  return {
    id: `${Math.round(more.now)}.${Math.floor(more.random * 1_000_000)}`,
    pcId: more.pcId,
    day: more.day,
    kind,
    taskId: row.taskId,
    title: row.title.slice(0, 300),
    projectId: row.projectId,
    start: row.start,
    minutes: row.minutes,
    worked: more.worked ?? 0,
    intensity: row.intensity,
    note: more.note ?? "",
    left: more.left ?? null,
    madeAt: Math.round(more.now),
    sent: kind !== "done",
  };
}

/** A task only has one outcome a day: the last one replaces the one before it. */
export function record(log: readonly DayEntry[], entry: DayEntry): DayEntry[] {
  const kept = log.filter((e) => !(e.pcId === entry.pcId && e.taskId === entry.taskId && e.day === entry.day && e.kind !== "pulled"));
  return [...kept.filter((e) => !(e.kind === "pulled" && e.pcId === entry.pcId && e.taskId === entry.taskId)), entry];
}

/** Only the last few days are kept: what was done long ago is the PC's. */
export const prune = (log: readonly DayEntry[], today: string, keepDays = 3): DayEntry[] => {
  const limit = new Date(`${today}T12:00:00`);
  limit.setDate(limit.getDate() - keepDays);
  const cut = `${limit.getFullYear()}-${pad(limit.getMonth() + 1)}-${pad(limit.getDate())}`;
  return log.filter((e) => e.day >= cut || (e.kind === "done" && !e.sent));
};

/**
 * "J'en veux plus": the next task of the plan (today's left out for lack of room, then the coming days), or else a task
 * that did not fit, and not one already in the day.
 */
export function nextTask(bundle: Bundle, today: string, view: DayView): Pick<DayRow, "taskId" | "title" | "projectId" | "start" | "minutes" | "intensity"> | null {
  const taken = new Set(view.rows.map((r) => r.taskId));
  for (const d of bundle.days)
    if (d.day >= today)
      for (const b of [...d.blocks].sort((a, c) => toMinutes(a.start) - toMinutes(c.start)))
        if (!taken.has(b.taskId))
          return { taskId: b.taskId, title: b.title, projectId: b.projectId, start: null, minutes: b.minutes, intensity: bundle.tasks?.[b.taskId]?.intensity ?? b.intensity ?? null };
  const u = bundle.unscheduled?.find((x) => !taken.has(x.taskId));
  return u ? { taskId: u.taskId, title: u.title, projectId: u.projectId, start: null, minutes: Math.min(u.minutesLeft, 60), intensity: bundle.tasks?.[u.taskId]?.intensity ?? null } : null;
}

export interface SendDoneDeps {
  pairing: Pick<Pairing, "pcId" | "device" | "key" | "hosts" | "port">;
  log: () => readonly DayEntry[];
  /** The PC has it. */
  sent: (id: string) => Promise<void>;
  fetch: (url: string, init: { method: string; headers: Record<string, string>; body: string; signal?: AbortSignal }) => Promise<{ status: number; json: () => Promise<unknown> }>;
  now: () => number;
  randomBytes: (n: number) => Uint8Array;
  lang: "fr" | "en";
  timeoutMs?: number;
}

/** Sends what waits for this PC, one entry at a time, oldest first. Only the PC's proof counts. */
export async function sendDone(deps: SendDoneDeps): Promise<number> {
  const { pairing } = deps;
  let count = 0;
  const waiting = deps.log().filter((e) => e.kind === "done" && !e.sent && e.pcId === pairing.pcId).sort((a, b) => a.madeAt - b.madeAt);
  for (const e of waiting) {
    const at = clock(e.madeAt);
    const nonce = toBase64url(deps.randomBytes(16));
    const request = doneRequest(pairing, { id: e.id, taskId: e.taskId, title: e.title, madeAt: e.madeAt, day: at.day, time: at.time, lang: deps.lang }, deps.now(), nonce, deps.randomBytes(12));
    const ctl = new AbortController();
    const timer = setTimeout(() => ctl.abort(), deps.timeoutMs ?? 8000);
    let ids: string[] | null = null;
    try {
      const res = await deps.fetch(`http://${pairing.hosts[0]}:${pairing.port}/phone/v1/done`, { method: "POST", ...request, signal: ctl.signal });
      if (res.status === 200) ids = acknowledged(await res.json(), pairing.key, nonce);
    } catch {
      break;
    } finally {
      clearTimeout(timer);
    }
    if (!ids?.includes(e.id)) continue;
    await deps.sent(e.id);
    count++;
  }
  return count;
}

/** A row as the task sheet wants it: a block (a task picked up again has none of its own). */
export const blockOf = (row: DayRow): Block =>
  row.block ?? { taskId: row.taskId, title: row.title, projectId: row.projectId, start: row.start ?? "09:00", minutes: row.minutes, part: 1, due: null, reason: "priority", late: false, ...(row.intensity && row.intensity !== "medium" ? { intensity: row.intensity } : {}) };
