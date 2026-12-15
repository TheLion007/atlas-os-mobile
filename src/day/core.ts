/**
 * The day on the "Today" screen: planned tasks, finished ones and tasks to pick up again, in one
 * list. Pure.
 */
import { dayOfPlan } from "../plan/format.ts";
import type { Block, Bundle, Intensity } from "../protocol/bundle.ts";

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

export function composeDay(bundle: Bundle, today: string, _entries: readonly DayEntry[]): DayView {
  const blocks = dayOfPlan(bundle, today)?.blocks ?? [];
  const rows: DayRow[] = blocks.map((b) => ({
    state: "todo",
    taskId: b.taskId,
    title: b.title,
    projectId: b.projectId,
    start: b.start,
    minutes: b.minutes,
    worked: 0,
    intensity: b.intensity ?? null,
    block: b,
    note: b.note ?? "",
    left: null,
  }));
  return { rows, done: 0, total: rows.length, percent: 0, end: null };
}
