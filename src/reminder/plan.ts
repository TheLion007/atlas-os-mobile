import { dayKey, duration, type Lang } from "../plan/format.ts";
import type { Bundle } from "../protocol/bundle.ts";

/** Which notifications the morning reminder needs (design 1g). Pure. */
export const DEFAULT_TIME = 7 * 60 + 30;
export const STEP = 5;
/** How many days ahead are scheduled: each sync, and each opening of the app, moves them on. */
export const DAYS_AHEAD = 7;

export const stepTime = (minutes: number, steps: number): number => (((minutes + steps * STEP) % 1440) + 1440) % 1440;

export const clock = (minutes: number): string =>
  `${String(Math.floor(minutes / 60)).padStart(2, "0")}:${String(minutes % 60).padStart(2, "0")}`;

export interface Reminder {
  id: string;
  at: Date;
  title: string;
  body: string;
}

const WORDS = {
  fr: { title: "Ton plan du jour", late: "en retard", part: "partie" },
  en: { title: "Your plan for today", late: "late", part: "part" },
};

/** One per coming day that has work planned; a day with nothing planned stays quiet. */
export function reminders(bundle: Bundle, now: number, minutes: number, lang: Lang): Reminder[] {
  const w = WORDS[lang];
  const today = new Date(now);
  const out: Reminder[] = [];
  for (let k = 0; k < DAYS_AHEAD; k++) {
    // Built from the calendar, so that a change of clocks keeps the chosen hour.
    const at = new Date(today.getFullYear(), today.getMonth(), today.getDate() + k, Math.floor(minutes / 60), minutes % 60);
    if (at.getTime() <= now) continue;
    const key = dayKey(at);
    const day = bundle.days.find((d) => d.day === key);
    if (!day || day.blocks.length === 0) continue;
    out.push({
      id: `plan-${key}`,
      at,
      title: `${w.title} · ${duration(day.blocks.reduce((n, b) => n + b.minutes, 0))}`,
      body: day.blocks
        .map((b) => {
          const part = b.part > 1 ? ` · ${w.part} ${b.part}` : "";
          const late = b.reason === "overdue" ? ` · ${w.late}` : "";
          return `${b.start} ${b.title}${part}${late}`;
        })
        .join("\n"),
    });
  }
  return out;
}
