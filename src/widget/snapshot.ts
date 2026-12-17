/**
 * What the widgets show, worded here once; the native side only applies the clock. Pure.
 * Built from the plan the PC sent, so locked projects are never in it.
 */
import { composeDay, type DayEntry } from "../day/core.ts";
import { dayKey, duration, intensityWord, levelWord, longDate, reason, toMinutes, type Lang } from "../plan/format.ts";
import type { Bundle } from "../protocol/bundle.ts";
import type { SyncStatus } from "../sync/core.ts";

const TEXTS = {
  fr: {
    today: "Aujourd’hui",
    free: "Journée libre",
    until: "Rien de prévu jusqu’à {day}",
    synced: "synchro {time}",
    lastCopy: "Dernière copie reçue : {time}.",
    outOfDate: "Plan trop ancien : ouvre l’appli près de ton PC.",
    unreachable: "PC introuvable",
    no_wifi: "Pas de Wi-Fi",
    doneTitle: "Terminé aujourd’hui",
    nothingDone: "Rien de terminé pour l’instant",
    progressTitle: "Avancée du jour",
    nowTitle: "À faire maintenant",
    nothingNow: "Plus rien à faire",
    resumeTitle: "À reprendre",
    left: "Il reste {time}",
    worked: "{time} travaillées",
    doneCount: "{done}/{total} faites",
    startLabel: "Démarrer",
    pause: "Pause",
    stop: "Arrêter",
    chronoTitle: "Chronomètre",
    chronoIdle: "Prêt",
    updateAtlas: "Mets à jour Atlas OS",
    dayDone: "Journée terminée",
    dayClosed: "Journée bouclée",
  },
  en: {
    today: "Today",
    free: "Free day",
    until: "Nothing planned until {day}",
    synced: "sync {time}",
    lastCopy: "Last copy received: {time}.",
    outOfDate: "The plan is too old: open the app near your PC.",
    unreachable: "PC not found",
    no_wifi: "No Wi-Fi",
    doneTitle: "Done today",
    nothingDone: "Nothing finished yet",
    progressTitle: "Day progress",
    nowTitle: "To do now",
    nothingNow: "Nothing left to do",
    resumeTitle: "To resume",
    left: "{time} left",
    worked: "{time} worked",
    doneCount: "{done}/{total} done",
    startLabel: "Start",
    pause: "Pause",
    stop: "Stop",
    chronoTitle: "Stopwatch",
    chronoIdle: "Ready",
    updateAtlas: "Update Atlas OS",
    dayDone: "Day finished",
    dayClosed: "Day wrapped up",
  },
};

/** What the widgets add to the plan: the day as "Today" shows it, and what to leave out. */
export interface WidgetExtra {
  entries?: readonly DayEntry[];
  now?: number;
  /** Projects that must never appear in a widget, nor in its counter or times. The PC already leaves them out; this is a second lock. */
  locked?: readonly string[];
}

const LEVEL = { light: 1, medium: 2, heavy: 3 } as const;

export function widgetSnapshot(bundle: Bundle, syncedAt: number, status: SyncStatus | null, lang: Lang, extra: WidgetExtra = {}) {
  const texts = TEXTS[lang];
  const locked = new Set(extra.locked ?? []);
  const today = dayKey(new Date(extra.now ?? Date.now()));
  const view = composeDay(
    bundle,
    today,
    extra.entries ?? [],
  );
  const rows = view.rows.filter((r) => !(r.projectId && locked.has(r.projectId)));
  const counted = new Map(rows.map((r) => [r.taskId, r]));
  // A task cut in blocks counts once, with all its minutes.
  const whole = new Map<string, number>();
  for (const r of rows) whole.set(r.taskId, (whole.get(r.taskId) ?? 0) + r.minutes);
  const totalMinutes = [...counted.values()].reduce((n, r) => n + (whole.get(r.taskId) ?? 0), 0);
  const doneMinutes = [...counted.values()].filter((r) => r.state === "done").reduce((n, r) => n + (whole.get(r.taskId) ?? 0), 0);
  const doneCount = [...counted.values()].filter((r) => r.state === "done").length;
  const workedMinutes = rows.reduce((n, r) => n + r.worked, 0);
  const named = (id: string | null) => bundle.projects.find((p) => p.id === id);
  const level = (r: (typeof rows)[number]) => (r.intensity ? LEVEL[r.intensity] : 0);
  const todayView = {
    day: today,
    done: doneCount,
    total: counted.size,
    percent: totalMinutes ? Math.round((doneMinutes * 100) / totalMinutes) : 0,
    doneMinutes,
    totalMinutes,
    workedMinutes,
    workedText: duration(workedMinutes),
    count: texts.doneCount.replace("{done}", String(doneCount)).replace("{total}", String(counted.size)),
    end: doneCount > 0 && !rows.some((r) => r.state === "todo") ? (rows.some((r) => r.state === "resume") ? "closed" : "finished") : "",
    rows: rows.map((r) => ({
      id: r.taskId,
      title: r.title,
      state: r.state,
      done: r.state === "done",
      start: r.start ?? "",
      minutes: r.minutes,
      duration: duration(r.minutes),
      workedMinutes: r.worked,
      workedText: r.worked > 0 ? texts.worked.replace("{time}", duration(r.worked)) : "",
      partialNote: r.note,
      remainingMinutes: r.left ?? 0,
      remainingText: r.left ? texts.left.replace("{time}", duration(r.left)) : "",
      intensity: levelWord(r.intensity, lang),
      intensityLevel: level(r),
      projectId: r.projectId ?? "",
      project: named(r.projectId)?.title ?? "",
      color: named(r.projectId)?.color ?? "",
    })),
  };
  return {
    texts,
    syncedAt,
    locked: [...locked],
    today: todayView,
    offline: status === "unreachable" || status === "no_wifi" ? texts[status] : "",
    days: bundle.days.map((raw) => {
      const d = { ...raw, blocks: raw.blocks.filter((b) => !(b.projectId && locked.has(b.projectId))) };
      const after = bundle.days.find((n) => n.day > d.day && n.blocks.some((b) => !(b.projectId && locked.has(b.projectId))));
      return {
        day: d.day,
        total: duration(d.blocks.reduce((sum, b) => sum + b.minutes, 0)),
        // "jeudi", not the full date: it is read on a small square.
        next: after ? texts.until.replace("{day}", longDate(after.day, lang).split(" ")[0]!) : "",
        blocks: [...d.blocks]
          .sort((a, b) => toMinutes(a.start) - toMinutes(b.start))
          .map((b) => {
            const project = bundle.projects.find((p) => p.id === b.projectId);
            const why = reason(b, d.day, lang);
            return {
              start: b.start,
              to: toMinutes(b.start) + b.minutes,
              title: b.title,
              duration: duration(b.minutes),
              project: project?.title ?? "",
              color: project?.color ?? "",
              intensity: intensityWord(b, lang, bundle),
              reason: why.text,
              tone: why.tone,
            };
          }),
      };
    }),
  };
}
