import { readFileSync } from 'node:fs'
import { expect, test } from '@playwright/test'
import { control, open, time, zone } from './helpers'

test('partie enregistrée, analysée, exportée puis supprimée', async ({ page }) => {
  await open(page, { control: control(5, 3), names: { white: '=Matteo', black: 'Papa' } })
  await page.getByTestId('start').tap()
  for (const side of ['white', 'black', 'white', 'black'] as const) {
    await page.waitForTimeout(250)
    await zone(page, side).tap()
  }
  await page.getByTestId('pause').tap()
  await page.getByText('Terminer').tap()
  await page.getByRole('dialog').getByRole('button', { name: 'Terminer' }).tap()
  await page.getByText('Victoire des Blancs').tap()
  await page.goto('./#/statistiques')
  await expect(page.getByRole('link', { name: /Papa/ })).toContainText('1-0')

  await page.getByRole('button', { name: 'Exporter' }).tap()
  const save = async (label: string) => {
    const [d] = await Promise.all([page.waitForEvent('download'), page.getByRole('button', { name: label }).tap()])
    return readFileSync((await d.path())!, 'utf8')
  }
  const csv = await save('CSV, une ligne par partie')
  expect(csv).toContain("'=Matteo;Papa")
  expect((await save('CSV, une ligne par coup')).trim().split('\r\n')).toHaveLength(5)
  const json = JSON.parse(await save('JSON complet'))
  expect(json.parties[0].log).toHaveLength(4)
  await page.getByLabel('Fermer').tap()

  await page.getByRole('link', { name: /Papa/ }).tap()
  await expect(page.getByRole('img', { name: /Temps restant par coup/ })).toBeVisible()
  await page.getByText('½-½').tap()
  await page.getByText('Supprimer').tap()
  await page.getByRole('dialog').getByRole('button', { name: 'Supprimer' }).tap()
  await expect(page.getByText('Aucune partie enregistrée')).toBeVisible()
})

test('créer, mettre en favori, modifier et supprimer une cadence à périodes', async ({ page }) => {
  await open(page, {}, 'editeur')
  await page.getByLabel('Nom de la cadence').fill('Open du lycée')
  await page.getByText('Ajouter une période').tap()
  await page.getByLabel('Nombre de coups de la période 1').fill('30')
  await page.getByLabel('Temps de la période 1, minutes').fill('45')
  await page.getByText('Même temps pour les deux joueurs').tap()
  await page.getByLabel('Temps de la période 1 des Noirs, minutes').fill('40')
  await page.getByText('Enregistrer et jouer').tap()
  await expect(time(page, 'white')).toHaveText('45:05')
  await expect(time(page, 'black')).toHaveText('40:05')
  await expect(page.getByTestId('foot-white')).toContainText('contrôle dans 30')
  await page.goto('./#/cadences')
  await page.getByLabel('Open du lycée en favori').tap()
  await page.reload()
  await expect(page.getByLabel('Favoris')).toContainText('Open du lycée')
  await page.getByLabel('Modifier Open du lycée').tap()
  await page.getByText('Supprimer').tap()
  await page.getByRole('dialog').getByRole('button', { name: 'Supprimer' }).tap()
  await expect(page.getByText('Open du lycée')).toHaveCount(0)
})

test('réglages appliqués et conservés', async ({ page }) => {
  await open(page, {}, 'reglages')
  await page.getByLabel('Nom des Blancs').fill('Loup')
  await page.getByLabel('Luminosité').fill('50')
  await page.getByText('Côte à côte', { exact: true }).tap()
  await page.getByLabel('Contraste renforcé').check({ force: true })
  await page.goto('./#/pendule')
  await page.reload()
  await expect(zone(page, 'white')).toContainText('Loup')
  await expect(page.getByTestId('clock')).toHaveAttribute('data-layout', 'side')
  await expect(page.locator('html')).toHaveAttribute('data-contrast', 'high')
  await expect(page.locator('.dimmer')).toHaveCSS('opacity', '0.5')
})

test('les réglages d’une partie en pause restent accessibles, la partie est conservée', async ({ page }) => {
  await open(page, { control: control(5) })
  await page.getByTestId('start').tap()
  await page.waitForTimeout(300)
  await zone(page, 'white').tap()
  await page.getByTestId('pause').tap()
  await page.getByText('Menu').tap()
  await page.getByRole('button', { name: 'Thèmes' }).tap()
  await page.getByTestId('theme-nitro').tap()
  await page.goto('./#/cadences')
  await page.getByText('3+0', { exact: true }).tap()
  await expect(page.getByRole('dialog')).toContainText('Abandonner la partie en cours')
  await page.getByRole('button', { name: 'Annuler' }).tap()
  await page.goto('./#/pendule')
  await expect(page.getByTestId('foot-white')).toContainText('1 coup')
  await expect(page.locator('html')).toHaveAttribute('data-theme', 'nitro')
})

test('horloge intérieure', async ({ page }) => {
  await open(page, {}, 'entrainement')
  await page.getByRole('button', { name: '10 s', exact: true }).tap()
  await page.getByTestId('inner-clock').tap()
  await page.waitForTimeout(500)
  await page.getByTestId('inner-clock').tap()
  await expect(page.getByText(/Dernier essai/)).toContainText('trop tôt sur 10 s')
})

test('données abîmées : l’application s’ouvre quand même', async ({ page }) => {
  await page.addInitScript(() => {
    localStorage['matteo.settings.v1'] = '{"control":{"x":1},"alerts":3,"theme":"inconnu"}'
    localStorage['matteo.game.v1'] = '{oups'
  })
  await page.goto('./#/pendule')
  await expect(time(page, 'white')).toHaveText('5:03')
})

test('un défi manqué affiche son bilan, sans disparaître au premier effleurement', async ({ page }) => {
  await open(page, {}, 'entrainement')
  await page.getByRole('button', { name: 'Lancer Zeitnot extrême' }).tap()
  await page.getByTestId('start').tap()
  await page.evaluate(() => scrollTo(0, 0))
  // Le drapeau tombe pendant que rien n'est touché : la boîte apparaît et reste.
  await expect(page.getByRole('dialog')).toContainText('Défi manqué', { timeout: 25_000 })
  await page.mouse.click(5, 5)
  await expect(page.getByRole('dialog')).toBeVisible()
})
