# Atlas OS — appli téléphone

[Atlas OS](https://github.com/TheLion007/atlas-os) sur ton téléphone Android : ton planning, copié
depuis ton PC par le Wi-Fi de la maison. **Sans compte, sans serveur, sans cloud.** Tu appaires une
seule fois en scannant un QR code dans Atlas OS (Paramètres › Téléphone) ; le téléphone garde la
dernière copie, donc ta journée reste là même PC éteint. Les projets verrouillés ne quittent jamais
le PC.

Guide d'utilisation : [docs/GUIDE.fr.md](./docs/GUIDE.fr.md) · [docs/GUIDE.md](./docs/GUIDE.md) (English).

## Où on en est

Début du développement, Android d'abord. **Aujourd'hui l'appli sait seulement s'appairer à Atlas OS ; le planning arrive avec M3.**

| Étape                                             | État     |
| ------------------------------------------------- | -------- |
| M1 — Squelette de l'appli, APK construit par la CI | ✅       |
| M2 — Appairage par QR code et code de secours     | ✅       |
| M3 — Synchro par le Wi-Fi                         | à venir  |
| M4 — Planning hors ligne, « dernière synchro »    | à venir  |
| M5 — Rappel du matin avec le plan du jour         | à venir  |
| M6 — Widgets d'écran d'accueil                    | à venir  |

## Installer

Télécharge `atlas-os-vX.Y.Z.apk` depuis les [releases](../../releases) sur ton téléphone et
ouvre-le (Android demande une fois d'autoriser l'installation depuis le navigateur). Les mises à
jour s'installent par-dessus.

## Développer et publier

Voir le [README en anglais](./README.md) : commandes, faux PC de démonstration, clé de signature
et releases.

## Licence

MIT.
