# MATTEO — CHESS CLOCK PRO

Pendule d'échecs précise, gratuite, sans compte et sans publicité. Elle s'installe sur téléphone, tablette et ordinateur, et fonctionne hors connexion.

*Designed for Matteo.*

![Logo](public/logo/matteo-logo-couleur.png)

## Ce qu'elle fait

- **Pendule** : deux grandes zones tactiles, tête-bêche en portrait, côte à côte en paysage.
- **Modes** : temps simple, Fischer, Bronstein, délai simple, sablier, temps par coup, asymétrique, Armageddon, plusieurs périodes.
- **Cadences** : 31 cadences prêtes, favoris, et autant de cadences personnelles que vous voulez.
- **Compétition** : verrouillage des réglages et corrections réservées à un appui maintenu.
- **Six thèmes** : Championship, Wolf Edition, Nitro Racing, Bear Power, Jurassic, Quantum.
- **Statistiques** : temps par coup, graphiques, export CSV et JSON. Tout reste sur l'appareil.
- **Entraînement** : cinq défis avec adversaire simulé, horloge intérieure, parties à handicap.

L'application n'est pas homologuée par la FIDE.

## Démarrer

Il faut [Node.js](https://nodejs.org) 20.19 ou plus récent.

```bash
npm install
npm run dev        # développement
npm run build      # version à mettre en ligne, dans dist/
npm run preview    # essayer cette version sur http://localhost:4173
```

## Tester

```bash
npm test                          # moteur, horloge simulée
npx playwright install            # une seule fois
npm run build && npm run test:e2e # parcours complets et écrans
BROWSERS=all npm run test:e2e     # ajoute WebKit (Safari) et Firefox
```

Résultats de la dernière série : [docs/RAPPORT-TESTS.md](docs/RAPPORT-TESTS.md).

## Documentation

- [Installer sur iPhone, Android, Windows et Mac](docs/INSTALLATION.md)
- [Mettre en ligne en HTTPS](docs/DEPLOIEMENT.md)
- [Limites techniques](docs/LIMITES.md)
- [Architecture et règles de calcul](docs/ARCHITECTURE.md)

## Raccourcis clavier

| Touche | Action |
|---|---|
| Espace | Appuyer pour le joueur au trait |
| ← ou Q | Zone de gauche ou du haut |
| → ou M | Zone de droite ou du bas |
| P | Pause et reprise |
| Z | Annuler la dernière pression |
| F | Plein écran |
| Échap | Pause, puis menu |

## Licences

Illustrations et logo : dessins originaux de ce projet. Polices sous licence OFL 1.1 : Barlow, Barlow Condensed, Saira, Big Shoulders, Azeret Mono et [DSEG](https://github.com/keshikan/DSEG).
