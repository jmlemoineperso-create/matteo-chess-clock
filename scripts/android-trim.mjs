/** Retire de l'application Android les fichiers qui ne servent qu'au site web. */
import { readFileSync, rmSync, writeFileSync } from 'node:fs'

const dir = 'android/app/src/main/assets/public'
for (const f of ['sw.js', '_headers', '.htaccess', '.nojekyll', 'splash', 'logo']) rmSync(`${dir}/${f}`, { recursive: true, force: true })
const page = `${dir}/index.html`
writeFileSync(page, readFileSync(page, 'utf8').replace(/^.*apple-touch-startup-image.*\n/gm, ''))
