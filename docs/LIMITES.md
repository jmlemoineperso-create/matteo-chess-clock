# Limites techniques

## Ce qu'une page web ne peut pas garantir

| Sujet | Limite | Ce que fait l'application |
|---|---|---|
| Écran verrouillé ou veille | Le système peut suspendre la page. L'horloge monotone du navigateur peut alors s'arrêter. | Elle compare avec l'horloge de l'appareil, réintègre le temps manquant, **prévient** et propose de le rendre. |
| Changement d'heure manuel | Avancer l'heure de l'appareil pendant une partie ressemble à une veille. | Même avertissement, même bouton « Rendre ce temps ». Un recul de l'heure est ignoré. |
| Arrière-plan | Aucun son ni vibration garantis. La chute du drapeau peut n'être affichée qu'au retour. | L'instant exact de la chute est recalculé. |
| Rechargement ou fermeture | La mesure ne peut pas être continue. | La partie revient **en pause**. Vous choisissez de décompter ou non l'absence. L'annulation des coups précédents n'est plus possible. |
| Écran allumé | iPhone et iPad installés : iOS 18.4 minimum. L'économie d'énergie peut refuser. | Le menu de la partie signale le refus. Désactivez alors la mise en veille automatique. |

## Par plateforme

- **iPhone et iPad** : pas de vibration depuis le web. Pas de plein écran par bouton sur iPhone, mais l'application installée s'affiche sans barre de navigateur. Le mode silencieux de l'appareil peut couper les sons.
- **Android, version APK** : l'écran allumé, le plein écran et l'enregistrement des fichiers passent par Android. La taille de texte du système n'est pas appliquée. L'autorisation Internet est déclarée car le composant d'affichage d'Android l'exige habituellement ; l'application ne contacte aucun serveur. Les données ne sont pas incluses dans la sauvegarde Google.
- **Installation d'un APK** : Google étend progressivement, à partir de janvier 2027, la vérification des développeurs aux applications installées hors du Play Store. Android pourra demander une confirmation supplémentaire. La version web n'est pas concernée.
- **Luminosité** : une page web ne peut qu'assombrir son affichage, pas dépasser le réglage de l'appareil.
- **Orientation** : l'application suit l'appareil. Elle ne verrouille pas la rotation ; choisissez « Face à face » ou « Côte à côte » dans les réglages pour fixer la disposition.
- **Stockage** : les données restent dans le navigateur de chaque appareil, sans synchronisation. Effacer les données du site les supprime, et le système peut le faire s'il manque de place. Exportez l'historique qui compte.
- **Deux onglets** ouverts ensemble partagent la même sauvegarde de partie : n'en utilisez qu'un.

## Précision

- Les calculs n'accumulent pas d'arrondis : le temps restant est recalculé depuis l'instant de l'appui.
- La précision réelle est celle de l'horloge de l'appareil et de son écran tactile. Elle n'a pas été mesurée en laboratoire.
- Deux appuis à moins de 120 ms d'intervalle sont considérés comme simultanés : seul celui du joueur au trait compte.

## Homologation

L'application **n'est pas homologuée par la FIDE**. En tournoi officiel, utilisez la pendule de l'organisateur.
