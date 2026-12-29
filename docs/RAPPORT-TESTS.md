# Rapport de tests

Série du 29 décembre 2026.

| Série | Réussis | Total |
|---|---|---|
| Moteur, horloge simulée | 66 | 66 |
| Application complète dans Chromium | 98 | 98 |
| Application complète dans WebKit, moteur de Safari (format iPhone 15) | 35 | 35 |
| Application complète dans Firefox (ordinateur) | 35 | 35 |
| Interface Android, avec le vrai pont Capacitor et une fausse partie Java | 4 | 4 |

L'APK a été construit, signé et contrôlé (signature v2, alignement, autorisations). Il n'a été lancé sur aucun téléphone ni émulateur.

## Ce qui n'a pas été testé

- **Aucun appareil réel** : les formats iPhone, iPad et Android sont simulés à leurs dimensions. WebKit sous Linux est le moteur de Safari, pas Safari lui-même.
- **Veille de l'appareil** : simulée par un écart entre les deux horloges, pas par une vraie mise en veille.
- **Sons, vibrations et maintien de l'écran allumé** : à vérifier à la main sur chaque appareil.

## Moteur

**démarrage et alternance** (4)

- Réussi : ne décompte rien tant que la partie n'a pas commencé
- Réussi : se lance par l'appui de l'adversaire du premier joueur
- Réussi : respecte le joueur qui commence
- Réussi : un seul compteur tourne, et les coups sont comptés

**Fischer** (3)

- Réussi : crédite le bonus dès le premier coup, puis après chaque coup
- Réussi : est cumulatif : jouer plus vite que le bonus fait gagner du temps
- Réussi : peut ignorer le bonus du premier coup

**Bronstein** (4)

- Réussi : rembourse le temps utilisé quand il est inférieur au délai
- Réussi : rembourse au plus le délai
- Réussi : ne fait jamais gagner de temps
- Réussi : conserve le remboursement après une correction en pause

**délai simple** (4)

- Réussi : ne touche pas au temps principal pendant le délai
- Réussi : rend un délai complet à chaque coup, sans cumul
- Réussi : une correction en pause ne redonne pas de délai
- Réussi : équivaut au Bronstein : même instant de chute, réserve décalée du délai

**sablier** (2)

- Réussi : transfère en continu le temps à l'adversaire
- Réussi : conserve le total, même à la chute du drapeau et après correction

**temps par coup** (1)

- Réussi : repart du temps plein à chaque coup, sans report

**cadences asymétriques et Armageddon** (2)

- Réussi : gère des temps et des incréments propres à chaque joueur
- Réussi : Armageddon 5 contre 4 : +3 s à partir du 61e coup seulement

**cadences multiséquences** (5)

- Réussi : ajoute le temps au coup exact de chaque contrôle
- Réussi : applique l'incrément propre à chaque période
- Réussi : garde Bronstein et délai simple équivalents au changement de délai
- Réussi : un drapeau tombe si les coups requis ne sont pas joués
- Réussi : corriger le nombre de coups change la période, pas le temps

**fin du temps** (6)

- Réussi : date la chute à l'instant exact, même constatée en retard
- Réussi : ne tombe pas une milliseconde trop tôt
- Réussi : refuse un appui postérieur à la chute
- Réussi : accepte un appui antérieur à la chute, traité en retard
- Réussi : peut laisser tourner l'adversaire et retient l'ordre des chutes
- Réussi : un incrément ne relève pas un drapeau tombé

**pause, corrections, commandes** (5)

- Réussi : la pause fige tout, la reprise ne perd rien
- Réussi : refuse de corriger un temps pendant la marche
- Réussi : rendre du temps après la chute relève le drapeau et met en pause
- Réussi : donner le trait ne compte pas de coup
- Réussi : terminer arrête la pendule et conserve la durée totale

**appuis rapides et simultanés** (3)

- Réussi : un double appui ne compte qu’un coup
- Réussi : appuis simultanés : un seul coup, quel que soit l’ordre reçu
- Réussi : accepte une vraie riposte rapide

**indépendance vis-à-vis du rafraîchissement** (2)

- Réussi : 10 000 vérifications ou aucune donnent le même résultat
- Réussi : aucune dérive sur une partie longue : bilan exact

**interruption** (2)

- Réussi : rend exactement le temps perdu, y compris si le drapeau est tombé pendant
- Réussi : un état figé se sérialise et se restaure à l’identique

**affichage du temps** (15)

- Réussi : 300000 ms -> 5:00
- Réussi : 299999 ms -> 5:00
- Réussi : 299000 ms -> 4:59
- Réussi : 3600000 ms -> 1:00:00
- Réussi : 5400000 ms -> 1:30:00
- Réussi : 20001 ms -> 0:21
- Réussi : 20000 ms -> 20.0
- Réussi : 9940 ms -> 10.0
- Réussi : 9900 ms -> 9.9
- Réussi : 1 ms -> 0.1
- Réussi : 0 ms -> 0.0
- Réussi : -5 ms -> 0.0
- Réussi : sans dixièmes, 0:00 seulement à la chute
- Réussi : seuil des dixièmes au-delà d’une minute
- Réussi : durées

**bibliothèque de cadences** (4)

- Réussi : contient toutes les cadences demandées et chacune est valide
- Réussi : classe selon les définitions FIDE
- Réussi : refuse les cadences incohérentes
- Réussi : décrit les cadences en français

**référence temporelle** (4)

- Réussi : n'annonce rien en marche normale, ni pour un petit réglage d'heure
- Réussi : détecte une veille où l’horloge monotone s’est arrêtée et réintègre le temps
- Réussi : ignore un recul de l’horloge système
- Réussi : utilise l’horodatage de l’appui, sauf valeur aberrante

## Parcours dans l'application

Résultats dans Chromium. Les mêmes parcours réussissent dans WebKit et Firefox.

- Réussi : veille de l’appareil : temps réintégré, signalé et remboursable
- Réussi : veille avec l’option de mise en pause
- Réussi : passage en arrière-plan
- Réussi : rechargement accidentel : partie retrouvée, l’utilisateur tranche
- Réussi : rechargement : décompter l’absence
- Réussi : rotation de l’écran pendant la partie
- Réussi : le bouton Retour ne quitte pas une pendule en marche
- Réussi : hors connexion : ouverture, jeu et statistiques
- Réussi : manifeste et icônes complets
- Réussi : partie enregistrée, analysée, exportée puis supprimée
- Réussi : créer, mettre en favori, modifier et supprimer une cadence à périodes
- Réussi : réglages appliqués et conservés
- Réussi : les réglages d’une partie en pause restent accessibles, la partie est conservée
- Réussi : horloge intérieure
- Réussi : données abîmées : l’application s’ouvre quand même
- Réussi : un défi manqué affiche son bilan, sans disparaître au premier effleurement
- Réussi : un fil d’exécution bloqué ne fausse pas la mesure
- Réussi : démarrage, alternance et incrément
- Réussi : double appui et mauvais compteur sans effet
- Réussi : appuis simultanés : un seul coup compté
- Réussi : pause, reprise, dixièmes et chute du drapeau
- Réussi : délai simple affiché, puis temps principal
- Réussi : sablier : le temps passe d’un joueur à l’autre
- Réussi : corriger les temps, les coups et le trait
- Réussi : annuler la dernière pression
- Réussi : verrouillage de compétition
- Réussi : raccourcis clavier
- Réussi : défi : adversaire simulé, réussite et historique

## Formats d'écran

Sur chaque format, les six thèmes sont vérifiés : rien ne dépasse, les chiffres ne recouvrent aucun texte à 1:30:30, un appui dans un coin de la zone compte, les boutons mesurent au moins 40 px. Aucune page ne déborde en largeur.

| Format | Résultat |
|---|---|
| iphone-se | 7 sur 7 |
| iphone-16 | 7 sur 7 |
| iphone-16-paysage | 7 sur 7 |
| android | 7 sur 7 |
| android-paysage | 7 sur 7 |
| ipad | 7 sur 7 |
| ipad-paysage | 7 sur 7 |
| tablette-android | 7 sur 7 |
| ordinateur | 7 sur 7 |
| grand-ecran | 7 sur 7 |
