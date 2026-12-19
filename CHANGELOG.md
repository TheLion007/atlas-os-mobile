# Changelog

## 1.1.1 — 2026-12

### English

- **Fixed:** after the update to 1.1.0 the widgets showed the empty “Atlas OS” card until the app had
  finished a whole sync. They now get the saved plan as soon as the app opens, even with the PC off.
- Open the app once after updating so the widgets fill.

### Français

- **Corrigé :** après la mise à jour en 1.1.0, les widgets affichaient la carte vide « Atlas OS »
  jusqu'à la fin d'une synchro complète. Ils reçoivent maintenant le plan enregistré dès l'ouverture de
  l'appli, même avec le PC éteint.
- Ouvre l'appli une fois après la mise à jour pour que les widgets se remplissent.

## 1.1.0 — 2026-12

### English

- **Widgets**: *Done today*, *Stopwatch* (native Chronometer, start/pause/stop without opening the
  app), *Day progress* (ring), *To do now* (replaces “Next task”, with a Start button) and *Day list*
  (finished tasks stay, ticked). Dark and light follow the system; Pip at rest, joyful or asleep;
  redrawn on each event and at least every 30 minutes. Locked projects are never in a widget.
- Nine more widgets: *My assistant*, *To resume*, *My week*, *Time worked*, *Last sync*, *Next deadline*,
  and the extras *Streak*, *28 days* and *Shortcuts*.
- Known limits: the Shortcuts widget has no “idea” button yet, and its Sync button opens the app (which
  syncs on opening). Streak and 28 days only know the days the app ran. What the Stopwatch widget times
  joins the history the next time the app opens.
- Needs no new Atlas OS: it works with the same Atlas OS 1.6.0 as phone 1.0.1.

### Français

- **Widgets** : *Terminé aujourd'hui*, *Chronomètre* (Chronometer natif, démarrer/pause/arrêter sans
  ouvrir l'appli), *Avancée du jour* (anneau), *À faire maintenant* (remplace « Prochaine tâche »,
  avec un bouton Démarrer) et *Liste du jour* (les tâches finies restent, cochées). Sombre et clair
  suivent le système ; Pip au repos, joyeux ou endormi ; redessinés à chaque événement et au moins
  toutes les 30 minutes. Les projets verrouillés ne sont jamais dans un widget.
- Neuf widgets de plus : *Mon assistant*, *À reprendre*, *Ma semaine*, *Temps travaillé*, *Dernière
  synchro*, *Prochaine échéance*, et les bonus *Série*, *28 jours* et *Raccourcis*.
- Limites connues : le widget Raccourcis n'a pas encore de bouton « idée », et son bouton Synchro ouvre
  l'appli (qui se synchronise à l'ouverture). Série et 28 jours ne connaissent que les jours où l'appli a
  tourné. Ce que le widget Chronomètre mesure rejoint l'historique à la prochaine ouverture de l'appli.
- Aucun nouvel Atlas OS requis : même Atlas OS 1.6.0 que le téléphone 1.0.1.

## 1.0.1 — 2026-12

### English

- **Done** on the phone (Atlas OS 1.6.0 or newer): a finished task stays in Today, ticked, with its
  worked time, and nothing replaces it. Ring “2/4 done”, “Day done” / “Day wrapped up” with Pip,
  “Give me more”, “To resume” rows. Fixes the bug where a new task appeared in place of a finished
  one (there were always 4).
- “Not finished” keeps the task in the day as “To resume”, with its note and “X min left”.
- Intensity bars on every task row. Touch targets of 48 dp, small texts at #8a91a3, screen-reader
  announcements, “reduced motion” respected.
- With an older Atlas OS the new buttons are hidden and the app says “Update Atlas OS”.

### Français

- **Terminé** sur le téléphone (Atlas OS 1.6.0 ou plus récent) : une tâche terminée reste dans
  Aujourd'hui, cochée, avec son temps travaillé, et rien ne la remplace. Anneau « 2/4 faites »,
  « Journée terminée » / « Journée bouclée » avec Pip, « J'en veux plus », lignes « À reprendre ».
  Corrige le bug où une nouvelle tâche apparaissait à la place d'une tâche terminée (il y en avait
  toujours 4).
- « Pas fini » garde la tâche dans la journée en « À reprendre », avec sa note et « Il reste X min ».
- Barres d'intensité sur chaque ligne. Zones tactiles de 48 dp, petits textes en #8a91a3, textes
  annoncés au lecteur d'écran, « mouvement réduit » respecté.
- Avec un Atlas OS plus ancien, les nouveaux boutons sont cachés et l'appli dit « Mets à jour Atlas OS ».

## 1.0.0 — 2026-12

### English

- **Not finished** on the phone (Atlas OS 1.5.6 or newer): tap a task, leave a note and the time
  left, offline if need be; Atlas OS receives it at the next sync and plans the task again.
- **Intensity and “Not finished” notes** from the PC (Atlas OS 1.5.5 or newer): tasks show their
  intensity in Today, 28 days and the widgets (heavy and light; medium too from Atlas OS 1.5.6), and a task picked up again shows “Resuming” with its note.

### Français

- **Pas fini** sur le téléphone (Atlas OS 1.5.6 ou plus récent) : touche une tâche, laisse une note
  et le temps restant, même hors ligne ; Atlas OS les reçoit à la synchro suivante et replanifie la
  tâche.
- **Intensité et notes « Pas fini »** venues du PC (Atlas OS 1.5.5 ou plus récent) : les tâches affichent leur
  intensité dans Aujourd'hui, 28 jours et les widgets (lourd et léger ; moyen aussi à partir d'Atlas OS 1.5.6), et une tâche reprise affiche « Reprise » avec sa note.

## 0.9.0 — 2026-12

### English

- **Timer and stopwatch**, the same as on the PC, in a new tab, with a notification when a session or
  a break ends.
- **Work history** on the phone, handed to the PC at the next sync (needs Atlas OS 1.5.0 or newer).
- **Fixed**: the widgets said “Day finished” once the planned hours had passed, though the tasks were
  still to do. They now keep showing them.

### Français

- **Minuteur et chronomètre**, les mêmes que sur le PC, dans un nouvel onglet, avec une notification à
  la fin d'une séance ou d'une pause.
- **Historique de travail** sur le téléphone, transmis au PC à la synchro suivante (il faut Atlas OS
  1.5.0 ou plus récent).
- **Corrigé** : les widgets affichaient « Journée terminée » une fois les heures prévues passées, alors
  que les tâches restaient à faire. Ils continuent maintenant de les montrer.

## 0.8.0 — 2026-12

### English

- **Two home-screen widgets**: “Next task” (small) and “Today” (wide: the next three tasks and the last
  sync). Add them from Android's widget list or from **Settings › Widgets**.
- **A clearer Today screen**: what is going on now sits on top, with how far the day is; the rest of
  the day follows a timeline.
- A light wash of colour on each task tells its state: red late, yellow due, blue priority.
- Pull the plan down to sync. Small touches: a fade between tabs, a soft halo behind Pip, buttons that
  answer the finger.

### Français

- **Deux widgets d'écran d'accueil** : « Prochaine tâche » (petit) et « Aujourd'hui » (large : les trois
  prochaines tâches et la dernière synchro). Ajoute-les depuis la liste des widgets d'Android ou depuis
  **Réglages › Widgets**.
- **Un écran Aujourd'hui plus lisible** : la tâche en cours est en haut, avec l'avancement de la
  journée ; la suite se lit sur une ligne du temps.
- Un léger dégradé sur chaque tâche dit son état : rouge en retard, jaune à échéance, bleu priorité.
- Tire le plan vers le bas pour synchroniser. Et des finitions : fondu entre les onglets, halo doux
  derrière Pip, boutons qui réagissent au doigt.

## 0.7.2 — 2026-12

### English

- No change in the app: this version checks that the phone is told about an update.

### Français

- Aucun changement dans l’appli : cette version vérifie que le téléphone est bien prévenu d’une mise à jour.

## 0.7.1 — 2026-12

### English

- **Fixed: the app closed as soon as it was opened** (0.4.0 to 0.7.0). The build removed code that the
  background sync needs.
- If a screen fails, the app now shows what happened and lets you try again.
- Pip holds still when Android is set to remove animations.

### Français

- **Corrigé : l’appli se fermait dès l’ouverture** (0.4.0 à 0.7.0). La compilation supprimait du code
  nécessaire à la synchro en arrière-plan.
- Si un écran échoue, l’appli montre maintenant l’erreur et permet de réessayer.
- Pip ne bouge plus quand Android est réglé pour supprimer les animations.

## 0.7.0 — 2026-12

### English

- **Updates from the app** (Settings › Updates): "New version available", download and Android's
  installer, only on your tap, after checking the file is signed with the same key. The automatic
  check is on by default, as in Atlas OS on the PC, and can be switched off.
- The version number is shown at the top of Settings.
- The French README and the repository status no longer say the plan is still to come.

### Français

- **Mise à jour depuis l’appli** (Réglages › Mises à jour) : « Nouvelle version disponible »,
  téléchargement et installateur d’Android, seulement quand tu appuies, après vérification que le
  fichier est signé avec la même clé. La vérification automatique est activée par défaut, comme dans
  Atlas OS sur le PC, et se désactive.
- Le numéro de version est affiché en haut de Réglages.
- Le README ne dit plus que le planning reste à venir.

## 0.6.0 (not released / non publiée)

### English

- **Morning reminder** with the day’s plan, at the hour you choose, scheduled on the phone for 7 days
  and again after each sync: it rings with the PC off and with no network.

### Français

- **Rappel du matin** avec le plan du jour, à l’heure que tu choisis, programmé sur le téléphone pour
  7 jours et reprogrammé après chaque synchro : il sonne PC éteint et sans réseau.

## 0.5.0 (not released / non publiée)

### English

- **28-day view**, readable offline: load of the first week, then each day with its tasks, days off
  and deadlines, and what does not fit yet (with an Atlas OS newer than 1.4.2).
- A warning when the copy is more than 24 h old.

### Français

- **Vue 28 jours**, lisible hors ligne : charge de la première semaine, puis chaque jour avec ses
  tâches, les jours sans travail et les échéances, et ce qui ne rentre pas encore (avec un Atlas OS
  plus récent que la 1.4.2).
- Un avertissement quand la copie a plus de 24 h.

## 0.4.0 (not released / non publiée)

### English

- **The plan reaches the phone.** The app copies it from your PC over Wi-Fi (end-to-end encrypted,
  no account) and shows today, also when the PC is off. It syncs when opened, when it comes back to
  the screen, when Wi-Fi returns and now and then in the background.
- A PC whose address changed is found again on the Wi-Fi; the address can also be typed.
- Settings shows the paired PC. Unpairing erases the plan received; the app is excluded from
  Android's backups.
- Needs Atlas OS 1.4.2 or newer on the PC.

### Français

- **Le planning arrive sur le téléphone.** L'appli le copie depuis ton PC en Wi-Fi (chiffré de bout
  en bout, sans compte) et affiche la journée en cours, même PC éteint. Elle se synchronise à
  l'ouverture, au retour sur l'écran, au retour du Wi-Fi et de temps en temps en arrière-plan.
- Un PC qui a changé d'adresse est retrouvé sur le Wi-Fi ; l'adresse peut aussi être saisie.
- Réglages affiche le PC appairé. Dissocier efface le plan reçu ; l'appli est exclue des
  sauvegardes Android.
- Nécessite Atlas OS 1.4.2 ou plus récent sur le PC.

## 0.3.0

Pairing only / appairage seulement. See [docs/release-notes/v0.3.0.md](docs/release-notes/v0.3.0.md).
