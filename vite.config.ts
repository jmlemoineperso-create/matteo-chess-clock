import { defineConfig } from 'vitest/config'
import react from '@vitejs/plugin-react'
import tailwindcss from '@tailwindcss/vite'
import pkg from './package.json' with { type: 'json' }
import { serviceWorker } from './scripts/vite-sw.ts'

export default defineConfig(({ mode }) => ({
  // Chemins relatifs : l'application marche à la racine d'un domaine ou dans un sous-dossier.
  base: './',
  define: { __VERSION__: JSON.stringify(pkg.version) },
  plugins: [react(), tailwindcss(), ...(mode === 'single' ? [] : [serviceWorker()])],
  build: { target: ['es2022', 'safari16.4', 'chrome111'], assetsInlineLimit: mode === 'single' ? 1e8 : 0, copyPublicDir: mode !== 'single', outDir: mode === 'single' ? 'dist-single' : 'dist' },
  test: { include: ['tests/unit/**/*.test.ts'], environment: 'node' },
}))
