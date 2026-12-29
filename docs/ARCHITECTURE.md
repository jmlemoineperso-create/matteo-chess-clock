# Architecture

```
src/engine/   Moteur pur : aucun accès au navigateur, testable seul
src/app/      Contrôleur de partie, réglages, sons, écran allumé, PWA
src/data/     localStorage, IndexedDB, export, analyse
src/themes/   Illustrations vectorielles et motifs calculés
src/ui/       Écrans React
scripts/      Service worker, icônes, sauvegarde
tests/        unit : moteur ; e2e : application complète
```

## Principe du moteur

`src/engine/engine.ts` ne décrémente jamais un compteur. Il garde la réserve au début du tour et l'instant de départ, puis calcule :

```
restant = réserve - (temps écoulé - délai éventuel)
```

- **Instant de l'appui** : on utilise l'horodatage de l'événement tactile, pas le moment où le code le traite. Un appui antérieur à la chute reste valable même si l'appareil a ralenti.
- **Chute du drapeau** : datée au calcul, pas à la vérification.
- **Affichage** : arrondi vers le haut. 0:00 n'apparaît qu'à la chute.

## Règles de calcul

| Mode | Après un coup |
|---|---|
| Fischer | réserve + incrément. L'incrément du premier coup est crédité au départ. |
| Bronstein | réserve + min(temps utilisé, délai). Départ à temps + délai. |
| Délai simple | rien à ajouter : le délai n'a jamais été débité. |
| Sablier | le temps utilisé passe à l'adversaire. |
| Temps par coup | la réserve repart au temps plein. |
| Périodes | le temps suivant est ajouté dès le dernier coup requis achevé. |

Bronstein et délai simple sont équivalents : un test vérifie que le drapeau tombe au même instant.

## Références consultées

- [Règles du jeu de la FIDE, article 6 et annexes A et B](https://rcc.fide.com/fide-laws-of-chess_fulltexthtml/)
- [FIDE, matériel avec composants électroniques, mars 2026](https://handbook.fide.com/chapter/ChessEquipmentWithElectronicComponenets032026) : incrément crédité avant le premier coup, quatre périodes, arrêt des deux pendules après la chute en dernière période, ordre des chutes, son désactivable.

## Interruptions

`src/engine/time-source.ts` compare l'horloge monotone et l'horloge système. Un écart de plus d'une seconde révèle une suspension : le temps est réintégré et l'utilisateur prévenu.

## Stockage

- `localStorage` : réglages et partie en cours, enregistrée à chaque action et chaque seconde.
- `IndexedDB` : parties terminées.

## Dépendances

À l'exécution : React uniquement. Le reste ne sert qu'à construire et tester.
