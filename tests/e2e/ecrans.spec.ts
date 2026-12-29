import { expect, test } from '@playwright/test'
import { control, open, zone } from './helpers'

const THEMES = ['championship', 'wolf', 'nitro', 'bear', 'jurassic', 'quantum']
const LONG = control(90, 30)

for (const theme of THEMES)
  test(`pendule lisible et utilisable, thème ${theme}`, async ({ page }) => {
    await open(page, { theme, control: LONG, names: { white: 'Maximilien-Alexandre', black: 'Adversaire' } })
    await page.evaluate(() => document.fonts.ready)
    const view = page.viewportSize()!
    const landscape = view.width > view.height
    const w = (await zone(page, 'white').boundingBox())!
    const b = (await zone(page, 'black').boundingBox())!
    // Les deux zones occupent la majorité de l'écran.
    expect((w.width * w.height + b.width * b.height) / (view.width * view.height)).toBeGreaterThan(0.75)
    if (landscape) expect(w.x + w.width).toBeLessThanOrEqual(b.x)
    else expect(b.y + b.height).toBeLessThanOrEqual(w.y)
    expect(await zone(page, 'black').evaluate((e) => getComputedStyle(e).rotate)).toBe(landscape ? 'none' : '180deg')

    // Aucun chiffre ni texte ne sort de sa zone, même à 1:30:30.
    const outside = await page.evaluate(() =>
      ['white', 'black'].flatMap((side) => {
        const z = document.querySelector(`[data-testid=zone-${side}]`)!
        const zr = z.getBoundingClientRect()
        return [...z.querySelectorAll('.digits > span, .zone-label, .zone-sub')]
          .map((e) => e.getBoundingClientRect())
          .filter((r) => r.left < zr.left - 1 || r.right > zr.right + 1 || r.top < zr.top - 1 || r.bottom > zr.bottom + 1)
      }).length)
    expect(outside).toBe(0)

    // Les chiffres ne recouvrent ni le nom ni le compteur de coups.
    const overlap = await zone(page, 'white').evaluate((z) => {
      const r = (s: string) => z.querySelector(s)!.getBoundingClientRect()
      return Math.max(r('.zone-head').bottom - r('.digits').top, r('.digits').bottom - r('.zone-foot').top)
    })
    expect(overlap).toBeLessThanOrEqual(1)

    // Toute la zone répond, y compris dans un coin.
    await page.getByTestId('start').click()
    await page.waitForTimeout(200)
    await page.mouse.click(w.x + 12, w.y + w.height - 12)
    await expect(zone(page, 'black')).toHaveAttribute('data-active', 'true')
    await page.getByTestId('pause').click()
    const bar = page.locator('.bar')
    const box = (await bar.boundingBox())!
    for (const btn of await bar.getByRole('button').all()) {
      const r = (await btn.boundingBox())!
      expect(r.width).toBeGreaterThanOrEqual(40)
      expect(r.height).toBeGreaterThanOrEqual(40)
      expect(r.y).toBeGreaterThanOrEqual(box.y - 1)
      expect(r.y + r.height).toBeLessThanOrEqual(box.y + box.height + 1)
    }
  })

test('aucune page ne déborde en largeur', async ({ page }) => {
  await open(page, {}, 'accueil')
  for (const p of ['accueil', 'cadences', 'editeur', 'themes', 'reglages', 'entrainement', 'statistiques', 'regles', 'installer']) {
    await page.goto(`./#/${p}`)
    await expect(page.locator('main')).toBeVisible()
    expect(await page.evaluate(() => document.documentElement.scrollWidth - innerWidth), p).toBeLessThanOrEqual(0)
  }
})
