import { defineConfig, devices } from '@playwright/test'

/** PW_CHROMIUM : chemin d'un Chromium déjà installé. BROWSERS=all ajoute WebKit (moteur de Safari) et Firefox. */
const executablePath = process.env.PW_CHROMIUM
const chromium = { browserName: 'chromium' as const, defaultBrowserType: 'chromium' as const, launchOptions: { executablePath } }
const phone = { ...devices['Pixel 7'], ...chromium }

export default defineConfig({
  testDir: 'tests/e2e',
  fullyParallel: true,
  timeout: 30_000,
  expect: { timeout: 5_000 },
  reporter: [['list'], ['json', { outputFile: 'test-results/e2e.json' }]],
  use: { baseURL: 'http://localhost:4173/', trace: 'retain-on-failure', serviceWorkers: 'block' },
  webServer: { command: 'npm run preview', url: 'http://localhost:4173/', reuseExistingServer: !process.env.CI },
  projects: [
    // Parcours complets, sur un téléphone.
    { name: 'parcours', testIgnore: /ecrans/, use: phone },
    // Mise en page et appuis, sur chaque format d'écran.
    ...(
      [
        ['iphone-se', { width: 320, height: 568 }, true],
        ['iphone-16', { width: 393, height: 852 }, true],
        ['iphone-16-paysage', { width: 852, height: 393 }, true],
        ['android', { width: 412, height: 915 }, true],
        ['android-paysage', { width: 915, height: 412 }, true],
        ['ipad', { width: 820, height: 1180 }, true],
        ['ipad-paysage', { width: 1180, height: 820 }, true],
        ['tablette-android', { width: 800, height: 1280 }, true],
        ['ordinateur', { width: 1440, height: 900 }, false],
        ['grand-ecran', { width: 1920, height: 1080 }, false],
      ] as const
    ).map(([name, viewport, touch]) => ({
      name, testMatch: /ecrans/,
      use: { ...chromium, viewport, hasTouch: touch, isMobile: touch, deviceScaleFactor: touch ? 2 : 1 },
    })),
    ...(process.env.BROWSERS === 'all'
      ? [
          { name: 'safari', use: { ...devices['iPhone 15'] } },
          { name: 'firefox', use: { ...devices['Desktop Firefox'], hasTouch: true } },
        ]
      : []),
  ],
})
