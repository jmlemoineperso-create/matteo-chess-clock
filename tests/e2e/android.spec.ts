import { readFileSync } from 'node:fs'
import { expect, test } from '@playwright/test'
import { zone } from './helpers'

/**
 * L'interface dans l'application Android : le vrai pont JavaScript de Capacitor, avec une fausse partie Java
 * qui note les appels reçus. Ne remplace pas un essai sur téléphone.
 */
const bridge = readFileSync('node_modules/@capacitor/android/capacitor/src/main/assets/native-bridge.js', 'utf8')
const methods = ['ready', 'keepAwake', 'toggleImmersive', 'saveFile', 'leave'].map((name) => ({ name, rtype: 'promise' }))

declare global {
  interface Window { calls: { methodName: string; options: Record<string, unknown> }[] }
}

test.skip(({ browserName }) => browserName !== 'chromium', 'Android affiche toujours l’application avec Chromium')

test.beforeEach(async ({ page }) => {
  await page.addInitScript((m) => {
    window.calls = []
    Object.assign(window, {
      androidBridge: {
        postMessage(raw: string) {
          const c = JSON.parse(raw)
          if (c.pluginId !== 'Matteo') return
          window.calls.push(c)
          const cap = (window as unknown as { Capacitor: { fromNative(r: unknown): void } }).Capacitor
          setTimeout(() => cap.fromNative({ callbackId: c.callbackId, pluginId: c.pluginId, methodName: c.methodName, success: true, data: { saved: true, on: true } }))
        },
      },
      Capacitor: { PluginHeaders: [{ name: 'Matteo', methods: m }] },
    })
  }, methods)
  await page.addInitScript(bridge)
  await page.goto('/')
})

const names = (page: import('@playwright/test').Page) => page.evaluate(() => window.calls.map((c) => c.methodName))
const pressBack = (page: import('@playwright/test').Page) => page.evaluate(() => void dispatchEvent(new Event('matteoBack')))

test('Android : démarre, sans service worker ni conseils d’installation web', async ({ page }) => {
  await expect.poll(() => names(page)).toContain('ready')
  expect(await page.evaluate(async () => (await navigator.serviceWorker.getRegistrations()).length)).toBe(0)
  await page.goto('/#/installer')
  await expect(page.getByRole('heading', { name: 'État de l’application' })).toBeVisible()
  await expect(page.getByText('Version 1.', { exact: false })).toBeVisible()
  await expect(page.getByText('Ouvrez le lien dans Safari.')).toHaveCount(0)
})

test('Android : Retour quitte depuis l’accueil, jamais pendant une pendule qui tourne', async ({ page }) => {
  await pressBack(page)
  await expect.poll(() => names(page)).toContain('leave')
  await page.evaluate(() => { location.hash = '/pendule' })
  await page.getByTestId('start').tap()
  await expect.poll(() => page.evaluate(() => window.calls.filter((c) => c.methodName === 'keepAwake').at(-1)?.options.on)).toBe(true)
  await pressBack(page)
  await page.waitForTimeout(200)
  expect(await page.evaluate(() => location.hash)).toBe('#/pendule')
})

test('Android : Retour ferme d’abord la boîte ouverte, et l’export passe par Android', async ({ page }) => {
  await page.evaluate(() => { location.hash = '/pendule' })
  await page.getByTestId('start').tap()
  for (const side of ['white', 'black'] as const) {
    await page.waitForTimeout(250)
    await zone(page, side).tap()
  }
  await page.getByTestId('pause').tap()
  await page.getByText('Terminer').tap()
  await page.getByRole('dialog').getByRole('button', { name: 'Terminer' }).tap()
  await page.getByText('Victoire des Blancs').tap()
  await page.evaluate(() => { location.hash = '/statistiques' })
  await page.getByRole('button', { name: 'Exporter' }).tap()
  await page.getByRole('button', { name: 'JSON complet' }).tap()
  await expect.poll(() => names(page)).toContain('saveFile')
  const sent = await page.evaluate(() => window.calls.find((c) => c.methodName === 'saveFile')!.options)
  expect(JSON.parse(sent.content as string).parties).toHaveLength(1)
  await pressBack(page)
  await expect(page.getByRole('dialog')).toHaveCount(0)
  expect(await page.evaluate(() => location.hash)).toBe('#/statistiques')
})

test('Android : Retour revient à la page précédente', async ({ page }) => {
  await page.evaluate(() => { location.hash = '/themes' })
  await expect(page.getByRole('heading', { level: 1 })).toBeVisible()
  await pressBack(page)
  await expect.poll(() => page.evaluate(() => location.hash)).not.toBe('#/themes')
})
