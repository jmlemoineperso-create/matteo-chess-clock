import { useSyncExternalStore } from 'react'
import { storage } from '../data/storage'
import { PRESETS, validateControl, type Side, type TimeControl } from '../engine'

export const THEME_IDS = ['championship', 'wolf', 'nitro', 'bear', 'jurassic', 'quantum'] as const
export type ThemeId = (typeof THEME_IDS)[number]

export interface AlertRule {
  seconds: number
  on: boolean
}

export interface Settings {
  theme: ThemeId
  names: Record<Side, string>
  control: TimeControl
  favorites: string[]
  custom: TimeControl[]

  digitScale: number
  digitColors: Record<Side, string | null>
  orientation: 'auto' | 'face' | 'side'
  swapSides: boolean
  brightness: number
  highContrast: boolean
  tenthsBelowSec: number
  showMoves: boolean

  silent: boolean
  pressSound: boolean
  alertSound: boolean
  volume: number
  vibrate: boolean
  /** De la plus lointaine à la plus proche de zéro. */
  alerts: [AlertRule, AlertRule, AlertRule]
  alertColors: boolean
  blink: boolean

  competition: boolean
  afterFlag: 'stop' | 'continue'
  onHidden: 'continue' | 'pause'
  recordStats: boolean
}

export const DEFAULTS: Settings = {
  theme: 'wolf',
  names: { white: 'Matteo', black: 'Adversaire' },
  control: PRESETS.find((p) => p.id === '5+3')!,
  favorites: ['3+2', '5+0', '10+5', '15+10'],
  custom: [],
  digitScale: 100,
  digitColors: { white: null, black: null },
  orientation: 'auto',
  swapSides: false,
  brightness: 100,
  highContrast: false,
  tenthsBelowSec: 20,
  showMoves: true,
  silent: false,
  pressSound: true,
  alertSound: true,
  volume: 60,
  vibrate: true,
  alerts: [
    { seconds: 60, on: true },
    { seconds: 30, on: true },
    { seconds: 10, on: true },
  ],
  alertColors: true,
  blink: false,
  competition: false,
  afterFlag: 'stop',
  onHidden: 'continue',
  recordStats: true,
}

const KEY = 'matteo.settings.v1'

function load(): Settings {
  const saved = storage.get<Partial<Settings>>(KEY)
  if (!saved || typeof saved !== 'object') return DEFAULTS
  const s = { ...DEFAULTS, ...saved }
  // Une donnée abîmée ne doit pas empêcher la pendule de s'ouvrir.
  try {
    if (validateControl(s.control).length) s.control = DEFAULTS.control
  } catch {
    s.control = DEFAULTS.control
  }
  if (!THEME_IDS.includes(s.theme)) s.theme = DEFAULTS.theme
  if (!Array.isArray(s.alerts) || s.alerts.length !== 3) s.alerts = DEFAULTS.alerts
  if (!Array.isArray(s.custom)) s.custom = []
  if (!Array.isArray(s.favorites)) s.favorites = []
  return s
}

let current = load()
const listeners = new Set<() => void>()

export const settings = {
  get: () => current,
  set(patch: Partial<Settings>) {
    current = { ...current, ...patch }
    storage.set(KEY, current)
    listeners.forEach((l) => l())
  },
  reset() {
    settings.set({ ...DEFAULTS, custom: current.custom, favorites: current.favorites, control: current.control })
  },
  subscribe(l: () => void) {
    listeners.add(l)
    return () => void listeners.delete(l)
  },
}

export const useSettings = () => useSyncExternalStore(settings.subscribe, settings.get)

export const allControls = (s: Settings) => [...PRESETS, ...s.custom]
export const toggleFavorite = (id: string) => {
  const f = current.favorites
  settings.set({ favorites: f.includes(id) ? f.filter((x) => x !== id) : [...f, id] })
}
