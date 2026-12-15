# Atlas OS sur téléphone — guide d'utilisation

_English: [GUIDE.md](./GUIDE.md)._

## Ce que fait l'appli aujourd'hui

L'appli s'appaire à ton PC, **copie ton planning** par le Wi-Fi et affiche **la journée en cours** et
**les jours suivants**, même quand le PC est éteint. Un **rappel le matin** te donne le plan du jour, et
des **widgets** le montrent sur l'écran d'accueil. Un **minuteur** et un **chronomètre**
enregistrent ton temps de travail. Cette version est une **préversion**.

Il te faut **Atlas OS 1.4.2 ou plus récent** sur ton PC : les versions 1.3.0 à 1.4.1 savent
appairer, mais n'arrivent pas à envoyer le planning.

## 1. Installer l'APK

1. Sur ton téléphone, ouvre la page des versions du dépôt de l'appli
   (<https://github.com/TheLion007/atlas-os-mobile/releases>) et télécharge le fichier
   `atlas-os-vX.Y.Z.apk`.
2. Ouvre le fichier téléchargé. Android te dit que l'installation depuis cette source n'est pas
   autorisée : touche **Paramètres**, active **Autoriser depuis cette source** pour ton navigateur
   (ou ton gestionnaire de fichiers), reviens en arrière, puis touche **Installer**.
3. Les mises à jour s'installent de la même façon, par-dessus la version précédente : tes données
   restent. Tu peux retirer l'autorisation « sources inconnues » ensuite.

L'APK est signé avec la clé de l'auteur. Ne l'installe que depuis la page des versions du dépôt.

## Mettre à jour depuis l'appli (à partir de la 0.7.0)

Dans **Réglages › Mises à jour** : la version installée, **Vérifier les mises à jour** et
l'interrupteur **Vérifier les mises à jour automatiquement**.

- La vérification automatique est **activée par défaut**, comme dans Atlas OS sur le PC : peu après
  l'ouverture, puis toutes les 4 heures tant que l'appli sert. Elle demande à GitHub la liste des
  versions publiées ; aucune donnée à toi n'est envoyée.
- Quand une version plus récente existe : **« Nouvelle version disponible »**. Tu touches
  **Télécharger**, puis **Installer**, puis tu confirmes dans l'écran d'Android. Rien ne s'installe
  sans toi.
- Avant d'ouvrir l'installateur, l'appli vérifie que le fichier est bien Atlas OS, **signé avec la
  même clé** que ton appli, et plus récent. Sinon il est refusé et supprimé.
- La première fois, Android peut demander d'autoriser Atlas OS à installer des applications.
- C'est la **seule** partie de l'appli qui utilise Internet. La synchro avec le PC reste en Wi-Fi.

## 2. Appairer avec le QR code

1. Le téléphone et le PC doivent être sur **le même Wi-Fi**.
2. Sur le PC, dans Atlas OS : **Paramètres › Téléphone › Appairer un téléphone**. Un QR code
   apparaît, valable **5 minutes**, pour **un seul** téléphone.
3. Sur le téléphone : **Scanner le QR code** (autorise l'appareil photo, il ne sert qu'à ça) et
   vise le QR code.
4. « C'est appairé. » : le téléphone apparaît dans la liste de **Paramètres › Téléphone** sur le PC.

## 3. Appairer avec le code de secours (sans appareil photo)

1. Sur le PC, **Paramètres › Téléphone › Appairer un téléphone** : à côté du QR code se trouve un
   **code de secours** de 8 caractères (par exemple `7K4M-9QX2`). Plus bas, Atlas OS affiche
   **l'adresse de ce PC** (par exemple `192.168.0.138:47613`).
2. Sur le téléphone : **Saisir le code à la main**. Tape l'adresse (le port 47613 est ajouté si
   tu l'oublies), puis le code : majuscules ou minuscules, peu importe. Les lettres qui se
   ressemblent (0, O, 1, I, L) n'existent pas dans ces codes.
3. Touche **Appairer**.

Le code et la clé ne circulent jamais sur ton Wi-Fi : le téléphone et le PC les calculent chacun de
leur côté (échange de clé à mot de passe). Après **5 essais ratés**, le code est bloqué (le QR code
aussi) : affiches-en un nouveau sur le PC avec **Nouveau code**.

## 4. La synchronisation

- Elle se fait **toute seule** : à l'ouverture de l'appli, quand tu reviens dessus, quand le Wi-Fi
  revient, et de temps en temps en arrière-plan (au mieux toutes les 15 minutes ; c'est Android qui
  décide, et certains téléphones l'empêchent pour économiser la batterie).
- **En Wi-Fi seulement**, sans compte, et jamais par Internet. Le planning est chiffré de bout en bout avec
  la clé donnée à l'appairage.
- Les **projets verrouillés** (cadenas) ne sont jamais envoyés au téléphone.
- En haut de l'écran : **« Dernière synchro il y a … »** et le nom du PC. **Tire l'écran vers le bas**
  pour synchroniser tout de suite.
- Pendant une tâche planifiée, l'écran **Aujourd'hui** la met en avant sous **Maintenant**, avec la
  part de la journée de travail écoulée.
- La couleur d’une tâche dit son état : **rouge** en retard, **jaune** à échéance, **bleu** priorité.
- La fenêtre d'Atlas OS peut être fermée : avec **Rester disponible quand la fenêtre est fermée**
  (Paramètres › Téléphone, activé par défaut), le PC garde une petite veille près de l'horloge. Il
  envoie alors le plan tel qu'il était à la fermeture. Le PC doit rester allumé.
- Hors de portée du PC, tu vois la **dernière copie reçue**, avec l'heure de la copie. Au-delà de
  **24 h** sans synchro, un bandeau jaune te prévient.
- **Rappel du matin** : à 07:30 par défaut, règle l'heure dans **Réglages** (− et +, par 5 minutes ;
  maintiens pour aller vite). Il est programmé sur le téléphone pour les 7 prochains jours à partir de
  la dernière copie, donc il sonne PC éteint et en mode avion. Un jour sans travail prévu ne sonne pas.
  Android te demande l'autorisation d'envoyer des notifications.
- L'onglet **28 jours** montre la charge des 7 premiers jours, puis chaque jour. En bas, **Ne rentre
  pas encore** liste les tâches qui dépassent la période (il faut pour cela une version d'Atlas OS
  plus récente que la 1.4.2).
- Si le PC a changé d'adresse, l'appli le cherche sur le Wi-Fi (cela peut prendre quelques
  secondes). Sinon : **Changer l'adresse**.

Avec Atlas OS 1.5.5 ou plus récent, Aujourd’hui, 28 jours et les widgets marquent aussi les tâches
lourdes et légères (à partir d’Atlas OS 1.5.6, les moyennes aussi), et une tâche laissée « Pas fini »
affiche **Reprise** avec sa note. Les notes des projets verrouillés ne sont jamais envoyées.

### Terminé

Dans **Aujourd'hui**, touche le cercle (ou **Terminé**) quand une tâche est faite. La ligne reste dans
la liste, grisée, avec « Terminée » et le temps travaillé ; rien ne vient la remplacer et ses minutes
comptent dans la journée. L'anneau montre les minutes prévues des tâches terminées sur les minutes
prévues du jour, avec « 2/4 faites ». Une tâche laissée « Pas fini » reste dans la journée en « À
reprendre » avec sa note et le temps restant : elle est dans le total, jamais comptée comme faite.
Une validation peut être annulée pendant quelques secondes.

Quand il ne reste plus rien à faire, Pip annonce **Journée terminée** (tout est fait) ou **Journée
bouclée** (des tâches à reprendre, rappelées dessous). **J'en veux plus** prend la tâche suivante du
plan.

« Terminé » revient au PC à la synchro suivante (**Atlas OS 1.6.0 ou plus récent**). Avec un Atlas OS
plus ancien, les boutons sont cachés et l'appli dit « Mets à jour Atlas OS » ; rien n'est perdu et
rien ne plante.

### Pas fini

Touche une tâche (Aujourd’hui ou 28 jours), puis **Pas fini** : écris où tu en es et la prochaine
étape, et règle le temps qu’il reste. Le temps proposé est l’effort de la tâche moins ce que les
minuteurs ont déjà mesuré. Ça marche sans le PC, même en mode avion : la tâche indique **en attente
de synchro**, et Atlas OS la reçoit à la synchro suivante, avec Atlas OS ouvert sur le PC. Atlas OS
remet alors la tâche au prochain jour travaillé, avec la raison **Reprise** et ta note. Si la tâche a
aussi changé sur le PC entre-temps, les deux notes et les deux temps sont gardés.

Il faut Atlas OS 1.5.6 ou plus récent. Avec une version plus ancienne, l’appli affiche **Mets à jour
Atlas OS pour utiliser cette fonction**. Les projets verrouillés n’arrivent jamais sur le téléphone,
leurs notes non plus. Dissocier efface les notes pas encore envoyées, et le dit avant.

## Minuteur et chronomètre

L'onglet **Minuteur** reprend celui du PC.

- **Minuteur** : 25, 50 ou 90 minutes (− 5 et + 5 pour ajuster), puis la pause. **Terminer et
  enregistrer** garde le temps déjà fait.
- **Chronomètre** : il compte le temps réel, avec une pause de 10 minutes toutes les heures (réglable
  sur activé ou désactivé). Pendant la pause : **Passer la pause** ou **Reporter de 10 min**.
- Choisis **sur quoi** tu travailles parmi les tâches du plan, ou **Travail libre**. Depuis la carte
  **Maintenant**, **Chronométrer cette tâche** fait les deux d'un coup.
- Le compte continue appli fermée, et une notification prévient à la fin.
- **Historique** : les séances d'au moins une minute, par jour. Elles sont envoyées au PC à la synchro
  suivante, chiffrées, et s'ajoutent à la liste du Minuteur d'Atlas OS. Il faut **Atlas OS 1.5.0 ou
  plus récent**, ouvert. En attendant, elles sont marquées **pas encore sur le PC**.
- Dissocier le PC efface aussi cet historique du téléphone.

## Les widgets

Quatorze widgets pour l'écran d'accueil (ils suivent le thème du système, sombre ou clair, et marchent
sans le PC) :

- **Terminé aujourd'hui** (2×2, 4×2, 4×4) : ce qui est fini, avec le temps travaillé. Rien de
  fini : Pip au repos.
- **Chronomètre** (2×1, 4×2) : ▶ / ❚❚ et ■ sans ouvrir l'appli. L'horloge est le Chronometer natif
  d'Android : elle avance seule. Ce qu'il a chronométré rejoint ton historique à la prochaine ouverture.
- **Avancée du jour** (2×1, 2×2, 4×2) : l'anneau, le pourcentage et « 2/4 faites ».
- **À faire maintenant** (2×2, 4×2) : la prochaine tâche, son intensité et un bouton **Démarrer**
  qui lance le chronomètre dessus. Il remplace « Prochaine tâche ».
- **Liste du jour** (4×2, 4×4) : ta journée ; les tâches finies restent, cochées.

Les utiles : **Mon assistant** (l'humeur de Pip), **À reprendre**, **Ma semaine** (barres),
**Temps travaillé** (aujourd'hui et cette semaine), **Dernière synchro** (jaune après 24 h),
**Prochaine échéance**. Et trois bonus : **Série**, **28 jours** (carte de chaleur) et **Raccourcis**
(chrono, synchro, ouvrir l'appli). Série et 28 jours ne connaissent que les jours où l'appli a tourné
sur ce téléphone ; un jour sans rien de prévu ne fait ni ne casse une série. Il n'y a pas de
raccourci « idée » : l'appli n'a pas de capture d'idée.

Un widget ne coche jamais une tâche : un appui ouvre l'appli, où terminer reste un geste volontaire.
Pip est au repos sous 50 % de la journée, joyeux à partir de 50 %, endormi quand rien n'est prévu.

Pour les ajouter : **Réglages › Widgets** dans l'appli, ou un appui long sur l'écran d'accueil puis
**Widgets › Atlas OS**. Un appui sur un widget ouvre l'appli.

Ils se mettent à jour à chaque synchro (aussi en arrière-plan), quand une tâche se termine et au
moins toutes les demi-heures ; Android peut retarder un peu ces mises à jour pour économiser la
batterie. Les titres de tes tâches sont alors visibles sur l'écran d'accueil. Les **projets
verrouillés** n'y sont jamais, et dissocier le PC vide les widgets.

## 5. Révoquer un téléphone

- **Depuis le PC :** Paramètres › Téléphone › **Retirer** à côté du téléphone. Il ne reçoit plus
  rien. À son prochain contact, l'appli affiche **« Ce PC ne te reconnaît plus. Réapparie ton
  téléphone. »** avec un bouton **Réapparier**.
  Si c'était le dernier téléphone appairé, Atlas OS ferme son écoute sur le réseau (il ne répond
  plus à personne) : l'appli affiche alors « Je ne trouve pas ce PC » au lieu du message
  ci-dessus. C'est voulu : un PC sans téléphone appairé ne se signale pas sur le réseau.
- **Depuis le téléphone :** onglet **Réglages › Dissocier ce PC**. Le téléphone oublie sa clé. Pense
  aussi à le retirer dans Atlas OS (Paramètres › Téléphone).

## 6. Dépannage

| Message ou symptôme | Que faire |
| --- | --- |
| L'appli se ferme dès l'ouverture | Versions 0.4.0 à 0.7.0 : installe la 0.7.1 ou plus récente à la main, par-dessus, sans désinstaller. |
| « Je ne trouve pas ce PC » | Le téléphone et le PC sont-ils sur le **même Wi-Fi** (pas le réseau « invité », pas les données mobiles) ? Atlas OS est-il **ouvert** sur le PC ? L'**adresse** a peut-être changé : reprends celle affichée dans Paramètres › Téléphone. |
| Rien ne répond alors que tout est bon | **Pare-feu Windows :** la première fois qu'Atlas OS écoute sur le réseau, Windows demande l'autorisation. Choisis **Réseaux privés** et autorise. Si tu as refusé : Windows › Sécurité › Pare-feu › Autoriser une application, et coche « Privé » pour Atlas OS. Vérifie aussi que ton Wi-Fi est classé « Réseau privé ». |
| « Ce code a expiré » | Le QR code et le code de secours durent 5 minutes. Touche **Nouveau code** sur le PC, puis recommence. |
| « Ce code a déjà servi » | Un code n'appaire qu'un téléphone, une fois. Affiches-en un nouveau sur le PC. |
| « Trop d'essais » | 5 essais ratés bloquent le code, et le PC met l'adresse en pause une minute. Affiche un nouveau code, attends une minute, réessaie. |
| Le code est refusé alors qu'il est juste | Vérifie l'adresse (et son port 47613). Un code de secours n'est valable que sur le PC qui l'affiche. |
| Plusieurs adresses dans le QR code | Normal : le téléphone les essaie l'une après l'autre. |
| « Ce PC ne te reconnaît plus » | Le téléphone a été retiré dans Atlas OS : touche **Réapparier**. |
| « PC introuvable » alors qu'il est allumé | Même Wi-Fi ? Atlas OS ouvert, ou présent près de l'horloge ? Touche **Réessayer**, puis **Changer l'adresse** avec celle de Paramètres › Téléphone. |
| « Pas de Wi-Fi » | La synchro n'utilise jamais les données mobiles. |
| « Heure décalée » | Mets le téléphone **et** le PC à l'heure automatique. |
| « La synchro a échoué » juste après la mise à jour de l'appli | Vérifie que le PC a **Atlas OS 1.4.2 ou plus récent**. |

Si rien ne marche, note le message exact et le numéro de version d'Atlas OS (Paramètres) et de
l'appli (Réglages), et ouvre un ticket sur le dépôt.
