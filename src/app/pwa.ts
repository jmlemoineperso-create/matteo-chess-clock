import { useSyncExternalStore } from 'react'
import { game } from './game'
import { NATIVE } from './native-bridge'

interface InstallPrompt extends Event {
  prompt(): Promise<void>
}
/** Construction en un seul fichier, pour un aperçu sans installation. */
export const PREVIEW = import.meta.env.MODE === 'single'

let waiting: ServiceWorker | null = null
let prompt: InstallPrompt | null = null
let offlineReady = false
const listeners = new Set<() => void>()
const emit = () => listeners.forEach((l) => l())
const sub = (l: () => void) => {
  listeners.add(l)
  return () => void listeners.delete(l)
}

export function registerPwa() {
  addEventListener('beforeinstallprompt', (e) => {
    e.preventDefault()
    prompt = e as InstallPrompt
    emit()
  })
  addEventListener('appinstalled', () => {
    prompt = null
    emit()
  })
  if (!import.meta.env.PROD || PREVIEW || NATIVE || !('serviceWorker' in navigator)) return
  void navigator.serviceWorker.ready.then(() => {
    offlineReady = true
    emit()
  })
  navigator.serviceWorker
    .register('./sw.js')
    .then((reg) => {
      const track = (w: ServiceWorker | null) => {
        if (!w) return
        const ready = () => {
          // Sans contrôleur, c'est la première installation, pas une mise à jour.
          if (w.state === 'installed' && navigator.serviceWorker.controller) {
            waiting = w
            emit()
          }
        }
        ready()
        w.addEventListener('statechange', ready)
      }
      track(reg.waiting)
      reg.addEventListener('updatefound', () => track(reg.installing))
      document.addEventListener('visibilitychange', () => {
        if (document.visibilityState === 'visible') void reg.update().catch(() => {})
      })
    })
    .catch((e) => console.warn('Mode hors connexion indisponible', e))
}

/** Déclenchée seulement par l'utilisateur, et jamais pendant une partie. */
export function applyUpdate() {
  const { status } = game.getView().clock
  if (!waiting || status === 'running') return
  navigator.serviceWorker.addEventListener('controllerchange', () => location.reload(), { once: true })
  waiting.postMessage('activate')
}

export const useUpdate = () => useSyncExternalStore(sub, () => waiting !== null)
export const useOfflineReady = () => useSyncExternalStore(sub, () => offlineReady)
export const useInstallPrompt = () => useSyncExternalStore(sub, () => prompt)
export async function install() {
  const p = prompt
  prompt = null
  await p?.prompt()
  emit()
}
