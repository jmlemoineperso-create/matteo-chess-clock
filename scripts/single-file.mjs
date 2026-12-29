/** Réunit dist-single en un seul fichier HTML autonome : dist-single/apercu.html */
import { readFileSync, writeFileSync } from 'node:fs'
const read = (f) => readFileSync(`dist-single/${f}`, 'utf8')
let html = read('index.html')
html = html
  .replace(/ *<link rel="(?:apple-touch-startup-image|manifest|icon|apple-touch-icon)"[^>]*>\n?/g, '')
  .replace(/<link rel="stylesheet"[^>]*href="\.\/([^"]+)"[^>]*>/, (_, f) => `<style>${read(f)}</style>`)
let script = ''
html = html.replace(/<script type="module"[^>]*src="\.\/([^"]+)"[^>]*><\/script>/, (_, f) => {
  script = read(f).replaceAll('</script', '<\\/script')
  return ''
})
html = html.replace('</body>', () => `<script type="module">${script}</script></body>`)
html = html.replace('</title>', () => '</title>\n<meta name="claude:search" content="Pendule d\'échecs à deux zones tactiles, avec cadences, modes Fischer, Bronstein, délai et sablier, six thèmes graphiques, entraînement et statistiques. Chess clock app, chess timer.">')
writeFileSync('dist-single/apercu.html', html)
