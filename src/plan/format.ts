import type { Block, Bundle, Day } from "../protocol/bundle.ts";

/** Words and figures of the plan, as the design writes them. Pure. */
export type Lang = "fr" | "en";

const pad = (n: number) => String(n).padStart(2, "0");
export const dayKey = (d: Date): string => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
const dateOf = (day: string): Date => {
  const [y, m, d] = day.split("-").map(Number);
  return new Date(y!, m! - 1, d!);
};

const WEEKDAYS = {
  fr: ["dimanche", "lundi", "mardi", "mercredi", "jeudi", "vendredi", "samedi"],
  en: ["Sunday", "Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday"],
};
const MONTHS = {
  fr: ["janvier", "février", "mars", "avril", "mai", "juin", "juillet", "août", "septembre", "octobre", "novembre", "décembre"],
  en: ["January", "February", "March", "April", "May", "June", "July", "August", "September", "October", "November", "December"],
};
const SHORT = {
  fr: ["janv.", "févr.", "mars", "avr.", "mai", "juin", "juil.", "août", "sept.", "oct.", "nov.", "déc."],
  en: ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"],
};

/** "mercredi 9 décembre" / "Wednesday 9 December". */
export function longDate(day: string, lang: Lang): string {
  const d = dateOf(day);
  return `${WEEKDAYS[lang][d.getDay()]} ${d.getDate()} ${MONTHS[lang][d.getMonth()]}`;
}

/** "5 déc." / "5 Dec". */
export function shortDate(day: string, lang: Lang): string {
  const d = dateOf(day);
  return `${d.getDate()} ${SHORT[lang][d.getMonth()]}`;
}

/** 90 → "1 h 30", 30 → "30 min", 240 → "4 h". */
export function duration(minutes: number): string {
  if (minutes < 60) return `${minutes} min`;
  const rest = minutes % 60;
  return rest ? `${Math.floor(minutes / 60)} h ${pad(rest)}` : `${minutes / 60} h`;
}

export const toMinutes = (hhmm: string): number => Number(hhmm.slice(0, 2)) * 60 + Number(hhmm.slice(3));

/** "à l'instant", "il y a 12 min", "il y a 2 h", "il y a 3 j". */
export function ago(ms: number, lang: Lang): string {
  const min = Math.max(0, Math.floor(ms / 60_000));
  if (min < 1) return lang === "fr" ? "à l’instant" : "just now";
  const value = min < 60 ? `${min} min` : min < 1440 ? `${Math.floor(min / 60)} h` : `${Math.floor(min / 1440)} ${lang === "fr" ? "j" : "d"}`;
  return lang === "fr" ? `il y a ${value}` : `${value} ago`;
}

export function dayOfPlan(bundle: Bundle, day: string): Day | null {
  return bundle.days.find((d) => d.day === day) ?? null;
}

/** "4 blocs, 4 h 15 de travail. Un retard à rattraper en premier." */
export function summary(blocks: Block[], lang: Lang): string {
  const n = blocks.length;
  const total = duration(blocks.reduce((s, b) => s + b.minutes, 0));
  const late = new Set(blocks.filter((b) => b.reason === "overdue").map((b) => b.taskId)).size;
  if (lang === "fr") {
    const first = `${n} bloc${n > 1 ? "s" : ""}, ${total} de travail.`;
    if (!late) return first;
    return `${first} ${late === 1 ? "Un retard" : `${late} retards`} à rattraper en premier.`;
  }
  const first = `${n} block${n > 1 ? "s" : ""}, ${total} of work.`;
  if (!late) return first;
  return `${first} ${late === 1 ? "One late task" : `${late} late tasks`} to catch up first.`;
}

/** The pill under a block: why it is there. */
export function reason(block: Block, day: string, lang: Lang): { text: string; tone: "salmon" | "amber" | "steel" } {
  const fr = lang === "fr";
  const date = block.due ? shortDate(block.due, lang) : "";
  if (block.reason === "overdue") return { tone: "salmon", text: block.due ? (fr ? `En retard depuis le ${date}` : `Late since ${date}`) : fr ? "En retard" : "Late" };
  if (block.due === day) return { tone: "amber", text: fr ? "À rendre ce jour" : "Due today" };
  // A task picked up again says so, unless its deadline is what put it here.
  if (block.resume === true && block.reason === "priority") return { tone: "steel", text: fr ? "Reprise" : "Resuming" };
  if (block.due) return { tone: block.late ? "salmon" : "amber", text: fr ? `Échéance ${date}` : `Due ${date}` };
  return { tone: "steel", text: fr ? "Priorité" : "Priority" };
}

const INTENSITY = {
  fr: { light: "léger", medium: "moyen", heavy: "lourd" },
  en: { light: "light", medium: "medium", heavy: "heavy" },
};

/**
 * The word shown beside a task: "léger", "moyen", "lourd". A PC older than 1.5.6 only marks light
 * and heavy tasks, so a task without a mark gets no word then.
 */
/** "léger", "moyen" or "lourd" for a level. */
export const levelWord = (level: "light" | "medium" | "heavy" | null, lang: Lang): string => (level && INTENSITY[lang][level]) || "";

export function intensityWord(block: Block, lang: Lang, bundle?: Pick<Bundle, "tasks">): string {
  const level = bundle?.tasks?.[block.taskId]?.intensity ?? block.intensity;
  return (level && INTENSITY[lang][level]) || "";
}

/** The note left on an unfinished task, ready to show; "" when there is none (or an older PC). */
export function resumeNote(block: Block, lang: Lang): string {
  const note = typeof block.note === "string" ? block.note.trim() : "";
  return note ? `${lang === "fr" ? "Reprise : " : "Resuming: "}${note}` : "";
}

/** A copy older than this is flagged: the plan may well have changed on the PC. */
export const STALE_MS = 24 * 3_600_000;
export const isStale = (syncedAt: number, now: number): boolean => now - syncedAt > STALE_MS;

const cap = (s: string) => s.charAt(0).toUpperCase() + s.slice(1);

/** "Jeudi 10 déc." / "Thursday 10 Dec". */
export function dayHeader(day: string, lang: Lang): string {
  return `${cap(WEEKDAYS[lang][dateOf(day).getDay()]!)} ${shortDate(day, lang)}`;
}

export const monthName = (day: string, lang: Lang): string => cap(MONTHS[lang][dateOf(day).getMonth()]!);
export const dayNumber = (day: string): number => dateOf(day).getDate();

/** How full a day is, 0 to 1; a day off with nothing planned is 0. */
export function load(day: Day): number {
  if (day.capacity <= 0) return day.minutes > 0 ? 1 : 0;
  return Math.min(1, day.minutes / day.capacity);
}

/** The deadlines of a day (reminders are not "échéances"). */
export const dueCount = (bundle: Bundle, day: string): number =>
  bundle.items.filter((i) => i.kind === "due" && i.day === day).length;

/** The blocks of a day with the free time between them (30 minutes or more). */
export function timeline(blocks: Block[]): ({ kind: "block"; block: Block } | { kind: "gap"; start: string; minutes: number })[] {
  const sorted = [...blocks].sort((a, b) => toMinutes(a.start) - toMinutes(b.start));
  const out: ReturnType<typeof timeline> = [];
  let end: number | null = null;
  for (const block of sorted) {
    const start = toMinutes(block.start);
    if (end !== null && start - end >= 30)
      out.push({ kind: "gap", start: `${pad(Math.floor(end / 60))}:${pad(end % 60)}`, minutes: start - end });
    out.push({ kind: "block", block });
    end = start + block.minutes;
  }
  return out;
}

/** The block going on at this minute of the day, if any. */
export const runningBlock = (blocks: Block[], minute: number): Block | null =>
  blocks.find((b) => toMinutes(b.start) <= minute && minute < toMinutes(b.start) + b.minutes) ?? null;

/** How much of the day's planned work is behind us, 0 to 100 (design 1b). */
export function dayElapsed(blocks: Block[], minute: number): number {
  const total = blocks.reduce((sum, b) => sum + b.minutes, 0);
  const done = blocks.reduce((sum, b) => sum + Math.min(b.minutes, Math.max(0, minute - toMinutes(b.start))), 0);
  return total ? Math.round((done * 100) / total) : 0;
}

/** "09:00" + 90 → "10:30". */
export function endTime(block: Block): string {
  const end = toMinutes(block.start) + block.minutes;
  return `${pad(Math.floor(end / 60) % 24)}:${pad(end % 60)}`;
}
