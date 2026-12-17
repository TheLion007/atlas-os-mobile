/**
 * What the Timer tab keeps: the PC's timer and stopwatch, the task being timed and the sessions
 * done on this phone. Pure: every change is a function of the state and the time.
 */
import * as sw from "./stopwatch.ts";
import * as timer from "./timer.ts";

export interface Session extends timer.FocusSession {
  /** The PC has it. */
  sent: boolean;
}

export interface Target {
  projectId: string | null;
  task: string | null;
}

export interface Work extends Target {
  mode: "timer" | "stopwatch";
  timer: timer.TimerState;
  stopwatch: sw.StopwatchState;
  settings: sw.StopwatchSettings;
  sessions: Session[];
}

const KEEP = 600;

export const initialWork = (): Work => ({
  mode: "timer",
  timer: timer.initialTimer(25),
  stopwatch: sw.initialStopwatch(),
  settings: sw.DEFAULT_SETTINGS,
  projectId: null,
  task: null,
  sessions: [],
});

export const busy = (w: Work): boolean =>
  w.timer.running || w.timer.mode === "break" || w.stopwatch.phase !== "idle";

const pad = (n: number) => String(n).padStart(2, "0");
const hhmm = (d: Date) => `${pad(d.getHours())}:${pad(d.getMinutes())}`;

/** Adds a finished piece of work; `random` (0 to 1) makes its id unlike any other. */
function record(w: Work, done: { startedAt: number; endedAt: number; minutes: number }, random: number): Work {
  const from = new Date(done.startedAt);
  const to = new Date(done.endedAt);
  const session: Session = {
    id: `${Math.round(done.endedAt)}.${Math.floor(random * 1_000_000)}`,
    day: `${to.getFullYear()}-${pad(to.getMonth() + 1)}-${pad(to.getDate())}`,
    from: hhmm(from),
    to: hhmm(to),
    projectId: w.projectId,
    task: w.task,
    minutes: Math.min(1440, done.minutes),
    sent: false,
  };
  return { ...w, sessions: [...w.sessions, session].slice(-KEEP) };
}

/**
 * Brings the state up to `now`. A countdown that ran out while the app was closed ended then,
 * not now; a stopwatch takes its breaks when they fell due.
 */
export function advance(w: Work, now: number, random: number): Work {
  let next = w;
  for (let i = 0; i < 2; i++) {
    const t = next.timer;
    if (!t.running || t.endsAt === null || now < t.endsAt) break;
    const r = timer.tick(t, t.endsAt);
    next = { ...next, timer: r.state };
    if (r.done?.kind === "focus") next = record(next, r.done, random);
  }
  const s = sw.tick(next.stopwatch, now, next.settings).state;
  return s === next.stopwatch ? next : { ...next, stopwatch: s };
}

export function toggle(w: Work, now: number): Work {
  if (w.mode === "timer") {
    if (w.timer.mode === "break") return w;
    return { ...w, timer: w.timer.running ? timer.pause(w.timer, now) : timer.start(w.timer, now) };
  }
  const s = w.stopwatch;
  const next =
    s.phase === "idle"
      ? sw.start(s, now, w.settings)
      : s.phase === "working"
        ? sw.pause(s, now)
        : s.phase === "paused"
          ? sw.resume(s, now)
          : sw.skipBreak(s, now, w.settings).state;
  return { ...w, stopwatch: next };
}

/** Ends the session now and keeps what was worked. */
export function finish(w: Work, now: number, random: number): Work {
  if (w.mode === "timer") {
    const r = timer.finishNow(w.timer, now);
    const next = { ...w, timer: r.state };
    return r.done?.kind === "focus" ? record(next, r.done, random) : next;
  }
  const r = sw.stop(w.stopwatch, now);
  const next = { ...w, stopwatch: r.state };
  return r.done ? record(next, r.done, random) : next;
}

export const reset = (w: Work): Work => ({ ...w, timer: timer.reset(w.timer) });
export const postpone = (w: Work, now: number): Work => ({ ...w, stopwatch: sw.postponeBreak(w.stopwatch, now).state });
export const setMinutes = (w: Work, minutes: number): Work => ({ ...w, timer: timer.setMinutes(w.timer, minutes) });
export const setMode = (w: Work, mode: Work["mode"]): Work => (busy(w) ? w : { ...w, mode });
export const setTarget = (w: Work, target: Target): Work => (busy(w) ? w : { ...w, ...target });

export function setAutoBreaks(w: Work, auto: boolean, now: number): Work {
  const settings = sw.cleanSettings({ ...w.settings, auto });
  return { ...w, settings, stopwatch: sw.applySettings(w.stopwatch, now, settings) };
}

/** A piece of work timed by the Stopwatch widget: it joins the history like any other, once. */
export function importSessions(
  w: Work,
  list: readonly { startedAt: number; endedAt: number; minutes: number; task: string | null; projectId: string | null }[],
): Work {
  const known = new Set(w.sessions.map((s) => s.id));
  const added: Session[] = [];
  for (const c of list) {
    const id = `widget.${Math.round(c.startedAt)}`;
    if (known.has(id) || c.minutes < 1) continue;
    const from = new Date(c.startedAt);
    const to = new Date(c.endedAt);
    added.push({
      id,
      day: `${to.getFullYear()}-${pad(to.getMonth() + 1)}-${pad(to.getDate())}`,
      from: hhmm(from),
      to: hhmm(to),
      projectId: c.projectId,
      task: c.task,
      minutes: Math.min(1440, Math.round(c.minutes)),
      sent: false,
    });
  }
  return added.length ? { ...w, sessions: [...w.sessions, ...added].slice(-KEEP) } : w;
}

export const markSent = (w: Work, ids: string[]): Work => {
  const sent = new Set(ids);
  return { ...w, sessions: w.sessions.map((s) => (sent.has(s.id) ? { ...s, sent: true } : s)) };
};

/** The next moment worth telling the person about while the app is closed. */
export function nextAlert(w: Work): { at: number; kind: "focusEnd" | "breakEnd" | "breakDue" } | null {
  const t = w.timer;
  if (t.running && t.endsAt !== null) return { at: t.endsAt, kind: t.mode === "focus" ? "focusEnd" : "breakEnd" };
  const s = w.stopwatch;
  if (s.phase === "resting" && s.restEndsAt !== null) return { at: s.restEndsAt, kind: "breakEnd" };
  if (s.phase === "working" && s.segmentStart !== null && s.dueAtMs !== null)
    return { at: s.segmentStart + (s.dueAtMs - s.workedMs), kind: "breakDue" };
  return null;
}

/** "24:59", or "1:02:03" from an hour on. */
export function clockText(ms: number): string {
  const s = Math.max(0, Math.floor(ms / 1000));
  const h = Math.floor(s / 3600);
  const m = pad(Math.floor((s % 3600) / 60));
  return h ? `${h}:${m}:${pad(s % 60)}` : `${m}:${pad(s % 60)}`;
}

/** The sessions by day, newest first, each day with its total. */
export function history(sessions: Session[]): { day: string; minutes: number; sessions: Session[] }[] {
  const days = new Map<string, Session[]>();
  for (const s of [...sessions].sort((a, b) => Number(b.id) - Number(a.id)))
    days.set(s.day, [...(days.get(s.day) ?? []), s]);
  return [...days]
    .sort(([a], [b]) => (a < b ? 1 : -1))
    .map(([day, list]) => ({ day, sessions: list, minutes: list.reduce((n, s) => n + s.minutes, 0) }));
}
