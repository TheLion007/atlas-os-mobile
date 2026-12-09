/**
 * The app's words, in French and English (like Atlas OS on the PC). The phone's own language
 * decides; anything that is not French gets English.
 */
const fr = {
  tagline: "Ton planning Atlas OS, dans ta poche.",
  version: "Version {v}",
  notPaired: "Aucun PC appairé",
  notPairedHint:
    "Sur ton PC, ouvre Atlas OS › Paramètres › Téléphone › « Appairer un téléphone », puis scanne le QR code. Sans compte, par ton Wi-Fi.",
  scanButton: "Scanner le QR code",
  pairedWith: "Appairé avec {pc}",
  pairedOn: "Depuis le {date}",
  addresses: "Adresse : {hosts}",
  syncSoon: "La synchronisation du planning arrive dans la prochaine version.",
  forget: "Oublier ce PC",
  forgetTitle: "Oublier « {pc} » ?",
  forgetBody:
    "Le téléphone oublie sa clé. Pense aussi à le retirer dans Atlas OS › Paramètres › Téléphone.",
  cancel: "Annuler",
  scanTitle: "Appairer",
  cameraAsk: "Pour scanner le QR code, Atlas OS a besoin de l’appareil photo. Il ne sert qu’à ça.",
  cameraAllow: "Autoriser l’appareil photo",
  cameraDenied:
    "L’appareil photo est refusé. Autorise-le dans les réglages d’Android, ou colle le lien ci-dessous.",
  aim: "Vise le QR code affiché par Atlas OS sur ton PC.",
  pasteLabel: "Ou colle le lien (atlas-os://pair?…)",
  pasteButton: "Appairer avec ce lien",
  pairing: "Connexion à {pc}…",
  paired: "C’est fait : ton téléphone est appairé avec {pc}.",
  done: "Terminé",
  retry: "Réessayer",
  "problem.not_atlas": "Ce QR code n’est pas un code d’appairage Atlas OS.",
  "problem.version": "Ce code vient d’une version d’Atlas OS que l’appli ne connaît pas. Mets l’appli à jour.",
  "problem.invalid": "Ce code d’appairage est incomplet ou abîmé.",
  "error.unreachable":
    "Le PC ne répond pas. Vérifie que le téléphone et le PC sont sur le même Wi-Fi, qu’Atlas OS est ouvert, et que Windows l’autorise sur le réseau privé.",
  "error.expired_code": "Ce code a expiré. Affiche un nouveau code dans Atlas OS.",
  "error.unknown_code": "Ce code a déjà servi ou a été remplacé. Affiche un nouveau code dans Atlas OS.",
  "error.bad_proof": "Le PC a refusé l’appairage : le code ne correspond pas. Affiche un nouveau code.",
  "error.read_only":
    "Atlas OS est ouvert en lecture seule sur ce PC : l’appairage est impossible pour l’instant.",
  "error.refused": "Le PC a refusé l’appairage. Réessaie avec un nouveau code.",
  "error.storage": "Le téléphone n’a pas pu enregistrer l’appairage en lieu sûr.",
} as const;

const en: Record<keyof typeof fr, string> = {
  tagline: "Your Atlas OS plan, in your pocket.",
  version: "Version {v}",
  notPaired: "No PC paired",
  notPairedHint:
    "On your PC, open Atlas OS › Settings › Phone › “Pair a phone”, then scan the QR code. No account, over your Wi-Fi.",
  scanButton: "Scan the QR code",
  pairedWith: "Paired with {pc}",
  pairedOn: "Since {date}",
  addresses: "Address: {hosts}",
  syncSoon: "Syncing the plan comes in the next version.",
  forget: "Forget this PC",
  forgetTitle: "Forget “{pc}”?",
  forgetBody: "The phone forgets its key. Also remove it in Atlas OS › Settings › Phone.",
  cancel: "Cancel",
  scanTitle: "Pair",
  cameraAsk: "To scan the QR code, Atlas OS needs the camera. It is used for nothing else.",
  cameraAllow: "Allow the camera",
  cameraDenied: "The camera is denied. Allow it in Android's settings, or paste the link below.",
  aim: "Point at the QR code Atlas OS shows on your PC.",
  pasteLabel: "Or paste the link (atlas-os://pair?…)",
  pasteButton: "Pair with this link",
  pairing: "Connecting to {pc}…",
  paired: "Done: your phone is paired with {pc}.",
  done: "Done",
  retry: "Try again",
  "problem.not_atlas": "This QR code is not an Atlas OS pairing code.",
  "problem.version": "This code comes from an Atlas OS version the app does not know. Update the app.",
  "problem.invalid": "This pairing code is incomplete or damaged.",
  "error.unreachable":
    "The PC does not answer. Check that phone and PC are on the same Wi-Fi, that Atlas OS is open, and that Windows allows it on private networks.",
  "error.expired_code": "This code has expired. Show a new code in Atlas OS.",
  "error.unknown_code": "This code was already used or replaced. Show a new code in Atlas OS.",
  "error.bad_proof": "The PC refused: the code does not match. Show a new code.",
  "error.read_only": "Atlas OS is open read-only on this PC: pairing is not possible for now.",
  "error.refused": "The PC refused the pairing. Try again with a new code.",
  "error.storage": "The phone could not save the pairing safely.",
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
