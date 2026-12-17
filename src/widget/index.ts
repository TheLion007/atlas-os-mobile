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

let last: { copy: Copy | null; status: SyncStatus | null } = { copy: null, status: null };

/**
 * Hands the widgets the plan on screen and the day as "Today" shows it; null when there is none
 * (not paired). Never throws.
 */
export async function updateWidgets(copy: Copy | null, status: SyncStatus | null, entries: readonly DayEntry[] = []): Promise<void> {
  last = { copy, status };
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
export type WidgetKind = "next" | "today" | "done" | "chrono" | "progress";
export const pinWidget = (kind: WidgetKind): void => void native?.pin(kind).catch(() => {});
