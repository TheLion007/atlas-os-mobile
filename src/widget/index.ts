import { requireOptionalNativeModule } from "expo";
import type { DayEntry } from "../day/core";
import { phoneLanguage } from "../i18n";
import type { Copy, SyncStatus } from "../sync/core";
import { widgetSnapshot } from "./snapshot";

interface Native {
  update(json: string | null): Promise<void>;
  canPin(): boolean;
  pin(kind: string): Promise<boolean>;
  /** Pieces of work timed by the Stopwatch widget since the last call, as JSON; they are handed over once. */
  takeSessions(): Promise<string>;
}

const native = requireOptionalNativeModule<Native>("AtlasWidgets");

type Timed = { day: string; minutes: number }[];
let last: { copy: Copy | null; status: SyncStatus | null; entries: readonly DayEntry[]; sessions: Timed } = { copy: null, status: null, entries: [], sessions: [] };

/**
 * Hands the widgets the plan on screen and the day as "Today" shows it; null when there is none
 * (not paired). Never throws.
 */
export async function updateWidgets(copy: Copy | null, status: SyncStatus | null, entries: readonly DayEntry[] = last.entries, sessions: Timed = last.sessions): Promise<void> {
  last = { copy, status, entries, sessions };
  try {
    await native?.update(
      copy ? JSON.stringify(widgetSnapshot(copy.bundle, copy.syncedAt, status, phoneLanguage(), { entries })) : null,
    );
  } catch {
    // A widget that cannot be redrawn keeps what it shows; the app goes on.
  }
}

/** A task was ticked or taken back: the widgets show it at once, not at the next sync. */
export const refreshWidgets = (entries: readonly DayEntry[]): Promise<void> => updateWidgets(last.copy, last.status, entries);

/** Work was timed in the app: the week's total in the widgets follows. */
export const refreshWidgetTime = (sessions: Timed): Promise<void> => updateWidgets(last.copy, last.status, last.entries, sessions);

export interface ChronoSession {
  startedAt: number;
  endedAt: number;
  minutes: number;
  task: string | null;
  projectId: string | null;
}

/** What the Stopwatch widget timed while the app was closed. */
export async function takeChronoSessions(): Promise<ChronoSession[]> {
  try {
    const list = JSON.parse((await native?.takeSessions()) ?? "[]") as unknown;
    return Array.isArray(list) ? (list as ChronoSession[]) : [];
  } catch {
    return [];
  }
}

export const canPinWidgets = (): boolean => native?.canPin() ?? false;
export type WidgetKind = "next" | "today" | "done" | "chrono" | "progress" | "assistant" | "resume" | "week" | "worked" | "sync" | "due" | "streak" | "month" | "shortcuts";
export const pinWidget = (kind: WidgetKind): void => void native?.pin(kind).catch(() => {});
