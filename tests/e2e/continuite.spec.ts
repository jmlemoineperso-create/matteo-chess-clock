import { expect, test } from '@playwright/test'
import { control, open, time, zone } from './helpers'

const seconds = async (page: import('@playwright/test').Page, side: 'white' | 'black') => {
  const [m, s] = (await time(page, side).textContent())!.split(':').map(Number)
  return m * 60 + s
}
/** Avance l'horloge système seule : c'est ce que voit la page après une mise en veille. */
const sleepDevice = async (page: import('@playwright/test').Page, ms: number) =>
  page.evaluate((x) => { (window as unknown as { skew: number }).skew += x }, ms)

test.beforeEach(async ({ page }) => {
  await page.addInitScript(() => {
    const w = window as unknown as { skew: number }
    w.skew = 0
    const real = Date.now.bind(Date)
    Date.now = () => real() + w.skew
  })
})

test('veille de l’appareil : temps réintégré, signalé et remboursable', async ({ page }) => {
  await open(page, { control: control(5) })
  await page.getByTestId('start').tap()
  await sleepDevice(page, 45_000)
  await expect(page.getByTestId('notice')).toContainText('45,')
  expect(await seconds(page, 'white')).toBeLessThanOrEqual(255)
  await page.getByText('Rendre ce temps').tap()
  expect(await seconds(page, 'white')).toBeGreaterThan(290)
  await expect(page.getByTestId('pause')).toBeVisible()
})

test('veille avec l’option de mise en pause', async ({ page }) => {
  await open(page, { control: control(5), onHidden: 'pause' })
  await page.getByTestId('start').tap()
  await sleepDevice(page, 45_000)
  await expect(page.getByTestId('notice')).toContainText('mise en pause')
  await expect(page.getByTestId('resume')).toBeVisible()
  expect(await seconds(page, 'white')).toBeGreaterThan(290)
})

test('passage en arrière-plan', async ({ page }) => {
  await open(page, { control: control(5) })
  await page.getByTestId('start').tap()
  const visibility = (v: string) =>
    page.evaluate((x) => {
      Object.defineProperty(document, 'visibilityState', { value: x, configurable: true })
      document.dispatchEvent(new Event('visibilitychange'))
    }, v)
  await visibility('hidden')
  await page.waitForTimeout(1_500)
  await visibility('visible')
  await expect(page.getByTestId('notice')).toContainText('arrière-plan')
  await expect(page.getByTestId('pause')).toBeVisible()
})

test('rechargement accidentel : partie retrouvée, l’utilisateur tranche', async ({ page }) => {
  await open(page, { control: control(5, 3) })
  await page.getByTestId('start').tap()
  await page.waitForTimeout(400)
  await zone(page, 'white').tap()
  await page.waitForTimeout(1_200)
  await page.reload()
  const dialog = page.getByRole('dialog')
  await expect(dialog).toContainText('Partie retrouvée')
  await expect(dialog).toContainText('Trait aux Noirs')
  await dialog.getByText('Ne pas le décompter').tap()
  await expect(page.getByTestId('resume')).toBeVisible()
  await expect(page.getByTestId('foot-white')).toContainText('1 coup')
  expect(await seconds(page, 'black')).toBeLessThanOrEqual(302)
  await page.getByTestId('resume').tap()
  await expect(page.getByTestId('pause')).toBeVisible()
})

test('rechargement : décompter l’absence', async ({ page }) => {
  await open(page, { control: control(5) })
  await page.getByTestId('start').tap()
  await page.waitForTimeout(300)
  await page.addInitScript(() => { (window as unknown as { skew: number }).skew = 60_000 })
  await page.reload()
  await expect(page.getByRole('dialog')).toContainText('1 min')
  await page.getByText('Décompter ce temps et continuer').tap()
  await expect(page.getByTestId('pause')).toBeVisible()
  const left = await seconds(page, 'white')
  expect(left).toBeLessThanOrEqual(240)
  expect(left).toBeGreaterThan(230)
})

test('rotation de l’écran pendant la partie', async ({ page }) => {
  await open(page, { control: control(5) })
  await page.getByTestId('start').tap()
  await page.waitForTimeout(500)
  await page.setViewportSize({ width: 839, height: 412 })
  await expect(page.getByTestId('clock')).toHaveAttribute('data-layout', 'side')
  await page.waitForTimeout(700)
  await zone(page, 'white').tap()
  await page.setViewportSize({ width: 412, height: 839 })
  await expect(page.getByTestId('clock')).toHaveAttribute('data-layout', 'face')
  await expect(zone(page, 'black')).toHaveAttribute('data-active', 'true')
  const left = await seconds(page, 'white')
  expect(left).toBeGreaterThanOrEqual(297)
  expect(left).toBeLessThanOrEqual(299)
})

test('le bouton Retour ne quitte pas une pendule en marche', async ({ page }) => {
  await open(page, { control: control(5) }, 'accueil')
  await page.getByTestId('play').tap()
  await page.getByTestId('start').tap()
  await page.goBack()
  await expect(page.getByTestId('clock')).toBeVisible()
  await expect(page.getByTestId('pause')).toBeVisible()
})

test.describe('PWA', () => {
  test.use({ serviceWorkers: 'allow' })
  test('hors connexion : ouverture, jeu et statistiques', async ({ page, context }) => {
    await page.goto('./')
    await page.evaluate(() => navigator.serviceWorker.ready)
    await context.setOffline(true)
    await page.reload()
    await expect(page.getByTestId('play')).toBeVisible()
    await page.getByTestId('play').tap()
    await page.getByTestId('start').tap()
    await expect(page.getByTestId('pause')).toBeVisible()
    await page.evaluate(() => document.fonts.load("20px 'Saira XC'"))
    expect(await page.evaluate(() => document.fonts.check("20px 'Saira XC'"))).toBe(true)
    await page.getByTestId('pause').tap()
    await page.goto('./#/statistiques')
    await expect(page.getByRole('heading', { name: 'Statistiques' })).toBeVisible()
  })

  test('manifeste et icônes complets', async ({ page, request }) => {
    await page.goto('./')
    const manifest = await (await request.get('./manifest.webmanifest')).json()
    expect(manifest.display).toBe('standalone')
    const paths = [...manifest.icons.map((i: { src: string }) => i.src), 'favicon.ico', 'favicon.svg', 'icons/apple-touch-icon.png']
    paths.push(...(await page.locator('link[rel=apple-touch-startup-image]').evaluateAll((l) => l.map((x) => x.getAttribute('href')!))))
    expect(paths.length).toBeGreaterThan(40)
    for (const p of paths) {
      const r = await request.get(p.startsWith('./') ? p : `./${p}`)
      expect(r.headers()['content-type'], p).toMatch(/image/)
    }
  })
})
