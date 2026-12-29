/**
 * Génère toutes les déclinaisons du logo à partir du dessin vectoriel de l'application.
 * Usage : npm run assets (nécessite Chromium : npx playwright install chromium)
 */
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs'
import { chromium } from '@playwright/test'
import { createElement as h } from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import { createServer } from 'vite'

const vite = await createServer({ server: { middlewareMode: true }, appType: 'custom', logLevel: 'error' })
const { Emblem, HeadArt, CrownArt, LOGO_RAMP } = await vite.ssrLoadModule('/src/themes/Heads.tsx')
const { WOLF } = await vite.ssrLoadModule('/src/themes/facets.ts')

const NIGHT = '#0a1326'
const font = readFileSync('node_modules/@fontsource/barlow-condensed/files/barlow-condensed-latin-700-italic.woff2').toString('base64')
const face = `<style>@font-face{font-family:MW;src:url(data:font/woff2;base64,${font}) format('woff2')}</style>`
const inner = (mono) => renderToStaticMarkup(h(Emblem, { mono })).replace(/^<svg[^>]*>/, '').replace(/<\/svg>$/, '')
const svg = (box, body) => `<svg xmlns="http://www.w3.org/2000/svg" viewBox="${box}">${body}</svg>`

const emblem = (mono) => svg('-20 -30 240 240', inner(mono))
/** Logo complet : emblème, prénom, filet de calandre. */
const logo = (ink, accent, mono) =>
  svg('0 0 760 260', `${face}<g transform="translate(20 34)">${inner(mono)}</g>
    <g transform="translate(268 0)" font-family="MW"><text y="158" font-size="150" letter-spacing="6" fill="${ink}">MATTEO</text>
    <path d="M0 178H440L434 186H-6Z" fill="${accent}"/><text y="222" font-size="38" letter-spacing="5" fill="${accent}">CHESS CLOCK PRO</text></g>`)

const head = renderToStaticMarkup(h('g', null,
  h(HeadArt, { head: WOLF, ramp: LOGO_RAMP, eye: '#29b6ff', nose: '#050a14' }),
  h(CrownArt, { light: '#f3f7fc', dark: '#b9c8da', band: '#29b6ff' })))
const plate = '<radialGradient id="g" cx=".5" cy=".38" r=".75"><stop offset="0" stop-color="#1d3a6b"/><stop offset="1" stop-color="#0a1326"/></radialGradient>'
/** `part` : portion de l'icône occupée par le dessin (80 % au plus pour une icône masquable). */
const icon = (part, radius = 0) => {
  const k = (100 * part) / 212
  return svg('0 0 100 100', `<defs>${plate}</defs><rect width="100" height="100" rx="${radius}" fill="url(#g)"/>
    <g transform="translate(${50 - 100 * k} ${50 - 82 * k}) scale(${k})">${head}</g>`)
}
const splash = (w, hgt) => {
  const s = Math.min(w, hgt)
  const e = s * 0.52
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${w} ${hgt}">${face}<rect width="${w}" height="${hgt}" fill="${NIGHT}"/>
    <svg x="${(w - e) / 2}" y="${hgt / 2 - e * 0.78}" width="${e}" height="${e}" viewBox="-20 -30 240 240">${inner()}</svg>
    <g font-family="MW" text-anchor="middle"><text x="${w / 2}" y="${hgt / 2 + e * 0.52}" font-size="${s * 0.17}" letter-spacing="${s * 0.007}" fill="#eef4fc">MATTEO</text>
    <text x="${w / 2}" y="${hgt / 2 + e * 0.67}" font-size="${s * 0.048}" letter-spacing="${s * 0.006}" fill="#38b6ff">CHESS CLOCK PRO</text></g></svg>`
}

const browser = await chromium.launch(process.env.PW_CHROMIUM ? { executablePath: process.env.PW_CHROMIUM } : {})
const page = await browser.newPage()
async function png(markup, w, hgt = w) {
  await page.setViewportSize({ width: w, height: hgt })
  await page.setContent(`<style>*{margin:0}svg{display:block}body>svg{width:${w}px;height:${hgt}px}</style>${markup}`)
  await page.evaluate(() => document.fonts.ready)
  return page.screenshot({ omitBackground: true })
}
/** Conteneur ICO : une image PNG par taille. */
function ico(images) {
  const header = Buffer.alloc(6 + 16 * images.length)
  header.writeUInt16LE(1, 2)
  header.writeUInt16LE(images.length, 4)
  let offset = header.length
  images.forEach(([size, data], i) => {
    const at = 6 + 16 * i
    header.writeUInt8(size % 256, at)
    header.writeUInt8(size % 256, at + 1)
    header.writeUInt16LE(1, at + 4)
    header.writeUInt16LE(32, at + 6)
    header.writeUInt32LE(data.length, at + 8)
    header.writeUInt32LE(offset, at + 12)
    offset += data.length
  })
  return Buffer.concat([header, ...images.map(([, d]) => d)])
}

for (const d of ['icons', 'logo', 'splash']) mkdirSync(`public/${d}`, { recursive: true })
const out = (f, data) => writeFileSync(`public/${f}`, data)

out('favicon.svg', icon(0.92, 20))
const small = []
for (const s of [16, 32, 48]) small.push([s, await png(icon(0.96, 20), s)])
out('favicon.ico', ico(small))
const win = []
for (const s of [16, 32, 48, 64, 128, 256]) win.push([s, await png(icon(0.92, 20), s)])
out('logo/matteo-windows.ico', ico(win))
for (const s of [192, 512]) {
  out(`icons/icon-${s}.png`, await png(icon(0.86, 20), s))
  out(`icons/maskable-${s}.png`, await png(icon(0.64), s))
}
// Android natif : zone sûre de 66/108 pour l'icône adaptative, de 2/3 pour l'écran de lancement.
const RES = 'android/app/src/main/res'
const res = (f, data) => {
  mkdirSync(`${RES}/${f.split('/')[0]}`, { recursive: true })
  writeFileSync(`${RES}/${f}`, data)
}
for (const [dpi, k] of [['mdpi', 1], ['hdpi', 1.5], ['xhdpi', 2], ['xxhdpi', 3], ['xxxhdpi', 4]]) {
  res(`mipmap-${dpi}/ic_launcher.png`, await png(icon(0.86, 20), 48 * k))
  res(`mipmap-${dpi}/ic_launcher_round.png`, await png(icon(0.66, 50), 48 * k))
  res(`mipmap-${dpi}/ic_launcher_foreground.png`, await png(icon(0.49), 108 * k))
  res(`mipmap-${dpi}/ic_launcher_monochrome.png`, await png(svg('-108 -118 416 416', inner('#ffffff')), 108 * k))
  res(`drawable-${dpi}/splash_icon.png`, await png(svg('-90 -100 380 380', inner()), 288 * k))
}
out('icons/monochrome-512.png', await png(emblem('#ffffff'), 512))
out('icons/apple-touch-icon.png', await png(icon(0.8), 180))
out('logo/matteo-icon-1024.png', await png(icon(0.8), 1024))
for (const [name, args] of Object.entries({ couleur: ['#eef4fc', '#38b6ff'], 'couleur-fond-clair': ['#0a1326', '#0b6fb8'], blanc: ['#fff', '#fff', '#fff'], noir: ['#000', '#000', '#000'] })) {
  let art = logo(...args)
  // Sur fond clair, une couronne argentée disparaîtrait.
  if (name === 'couleur-fond-clair') art = art.replaceAll('#f3f7fc', '#0b6fb8').replaceAll('#b9c8da', '#084a7d')
  out(`logo/matteo-logo-${name}.svg`, art)
  out(`logo/matteo-logo-${name}.png`, await png(art, 1520, 520))
}
for (const [name, mono] of [['couleur'], ['blanc', '#fff'], ['noir', '#000']]) {
  out(`logo/matteo-embleme-${name}.svg`, emblem(mono))
  out(`logo/matteo-embleme-${name}.png`, await png(emblem(mono), 1024))
}

// iPhone et iPad : largeur, hauteur (points) et densité, en portrait.
const DEVICES = [
  [375, 667, 2], [414, 736, 3], [375, 812, 3], [414, 896, 2], [414, 896, 3], [390, 844, 3], [428, 926, 3], [393, 852, 3],
  [430, 932, 3], [402, 874, 3], [440, 956, 3], [420, 912, 3], [744, 1133, 2], [768, 1024, 2], [810, 1080, 2], [820, 1180, 2],
  [834, 1112, 2], [834, 1194, 2], [834, 1210, 2], [1024, 1366, 2], [1032, 1376, 2],
]
const links = []
for (const [w, hgt, r] of DEVICES)
  for (const [o, a, b] of [['portrait', w, hgt], ['landscape', hgt, w]]) {
    const file = `splash/${a * r}x${b * r}.png`
    out(file, await png(splash(a * r, b * r), a * r, b * r))
    links.push(`    <link rel="apple-touch-startup-image" media="(device-width: ${w}px) and (device-height: ${hgt}px) and (-webkit-device-pixel-ratio: ${r}) and (orientation: ${o})" href="./${file}" />`)
  }
const html = readFileSync('index.html', 'utf8')
writeFileSync('index.html', html.replace(/ *<!-- splash -->[\s\S]*?(?=\n    <style>)/, `    <!-- splash -->\n${links.join('\n')}`))

await browser.close()
await vite.close()
