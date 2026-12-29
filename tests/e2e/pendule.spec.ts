import { expect, test } from '@playwright/test'
import { advance, control, expectTimes, open, time, zone } from './helpers'

test.describe('avec horloge simulée', () => {
  test.beforeEach(async ({ page }) => {
    await page.clock.install({ time: new Date('2026-12-29T10:00:00') })
  })
  const freeze = (page: import('@playwright/test').Page) => page.clock.pauseAt(new Date('2026-12-29T10:01:00'))

  test('démarrage, alternance et incrément', async ({ page }) => {
    await open(page, { control: control(3, 2) })
    await freeze(page)
    await expectTimes(page, '3:02', '3:02')
    await zone(page, 'white').tap()
    await expect(page.getByTestId('status-white')).toContainText("l'adversaire de lancer")
    await zone(page, 'black').tap()
    await advance(page, 5_000)
    await expectTimes(page, '2:57', '3:02')
    await zone(page, 'white').tap()
    await expectTimes(page, '2:59', '3:02')
    await advance(page, 10_000)
    await expectTimes(page, '2:59', '2:52')
    await expect(page.getByTestId('foot-white')).toContainText('1 coup')
  })

  test('double appui et mauvais compteur sans effet', async ({ page }) => {
    await open(page, { control: control(5) })
    await freeze(page)
    await page.getByTestId('start').tap()
    await advance(page, 4_000)
    await zone(page, 'black').tap()
    await zone(page, 'white').tap()
    await zone(page, 'white').tap()
    await advance(page, 3_000)
    await expectTimes(page, '4:56', '4:57')
    await expect(page.getByTestId('foot-white')).toContainText('1 coup')
  })

  test('appuis simultanés : un seul coup compté', async ({ page }) => {
    await open(page, { control: control(5) })
    await freeze(page)
    await page.getByTestId('start').tap()
    await advance(page, 4_000)
    await page.evaluate(() => {
      for (const s of ['white', 'black'])
        document.querySelector(`[data-testid=zone-${s}]`)!.dispatchEvent(new PointerEvent('pointerdown', { bubbles: true, button: 0 }))
    })
    await advance(page, 2_000)
    await expectTimes(page, '4:56', '4:58')
    await expect(page.getByTestId('foot-black')).toContainText('0 coup')
  })

  test('pause, reprise, dixièmes et chute du drapeau', async ({ page }) => {
    await open(page, { control: control(1) })
    await freeze(page)
    await page.getByTestId('start').tap()
    await advance(page, 30_000)
    await page.getByTestId('pause').tap()
    await advance(page, 60_000)
    await expect(time(page, 'white')).toHaveText('0:30')
    await page.getByTestId('resume').tap()
    await advance(page, 20_500)
    await expect(time(page, 'white')).toHaveText('9.5')
    await expect(zone(page, 'white')).toHaveAttribute('data-level', '3')
    await advance(page, 9_500)
    await expect(zone(page, 'white')).toHaveAttribute('data-flag', 'true')
    await expect(page.getByTestId('status-white')).toHaveText('Temps écoulé')
    await expect(time(page, 'black')).toHaveText('1:00')
    await page.getByText('Résultat').tap()
    await expect(page.getByRole('dialog')).toContainText('nulle')
  })

  test('délai simple affiché, puis temps principal', async ({ page }) => {
    await open(page, { control: control(5, 5, 'delay') })
    await freeze(page)
    await page.getByTestId('start').tap()
    await advance(page, 3_000)
    await expect(page.getByTestId('foot-white')).toContainText('Délai 2 s')
    await expect(time(page, 'white')).toHaveText('5:00')
    await advance(page, 4_000)
    await expect(time(page, 'white')).toHaveText('4:58')
  })

  test('sablier : le temps passe d’un joueur à l’autre', async ({ page }) => {
    await open(page, { control: control(1, 0, 'hourglass'), alerts: [{ seconds: 5, on: false }, { seconds: 4, on: false }, { seconds: 3, on: false }] })
    await freeze(page)
    await page.getByTestId('start').tap()
    await advance(page, 10_000)
    // 49,98 s et 70,02 s : l'arrondi se fait vers le haut des deux côtés.
    await expectTimes(page, '0:50', '1:11')
  })

  test('corriger les temps, les coups et le trait', async ({ page }) => {
    await open(page, { control: control(5) })
    await freeze(page)
    await page.getByTestId('start').tap()
    await advance(page, 10_000)
    await page.getByTestId('pause').tap()
    await page.getByText('Corriger').tap()
    await page.getByRole('button', { name: '+1 min' }).first().tap()
    await page.getByLabel('Coups des Noirs').fill('12')
    await page.getByText('Changer le joueur actif').tap()
    await expectTimes(page, '4:50', '5:00')
    await page.getByText('Appliquer').tap()
    await expectTimes(page, '5:50', '5:00')
    await expect(page.getByTestId('foot-black')).toContainText('12 coups')
    await page.getByTestId('resume').tap()
    await advance(page, 5_000)
    await expectTimes(page, '5:50', '4:55')
  })

  test('annuler la dernière pression', async ({ page }) => {
    await open(page, { control: control(5, 3) })
    await freeze(page)
    await page.getByTestId('start').tap()
    await advance(page, 10_000)
    await zone(page, 'white').tap()
    await advance(page, 4_000)
    await page.getByTestId('pause').tap()
    await page.getByRole('button', { name: 'Annuler la dernière pression' }).tap()
    await expectTimes(page, '4:53', '5:03')
    await expect(page.getByTestId('foot-white')).toContainText('0 coup')
  })

  test('verrouillage de compétition', async ({ page }) => {
    await open(page, { control: control(5), competition: true })
    await freeze(page)
    await page.getByTestId('start').tap()
    await advance(page, 1_000)
    await page.getByTestId('pause').tap()
    await expect(page.getByText('Corriger')).toHaveCount(0)
    await page.goto('./#/reglages')
    await expect(page.getByText('les réglages sont verrouillés')).toBeVisible()
    await page.goto('./#/pendule')
    const lock = page.getByTestId('unlock')
    await lock.dispatchEvent('pointerdown')
    await advance(page, 500)
    await lock.dispatchEvent('pointerup')
    await advance(page, 2_000)
    await expect(page.getByText('Corriger')).toHaveCount(0)
    await lock.dispatchEvent('pointerdown')
    await advance(page, 1_600)
    await expect(page.getByText('Corriger')).toBeVisible()
  })

  test('raccourcis clavier', async ({ page }) => {
    await open(page, { control: control(5) })
    await freeze(page)
    await page.keyboard.press('Space')
    await advance(page, 2_000)
    await page.keyboard.press('Space')
    await advance(page, 3_000)
    await page.keyboard.press('p')
    await expect(page.getByTestId('resume')).toBeVisible()
    await expectTimes(page, '4:58', '4:57')
    await page.keyboard.press('z')
    await expectTimes(page, '4:58', '5:00')
  })

  test('défi : adversaire simulé, réussite et historique', async ({ page }) => {
    await open(page, {}, 'entrainement')
    await freeze(page)
    await page.getByRole('button', { name: 'Lancer Contrôle du 40e coup' }).tap()
    await page.getByTestId('start').tap()
    for (let i = 1; i <= 10; i++) {
      await advance(page, 3_000)
      await zone(page, 'white').tap()
      if (i < 10) {
        await advance(page, 5_100)
        await expect(page.getByTestId('foot-white')).toContainText(`Coup ${i} sur 10`)
        await expect(zone(page, 'white')).toHaveAttribute('data-active', 'true')
      }
    }
    await expect(page.getByRole('dialog')).toContainText('Défi réussi')
    await expect(page.getByRole('dialog')).toContainText('10/10')
    await page.getByText('Autres exercices').tap()
    await expect(page.getByText('1 essai, 1 réussi')).toBeVisible()
  })
})

test('un fil d’exécution bloqué ne fausse pas la mesure', async ({ page }) => {
  await open(page, { control: control(5), tenthsBelowSec: 600 })
  await page.getByTestId('start').tap()
  // Bloque l'interface à répétition pendant environ 2,4 s.
  const real = await page.evaluate(async () => {
    const t0 = performance.now()
    for (let i = 0; i < 6; i++) {
      const until = performance.now() + 350
      while (performance.now() < until);
      await new Promise((r) => setTimeout(r, 40))
    }
    return performance.now() - t0
  })
  await page.getByTestId('pause').tap()
  const text = (await time(page, 'white').textContent())!
  const [m, s] = text.split(':').map(Number)
  const used = 300_000 - (m * 60 + s) * 1000
  expect(used).toBeGreaterThan(real)
  expect(used).toBeLessThan(real + 1500)
})
