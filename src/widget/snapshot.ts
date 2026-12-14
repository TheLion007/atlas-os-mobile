/**
 * What the widgets show, worded here once; the native side only applies the clock. Pure.
 * Built from the plan the PC sent, so locked projects are never in it.
 */
import { duration, intensityWord, longDate, reason, toMinutes, type Lang } from "../plan/format.ts";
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
  },
};

export function widgetSnapshot(bundle: Bundle, syncedAt: number, status: SyncStatus | null, lang: Lang) {
  const texts = TEXTS[lang];
  return {
    texts,
    syncedAt,
    offline: status === "unreachable" || status === "no_wifi" ? texts[status] : "",
    days: bundle.days.map((d) => {
      const after = bundle.days.find((n) => n.day > d.day && n.blocks.length > 0);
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
