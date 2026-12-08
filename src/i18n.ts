/**
 * The app's words, in French and English (like Atlas OS on the PC). The phone's own language
 * decides; anything that is not French gets English.
 */
const fr = {
  tagline: "Ton planning Atlas OS, dans ta poche.",
  notPaired: "Aucun PC appairé",
  notPairedHint:
    "Bientôt : ouvre Atlas OS sur ton PC, Paramètres › Téléphone, et scanne le QR code. Sans compte, par ton Wi-Fi.",
  version: "Version {v}",
} as const;

const en: Record<keyof typeof fr, string> = {
  tagline: "Your Atlas OS plan, in your pocket.",
  notPaired: "No PC paired",
  notPairedHint:
    "Coming soon: open Atlas OS on your PC, Settings › Phone, and scan the QR code. No account, over your Wi-Fi.",
  version: "Version {v}",
};

export type Key = keyof typeof fr;

export function phoneLanguage(): "fr" | "en" {
  try {
    return Intl.DateTimeFormat().resolvedOptions().locale.toLowerCase().startsWith("fr") ? "fr" : "en";
  } catch {
    return "en";
  }
}

export function t(key: Key, params: Record<string, string> = {}, lang = phoneLanguage()): string {
  const text: string = (lang === "fr" ? fr : en)[key];
  return text.replace(/\{(\w+)\}/g, (_, k: string) => params[k] ?? `{${k}}`);
}
