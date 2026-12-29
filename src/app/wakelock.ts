import { useSyncExternalStore } from 'react'
import { NATIVE, native } from './native-bridge'

export type WakeStatus = 'off' | 'on' | 'unsupported' | 'refused'

let wanted = false
let sentinel: WakeLockSentinel | null = null
let status: WakeStatus = 'off'
let pending = false
const listeners = new Set<() => void>()

function set(next: WakeStatus) {
  if (next === status) return
  status = next
  listeners.forEach((l) => l())
}

async function sync() {
  if (NATIVE) {
    // Android rallume lui-même ce réglage au retour dans l'application.
    const on = wanted
    return native.keepAwake({ on }).then(() => set(on ? 'on' : 'off'), () => set('refused'))
  }
  if (!wanted) {
    const s = sentinel
    sentinel = null
    set('off')
    await s?.release().catch(() => {})
    return
  }
  if (!('wakeLock' in navigator)) return set('unsupported')
  if (sentinel || pending || document.visibilityState !== 'visible') return
  pending = true
  try {
    const lock = await navigator.wakeLock.request('screen')
    if (!wanted) return void lock.release()
    sentinel = lock
    set('on')
    lock.addEventListener('release', () => {
      if (sentinel !== lock) return
      sentinel = null
      set('off')
      void sync()
    })
  } catch {
    // Batterie faible ou règle du système : l'interface le signale.
    set('refused')
  } finally {
    pending = false
  }
}

export const wakeLock = {
  want(on: boolean) {
    if (on === wanted && (sentinel || NATIVE || !on)) return
    wanted = on
    void sync()
  },
}

if (typeof document !== 'undefined')
  document.addEventListener('visibilitychange', () => {
    if (document.visibilityState === 'visible' && wanted) void sync()
  })

export const useWakeStatus = () =>
  useSyncExternalStore(
    (l) => {
      listeners.add(l)
      return () => void listeners.delete(l)
    },
    () => status,
  )
