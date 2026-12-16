/**
 * The plan as the PC sends it (`atlas-phone-bundle/1`, Atlas OS's docs/PHONE-BUNDLE.md). Locked
 * projects are never in it: the PC leaves them out before sealing. Unknown fields are ignored.
 */

export type Reason = "overdue" | "due" | "deadline" | "priority";

export interface Block {
  taskId: string;
  title: string;
  projectId: string | null;
  start: string;
  minutes: number;
  part: number;
  due: string | null;
  reason: Reason;
  late: boolean;
  /** Atlas OS 1.5.5 and newer. "light" or "heavy"; absent for a medium task. */
  intensity?: "light" | "heavy";
  /** Atlas OS 1.5.5 and newer: left unfinished, being picked up again, with its note if any. */
  resume?: boolean;
  note?: string;
}

export type Intensity = "light" | "medium" | "heavy";

/**
 * Atlas OS 1.5.6 and newer, by task id, for the planned tasks: what "Not finished" starts from. Its
 * presence in the plan is also how the app knows the PC can receive it.
 */
export interface BundleTask {
  intensity: Intensity;
  /** First estimate, and what was declared left if it was left unfinished before (minutes). */
  effort: number;
  left: number | null;
  note: string;
  /** The day the task was created. */
  since: string;
  /** Time already measured on it: [session id, minutes]. */
  sessions: [string, number][];
}

/**
 * Atlas OS 1.6.0 and newer: a task finished today, on the PC or from a phone. The plan no longer
 * holds it; this is what keeps it in the day. The list being there (even empty) is also how the app
 * knows the PC can receive "Done".
 */
export interface BundleDone {
  taskId: string;
  title: string;
  projectId: string | null;
  intensity: Intensity;
  /** Planned minutes, and the minutes timed on it today. */
  minutes: number;
  worked: number;
  /** ISO, UTC. */
  at: string;
}

export interface Day {
  day: string;
  capacity: number;
  minutes: number;
  blocks: Block[];
}

export interface Bundle {
  format: "atlas-phone-bundle/1";
  generatedAt: string;
  today: string;
  from: string;
  to: string;
  settings: { dailyMinutes: number; dayStart: string; workDays: number[] };
  projects: { id: string; title: string; color: string }[];
  days: Day[];
  tasks?: Record<string, BundleTask>;
  /** Tasks finished on `today`; absent from a PC older than 1.6.0. */
  done?: BundleDone[];
  items: {
    id: string;
    kind: "due" | "reminder";
    title: string;
    day: string;
    time: string | null;
    projectId: string | null;
  }[];
  /** Tasks that do not fit between `from` and `to`. Absent when all fit, or from an older PC. */
  unscheduled?: { taskId: string; title: string; projectId: string | null; minutesLeft: number }[];
}

const DAY = /^\d{4}-\d{2}-\d{2}$/;
const HHMM = /^\d{2}:\d{2}$/;
type Rec = Record<string, unknown>;
const isRec = (v: unknown): v is Rec => typeof v === "object" && v !== null;
const all = (v: unknown, ok: (x: Rec) => boolean): boolean =>
  Array.isArray(v) && v.every((x) => isRec(x) && ok(x));

/** What the screens rely on; anything else of another shape is refused whole. */
export function isBundle(v: unknown): v is Bundle {
  if (!isRec(v) || v.format !== "atlas-phone-bundle/1") return false;
  if (typeof v.generatedAt !== "string" || Number.isNaN(Date.parse(v.generatedAt))) return false;
  if (![v.today, v.from, v.to].every((d) => typeof d === "string" && DAY.test(d))) return false;
  const tasksOk =
    v.tasks === undefined ||
    (isRec(v.tasks) &&
      Object.values(v.tasks).every(
        (t) =>
          isRec(t) &&
          typeof t.effort === "number" &&
          typeof t.note === "string" &&
          typeof t.since === "string" &&
          Array.isArray(t.sessions),
      ));
  const doneOk =
    v.done === undefined ||
    all(
      v.done,
      (d) =>
        typeof d.taskId === "string" &&
        typeof d.title === "string" &&
        typeof d.minutes === "number" &&
        typeof d.worked === "number" &&
        typeof d.at === "string",
    );
  return (
    tasksOk &&
    doneOk &&
    isRec(v.settings) &&
    (v.unscheduled === undefined ||
      all(v.unscheduled, (u) => typeof u.taskId === "string" && typeof u.title === "string" && typeof u.minutesLeft === "number")) &&
    all(v.projects, (p) => typeof p.id === "string" && typeof p.title === "string" && /^#[0-9a-f]{6}$/i.test(String(p.color))) &&
    all(v.items, (i) => typeof i.id === "string" && typeof i.title === "string" && DAY.test(String(i.day))) &&
    all(
      v.days,
      (d) =>
        DAY.test(String(d.day)) &&
        typeof d.minutes === "number" &&
        all(
          d.blocks,
          (b) => typeof b.taskId === "string" && typeof b.title === "string" && HHMM.test(String(b.start)) && typeof b.minutes === "number" && b.minutes > 0,
        ),
    )
  );
}
