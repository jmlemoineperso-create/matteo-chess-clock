import { createHash } from 'node:crypto'
import { readFileSync, readdirSync, statSync } from 'node:fs'
import { join, relative } from 'node:path'
import type { Plugin } from 'vite'

const walk = (dir: string): string[] =>
  readdirSync(dir).flatMap((f) => {
    const p = join(dir, f)
    return statSync(p).isDirectory() ? walk(p) : [p]
  })

/**
 * Émet sw.js avec la liste exacte des fichiers du build et une version dérivée
 * de leur contenu : toute modification déclenche une mise à jour, et rien d'autre.
 */
export function serviceWorker(): Plugin {
  let root = ''
  return {
    name: 'matteo-service-worker',
    apply: 'build',
    configResolved(c) {
      root = c.root
    },
    generateBundle(_, bundle) {
      const template = readFileSync(join(root, 'src/sw.js'), 'utf8')
      const hash = createHash('sha256').update(template)
      // Les écrans de lancement iOS sont lus par le système à l'installation : inutile de les stocker.
      const publicFiles = walk(join(root, 'public')).filter((f) => !/splash|logo[\\/]|_headers|\.nojekyll|\.htaccess/.test(f))
      for (const f of publicFiles) hash.update(readFileSync(f))
      for (const [name, item] of Object.entries(bundle)) {
        hash.update(name)
        hash.update(item.type === 'chunk' ? item.code : item.source)
      }
      const files = [
        './',
        ...Object.keys(bundle).filter((f) => f !== 'index.html' && !f.endsWith('.map')),
        ...publicFiles.map((f) => relative(join(root, 'public'), f).replaceAll('\\', '/')),
      ]
      this.emitFile({
        type: 'asset',
        fileName: 'sw.js',
        source: template
          .replace('__VERSION__', hash.digest('hex').slice(0, 12))
          .replace('__FILES__', JSON.stringify([...new Set(files)], null, 2)),
      })
    },
  }
}
