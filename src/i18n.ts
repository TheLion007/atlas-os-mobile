/**
 * The app's words, in French and English (like Atlas OS on the PC). The phone's own language
 * decides; anything that is not French gets English. French copy is the design's, word for word.
 */
const fr = {
  version: "Version {v}",
  // Pairing: welcome
  welcomeTitle: "Salut, moi c’est Pip.",
  welcomeBody: "Je t’apporte le plan que ton PC a préparé, et je te le rappelle le matin. Je ne modifie rien.",
  onPcCaption: "Sur ton PC",
  onPcBody: "Ouvre Atlas OS → {path} → {action}. Il reste valable 5 minutes.",
  settingsPhone: "Paramètres › Téléphone",
  showQr: "Afficher le QR code",
  scanButton: "Scanner le QR code",
  manualButton: "Saisir le code à la main",
  // Scan
  scanTitle: "Scanner",
  aim: "Vise le QR code affiché dans {path}.",
  expiresIn: "Expire dans",
  cameraAsk: "Pour scanner le QR code, Atlas OS a besoin de l’appareil photo. Il ne sert qu’à ça.",
  cameraAllow: "Autoriser l’appareil photo",
  cameraDenied: "L’appareil photo est refusé. Autorise-le dans les réglages d’Android, ou saisis le code à la main.",
  manualFromScan: "Impossible de scanner ? Saisie manuelle",
  // Manual entry
  manualTitle: "Saisie manuelle",
  manualIntro: "Les deux valeurs sont dans Atlas OS, sous le QR code : {path}.",
  addressLabel: "Adresse du PC",
  addressHint: "Le port 47613 est ajouté si tu ne le mets pas.",
  codeLabel: "Code de secours",
  codeHint: "8 caractères, lettres et chiffres. Valable 5 minutes.",
  pairButton: "Appairer",
  backToScan: "Revenir au scan",
  secretNote: "Ce code contient une clé secrète. Ne le partage pas, même en capture d’écran.",
  back: "Retour",
  // Success
  paired: "C’est appairé.",
  pairedBody: "Je suis connecté à {pc}. Ton plan arrive.",
  pairing: "Connexion à {pc}…",
  seePlan: "Voir mon plan",
  // Errors (design 1f)
  "error.expired_code.title": "Ce code a expiré",
  "error.expired_code.body": "Les 5 minutes sont passées. Affiche un nouveau code dans Atlas OS, puis recommence.",
  "error.unknown_code.title": "Ce code a déjà servi",
  "error.unknown_code.body": "Un code n’appaire qu’un seul téléphone. Demande-en un nouveau sur le PC.",
  "error.unreachable.title": "Je ne trouve pas ce PC",
  "error.unreachable.body":
    "Vérifie que le téléphone et le PC sont sur le même Wi-Fi, et qu’Atlas OS est ouvert. L’adresse peut aussi avoir changé.",
  "error.too_many.title": "Trop d’essais",
  "error.too_many.body": "Ce code est bloqué, affiche un nouveau code sur le PC.",
  // Errors the design does not draw (kept from the first version, shown in the same banner)
  "error.bad_proof.title": "Le code ne correspond pas",
  "error.bad_proof.body": "Le PC a refusé l’appairage. Affiche un nouveau code dans Atlas OS.",
  "error.read_only.title": "Atlas OS est en lecture seule",
  "error.read_only.body": "L’appairage est impossible pour l’instant sur ce PC.",
  "error.refused.title": "Le PC a refusé",
  "error.refused.body": "Réessaie avec un nouveau code.",
  "error.storage.title": "Enregistrement impossible",
  "error.storage.body": "Le téléphone n’a pas pu enregistrer l’appairage en lieu sûr.",
  "error.not_atlas.title": "Ce n’est pas un code Atlas OS",
  "error.not_atlas.body": "Ce QR code n’est pas un code d’appairage Atlas OS.",
  "error.version.title": "Version inconnue",
  "error.version.body": "Ce code vient d’une version d’Atlas OS que l’appli ne connaît pas. Mets l’appli à jour.",
  "error.invalid.title": "Code illisible",
  "error.invalid.body": "Ce code d’appairage est incomplet ou abîmé.",
  retry: "Réessayer",
  scanNew: "Scanner un nouveau QR code",
  tabToday: "Aujourd’hui",
  tabNext: "28 jours",
  tabSettings: "Réglages",
  // Today (design 1a, 1c, 1d)
  lastSync: "Dernière synchro",
  syncing: "Synchro en cours…",
  firstSync: "Je vais chercher ton plan sur {pc}.",
  todayTitle: "Ton plan du jour.",
  emptyTitle: "Rien de prévu aujourd’hui.",
  emptyBody: "Ton PC n’a rien placé sur {day}. Profites-en.",
  nextTask: "Prochaine tâche {day} à {time}",
  outOfDate: "Cette copie ne couvre pas aujourd’hui. Rapproche-toi de ton PC pour la mettre à jour.",
  part: "partie {n}",
  freeTime: "{d} libres",
  offlineBody: "Tu vois la dernière copie reçue. Elle reste juste tant qu’Atlas OS n’a rien replanifié.",
  offlineTitle: "PC introuvable",
  noWifiTitle: "Pas de Wi-Fi",
  noWifiBody: "La synchro se fait en Wi-Fi seulement, avec le PC allumé sur le même réseau.",
  clockTitle: "Heure décalée",
  clockBody: "Le PC refuse la demande : mets le téléphone et le PC à l’heure automatique.",
  failedTitle: "La synchro a échoué",
  failedBody: "Réessaie. Si ça continue, redémarre Atlas OS sur le PC.",
  changeAddress: "Changer l’adresse",
  copyFrom: "copie de {time}",
  reminderTitle: "Rappel du matin",
  reminderBody: "Une notification avec le plan du jour, tous les jours travaillés.",
  reminderDenied: "Android bloque les notifications d’Atlas OS. Autorise-les dans les réglages du téléphone.",
  earlier: "Plus tôt",
  openPlan: "Ouvrir le plan",
  later: "Plus tard",
  staleTitle: "Dernière synchro",
  staleBody: "Cette copie a plus de 24 h : le plan a pu changer sur ton PC. Rejoins le même Wi-Fi pour la mettre à jour.",
  copyFromDay: "copie du {date} à {time}",
  nextTitle: "Les {n} prochains jours.",
  loadPerDay: "charge par jour",
  dayOff: "Jour sans travail",
  nothingThatDay: "Rien de prévu",
  dueOne: "{n} échéance",
  dueMany: "{n} échéances",
  notFitting: "Ne rentre pas encore",
  notFittingBody: "Ces tâches dépassent les {n} jours. Elles arriveront dès qu’un jour se libère sur le PC.",
  others: "et {n} autres",
  // Address (a PC that moved)
  addressTitle: "Adresse du PC",
  addressIntro: "Elle est affichée dans Atlas OS : {path}.",
  addressBad: "Écris une adresse comme 192.168.0.138.",
  save: "Enregistrer",
  // Settings
  pairedDevice: "Appareil appairé",
  pairedOn: "appairé le {date}",
  addressRow: "Adresse",
  forgetNote: "Le plan déjà reçu est effacé. Il faudra rescanner un QR code dans Atlas OS pour réappairer.",
  appVersion: "Version de l’appli",
  onDevice: "Données 100 % sur ton appareil",
  forget: "Dissocier ce PC",
  forgetTitle: "Dissocier « {pc} » ?",
  revokedTitle: "Ce PC ne te reconnaît plus.",
  revokedBody: "Réapparie ton téléphone.",
  repair: "Réapparier",
  forgetBody: "Le téléphone oublie sa clé et le plan reçu. Pense aussi à le retirer dans Atlas OS › Paramètres › Téléphone.",
  cancel: "Annuler",
} as const;

const en: Record<keyof typeof fr, string> = {
  version: "Version {v}",
  welcomeTitle: "Hi, I’m Pip.",
  welcomeBody: "I bring you the plan your PC prepared, and remind you in the morning. I change nothing.",
  onPcCaption: "On your PC",
  onPcBody: "Open Atlas OS → {path} → {action}. It stays valid for 5 minutes.",
  settingsPhone: "Settings › Phone",
  showQr: "Show the QR code",
  scanButton: "Scan the QR code",
  manualButton: "Enter the code by hand",
  scanTitle: "Scan",
  aim: "Point at the QR code shown in {path}.",
  expiresIn: "Expires in",
  cameraAsk: "To scan the QR code, Atlas OS needs the camera. It is used for nothing else.",
  cameraAllow: "Allow the camera",
  cameraDenied: "The camera is denied. Allow it in Android’s settings, or enter the code by hand.",
  manualFromScan: "Can’t scan? Enter it by hand",
  manualTitle: "Manual entry",
  manualIntro: "Both values are in Atlas OS, under the QR code: {path}.",
  addressLabel: "PC address",
  addressHint: "Port 47613 is added if you leave it out.",
  codeLabel: "Backup code",
  codeHint: "8 characters, letters and digits. Valid for 5 minutes.",
  pairButton: "Pair",
  backToScan: "Back to scan",
  secretNote: "This code holds a secret key. Do not share it, not even in a screenshot.",
  back: "Back",
  paired: "You’re paired.",
  pairedBody: "I’m connected to {pc}. Your plan is on its way.",
  pairing: "Connecting to {pc}…",
  seePlan: "See my plan",
  "error.expired_code.title": "This code has expired",
  "error.expired_code.body": "The 5 minutes are up. Show a new code in Atlas OS, then start again.",
  "error.unknown_code.title": "This code was already used",
  "error.unknown_code.body": "A code pairs one phone only. Ask for a new one on the PC.",
  "error.unreachable.title": "I can’t find this PC",
  "error.unreachable.body":
    "Check that the phone and the PC are on the same Wi-Fi, and that Atlas OS is open. The address may also have changed.",
  "error.too_many.title": "Too many tries",
  "error.too_many.body": "This code is blocked, show a new code on the PC.",
  "error.bad_proof.title": "The code does not match",
  "error.bad_proof.body": "The PC refused the pairing. Show a new code in Atlas OS.",
  "error.read_only.title": "Atlas OS is read-only",
  "error.read_only.body": "Pairing is not possible on this PC for now.",
  "error.refused.title": "The PC refused",
  "error.refused.body": "Try again with a new code.",
  "error.storage.title": "Could not save",
  "error.storage.body": "The phone could not save the pairing safely.",
  "error.not_atlas.title": "Not an Atlas OS code",
  "error.not_atlas.body": "This QR code is not an Atlas OS pairing code.",
  "error.version.title": "Unknown version",
  "error.version.body": "This code comes from an Atlas OS version the app does not know. Update the app.",
  "error.invalid.title": "Unreadable code",
  "error.invalid.body": "This pairing code is incomplete or damaged.",
  retry: "Try again",
  scanNew: "Scan a new QR code",
  tabToday: "Today",
  tabNext: "28 days",
  tabSettings: "Settings",
  lastSync: "Last sync",
  syncing: "Syncing…",
  firstSync: "I’m getting your plan from {pc}.",
  todayTitle: "Your plan for today.",
  emptyTitle: "Nothing planned today.",
  emptyBody: "Your PC put nothing on {day}. Enjoy it.",
  nextTask: "Next task {day} at {time}",
  outOfDate: "This copy does not reach today. Get near your PC to update it.",
  part: "part {n}",
  freeTime: "{d} free",
  offlineBody: "You see the last copy received. It stays right as long as Atlas OS has not replanned.",
  offlineTitle: "PC not found",
  noWifiTitle: "No Wi-Fi",
  noWifiBody: "Syncing happens on Wi-Fi only, with the PC on the same network.",
  clockTitle: "Clock mismatch",
  clockBody: "The PC refuses the request: set the phone and the PC to automatic time.",
  failedTitle: "Sync failed",
  failedBody: "Try again. If it goes on, restart Atlas OS on the PC.",
  changeAddress: "Change address",
  copyFrom: "copy from {time}",
  reminderTitle: "Morning reminder",
  reminderBody: "A notification with the day’s plan, every working day.",
  reminderDenied: "Android is blocking Atlas OS notifications. Allow them in the phone’s settings.",
  earlier: "Earlier",
  openPlan: "Open the plan",
  later: "Later",
  staleTitle: "Last sync",
  staleBody: "This copy is more than 24 h old: the plan may have changed on your PC. Join the same Wi-Fi to update it.",
  copyFromDay: "copy from {date}, {time}",
  nextTitle: "The next {n} days.",
  loadPerDay: "load per day",
  dayOff: "Day off",
  nothingThatDay: "Nothing planned",
  dueOne: "{n} deadline",
  dueMany: "{n} deadlines",
  notFitting: "Not fitting yet",
  notFittingBody: "These tasks go past the {n} days. They will come in as soon as a day frees up on the PC.",
  others: "and {n} more",
  addressTitle: "PC address",
  addressIntro: "Atlas OS shows it in {path}.",
  addressBad: "Type an address like 192.168.0.138.",
  save: "Save",
  pairedDevice: "Paired device",
  pairedOn: "paired on {date}",
  addressRow: "Address",
  forgetNote: "The plan received is erased. You will need to scan a new QR code from Atlas OS to pair again.",
  appVersion: "App version",
  onDevice: "Data 100 % on your device",
  forget: "Unpair this PC",
  forgetTitle: "Unpair “{pc}”?",
  revokedTitle: "This PC no longer recognises you.",
  revokedBody: "Pair your phone again.",
  repair: "Pair again",
  forgetBody: "The phone forgets its key and the plan it received. Also remove it in Atlas OS › Settings › Phone.",
  cancel: "Cancel",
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

/** The error shown for a pairing failure (what the design calls the four errors, plus the rest). */
export type ErrorKind =
  | "expired_code"
  | "unknown_code"
  | "unreachable"
  | "too_many"
  | "bad_proof"
  | "read_only"
  | "refused"
  | "storage"
  | "not_atlas"
  | "version"
  | "invalid"
  | "revoked";

export function errorText(kind: ErrorKind, lang = phoneLanguage()): { title: string; body: string } {
  if (kind === "revoked") return { title: t("revokedTitle", {}, lang), body: t("revokedBody", {}, lang) };
  return {
    title: t(`error.${kind}.title` as Key, {}, lang),
    body: t(`error.${kind}.body` as Key, {}, lang),
  };
}

/** Design colour of each error: salmon when the code is the problem, yellow when the network is. */
export function errorTone(kind: ErrorKind): "salmon" | "amber" {
  return kind === "unreachable" || kind === "too_many" ? "amber" : "salmon";
}
