# Mettre l'application en ligne

L'application est un dossier de fichiers statiques : `dist/`. N'importe quel hébergement **HTTPS** convient. HTTPS est obligatoire, sinon ni l'installation ni le mode hors connexion ne fonctionnent.

Les chemins sont relatifs : l'application marche à la racine d'un domaine ou dans un sous-dossier.

## Option A : GitHub Pages

Gratuit pour un dépôt **public**. Pour un dépôt privé, GitHub demande une offre payante.

1. Créez un dépôt GitHub et envoyez-y ce dossier sur la branche `main`.
2. Dans le dépôt : **Settings**, **Pages**, **Source** : choisissez **GitHub Actions**.
3. À chaque envoi sur `main`, `.github/workflows/deploy.yml` lance les tests, puis met en ligne si tout réussit.
4. L'adresse est `https://<compte>.github.io/<depot>/`.

## Option B : Netlify, sans dépôt

1. Lancez `npm run build`, ou prenez le dossier `dist` déjà construit.
2. Ouvrez <https://app.netlify.com/drop> et déposez-y le dossier `dist`.
3. Créez un compte gratuit pour conserver l'adresse, que vous pouvez renommer.

## Option C : votre serveur

Copiez le contenu de `dist/` et activez HTTPS. Servez `sw.js` et `index.html` avec `Cache-Control: no-cache`, sinon les mises à jour arriveront en retard. Le type de `manifest.webmanifest` doit être `application/manifest+json`.

## Contrôle après mise en ligne

1. Ouvrez l'adresse, puis la page « Installer et partager » : « Prête à fonctionner hors connexion » doit être coché.
2. Coupez le réseau et rechargez : l'application doit s'ouvrir.
3. Gardez la même adresse ensuite. Les parties et réglages sont liés à elle : en changer les laisserait sur l'ancienne.

## Plus tard : magasins d'applications avec Capacitor

`capacitor.config.json` est prêt. Rien n'est installé tant que ce n'est pas utile.

```bash
npm install @capacitor/core && npm install -D @capacitor/cli
npm install @capacitor/ios @capacitor/android
npm run build
npx cap add android && npx cap add ios
npx cap sync
```

Publier demande un compte développeur payant chez Apple et chez Google, et un Mac pour la version iOS. Aucune version native n'a été construite ni testée à ce jour.
