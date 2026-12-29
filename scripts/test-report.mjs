/** Rédige docs/RAPPORT-TESTS.md à partir des résultats JSON. Usage : node scripts/test-report.mjs unit.json e2e.json */
import { readFileSync, writeFileSync } from 'node:fs'
const unit = JSON.parse(readFileSync(process.argv[2], 'utf8'))
const e2e = JSON.parse(readFileSync(process.argv[3], 'utf8'))
const u = unit.testResults.flatMap((f) => f.assertionResults)
const groups = Map.groupBy(u, (t) => t.ancestorTitles[0])
const specs = []
const walk = (s) => { s.specs?.forEach((x) => x.tests.forEach((t) => specs.push({ title: x.title, project: t.projectName, ok: x.ok }))); s.suites?.forEach(walk) }
e2e.suites.forEach(walk)
const others = ['safari', 'firefox'].map((n) => [n, specs.filter((s) => s.project === n)]).filter(([, l]) => l.length)
const chromium = specs.filter((s) => s.project !== 'safari' && s.project !== 'firefox')
const flows = specs.filter((s) => s.project === 'parcours')
const screens = Map.groupBy(chromium.filter((s) => s.project !== 'parcours'), (s) => s.project)
const mark = (ok) => (ok ? 'Réussi' : '**Échec**')
const okU = u.filter((t) => t.status === 'passed').length
const okE = chromium.filter((s) => s.ok).length
writeFileSync('docs/RAPPORT-TESTS.md', `# Rapport de tests

Série du ${new Date(unit.startTime).toLocaleDateString('fr-FR', { dateStyle: 'long', timeZone: 'Europe/Paris' })}.

| Série | Réussis | Total |
|---|---|---|
| Moteur, horloge simulée | ${okU} | ${u.length} |
| Application complète dans Chromium | ${okE} | ${chromium.length} |${others.map(([n, l]) => `\n| Application complète dans ${n === 'safari' ? 'WebKit, moteur de Safari' : 'Firefox'} | ${l.filter((s) => s.ok).length} | ${l.length} |`).join('')}

## Ce qui n'a pas été testé

- **Aucun appareil réel** : les formats iPhone, iPad et Android sont simulés à leurs dimensions. WebKit sous Linux est le moteur de Safari, pas Safari lui-même.
- **Veille de l'appareil** : simulée par un écart entre les deux horloges, pas par une vraie mise en veille.
- **Sons, vibrations et maintien de l'écran allumé** : à vérifier à la main sur chaque appareil.

## Moteur

${[...groups].map(([g, t]) => `**${g}** (${t.length})\n\n${t.map((x) => `- ${mark(x.status === 'passed')} : ${x.title}`).join('\n')}`).join('\n\n')}

## Parcours dans l'application

${flows.map((s) => `- ${mark(s.ok)} : ${s.title}`).join('\n')}

## Formats d'écran

Sur chaque format, les six thèmes sont vérifiés : rien ne dépasse, les chiffres ne recouvrent aucun texte à 1:30:30, un appui dans un coin de la zone compte, les boutons mesurent au moins 40 px. Aucune page ne déborde en largeur.

| Format | Résultat |
|---|---|
${[...screens].map(([p, t]) => `| ${p} | ${t.filter((x) => x.ok).length} sur ${t.length} |`).join('\n')}
`)
console.log(okU, u.length, okE, chromium.length)
