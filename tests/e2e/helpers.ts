import { expect, type Page } from '@playwright/test'

export async function open(page: Page, settings: object = {}, hash = 'pendule') {
  await page.addInitScript((s) => {
    localStorage['matteo.settings.v1'] ??= JSON.stringify(s)
  }, settings)
  await page.goto(`./#/${hash}`)
}

export const control = (minutes: number, bonus = 0, mode = bonus ? 'fischer' : 'none', extra = {}) => {
  const side = { periods: [{ moves: null, timeMs: minutes * 60_000, bonusMs: bonus * 1000 }] }
  return { id: 'e2e', name: 'Essai', category: 'perso', mode, white: side, black: side, starts: 'white', bonusFromFirstMove: true, ...extra }
}

export const time = (page: Page, side: 'white' | 'black') => page.getByTestId(`time-${side}`)
export const zone = (page: Page, side: 'white' | 'black') => page.getByTestId(`zone-${side}`)

/**
 * Fait avancer l'horloge simulée : performance.now, Date, minuteries et images ensemble.
 * Les 20 ms de plus laissent passer l'image suivante, où l'affichage est rafraîchi.
 */
export const advance = (page: Page, ms: number) => page.clock.runFor(ms + 20)

export async function expectTimes(page: Page, white: string, black: string) {
  await expect(time(page, 'white')).toHaveText(white)
  await expect(time(page, 'black')).toHaveText(black)
}
