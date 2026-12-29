import type { Category, Period, Side, TimeControl, TimingMode } from './types'

const MIN = 60_000
const SEC = 1_000

export const sudden = (minutes: number, bonusSec = 0): Period[] => [
  { moves: null, timeMs: minutes * MIN, bonusMs: bonusSec * SEC },
]

function make(
  id: string,
  name: string,
  category: Category,
  mode: TimingMode,
  white: Period[],
  black: Period[] = white,
  extra: Partial<TimeControl> = {},
): TimeControl {
  return {
    id,
    name,
    category,
    mode,
    white: { periods: white },
    black: { periods: black },
    starts: 'white',
    bonusFromFirstMove: true,
    ...extra,
  }
}

const simple = (category: Category, minutes: number, inc: number): TimeControl =>
  make(
    `${minutes}+${inc}`,
    `${minutes}+${inc}`,
    category,
    inc > 0 ? 'fischer' : 'none',
    sudden(minutes, inc),
  )

const p = (moves: number | null, minutes: number, bonusSec: number): Period => ({
  moves,
  timeMs: minutes * MIN,
  bonusMs: bonusSec * SEC,
})

export const PRESETS: TimeControl[] = [
  simple('bullet', 1, 0),
  simple('bullet', 1, 1),
  simple('bullet', 2, 1),
  simple('blitz', 3, 0),
  simple('blitz', 3, 2),
  simple('blitz', 5, 0),
  simple('blitz', 5, 3),
  simple('rapide', 10, 0),
  simple('rapide', 10, 5),
  simple('rapide', 15, 10),
  simple('rapide', 20, 10),
  simple('rapide', 25, 10),
  simple('rapide', 30, 0),
  simple('classique', 60, 0),
  simple('classique', 60, 30),
  simple('classique', 90, 30),

  make('multi-90-30', '40/90 + 30 min, +30 s', 'multi', 'fischer', [p(40, 90, 30), p(null, 30, 30)]),
  make('multi-90-15', '40/90 + 15 min, +30 s', 'multi', 'fischer', [p(40, 90, 30), p(null, 15, 30)]),
  make('multi-100-50-15', '40/100 + 20/50 + 15 min, +30 s', 'multi', 'fischer', [
    p(40, 100, 30),
    p(20, 50, 30),
    p(null, 15, 30),
  ]),
  make('multi-120-60-15', '40/120 + 20/60 + 15 min, +30 s dès le 61e', 'multi', 'fischer', [
    p(40, 120, 0),
    p(20, 60, 0),
    p(null, 15, 30),
  ]),
  make('multi-120-60', '40/120 + 60 min', 'multi', 'none', [p(40, 120, 0), p(null, 60, 0)]),

  make('arma-5-4', 'Armageddon 5 contre 4', 'special', 'fischer', [p(60, 5, 0), p(null, 0, 3)], [p(60, 4, 0), p(null, 0, 3)], { armageddon: true }),
  make('arma-10-7', 'Armageddon 10 contre 7', 'special', 'none', sudden(10), sudden(7), { armageddon: true }),
  make('bronstein-5-3', 'Bronstein 5 min, délai 3 s', 'special', 'bronstein', sudden(5, 3)),
  make('delay-5-5', 'Délai simple 5 min, 5 s', 'special', 'delay', sudden(5, 5)),
  make('delay-25-5', 'Délai simple 25 min, 5 s', 'special', 'delay', sudden(25, 5)),
  make('sablier-1', 'Sablier 1 min', 'special', 'hourglass', sudden(1)),
  make('sablier-3', 'Sablier 3 min', 'special', 'hourglass', sudden(3)),
  make('coup-10', '10 s par coup', 'special', 'perMove', [{ moves: null, timeMs: 10 * SEC, bonusMs: 0 }]),
  make('coup-30', '30 s par coup', 'special', 'perMove', [{ moves: null, timeMs: 30 * SEC, bonusMs: 0 }]),
  make('asym-5-3', 'Handicap 5 contre 3', 'special', 'none', sudden(5), sudden(3)),
]

export const MODE_LABEL: Record<TimingMode, string> = {
  none: 'Temps simple',
  fischer: 'Incrément Fischer',
  bronstein: 'Délai Bronstein',
  delay: 'Délai simple',
  hourglass: 'Sablier',
  perMove: 'Temps par coup',
}

export const hasBonus = (mode: TimingMode) =>
  mode === 'fischer' || mode === 'bronstein' || mode === 'delay'

export const isAsymmetric = (c: TimeControl) =>
  JSON.stringify(c.white.periods) !== JSON.stringify(c.black.periods)

function shortTime(ms: number): string {
  const total = Math.round(ms / 1000)
  const h = Math.floor(total / 3600)
  const m = Math.floor((total % 3600) / 60)
  const s = total % 60
  const parts: string[] = []
  if (h) parts.push(`${h}\u00a0h`)
  if (m) parts.push(`${m}\u00a0min`)
  if (s || parts.length === 0) parts.push(`${s}\u00a0s`)
  return parts.join('\u00a0')
}
export { shortTime }

const BONUS_WORD: Partial<Record<TimingMode, string>> = {
  fischer: '+',
  bronstein: 'Bronstein ',
  delay: 'délai ',
}

export function describeSide(c: TimeControl, side: Side): string {
  const many = c[side].periods.length > 1
  return c[side].periods
    .map((x) => {
      // Période sans temps ajouté : seul le bonus change (Armageddon à partir du 61e coup).
      if (x.moves === null && many && x.timeMs === 0 && x.bonusMs > 0) return `puis ${BONUS_WORD[c.mode] ?? ''}${shortTime(x.bonusMs)}\u00a0par coup`
      const head = x.moves !== null ? `${x.moves}\u00a0coups en ${shortTime(x.timeMs)}` : shortTime(x.timeMs)
      const tail = hasBonus(c.mode) && x.bonusMs > 0 ? `, ${BONUS_WORD[c.mode]}${shortTime(x.bonusMs)}` : ''
      if (c.mode === 'perMove') return `${head} par coup`
      return x.moves === null && many ? `puis ${head}${tail}` : head + tail
    })
    .join(' · ')
}

export function describe(c: TimeControl): string {
  if (!isAsymmetric(c)) return describeSide(c, 'white')
  return `Blancs ${describeSide(c, 'white')} / Noirs ${describeSide(c, 'black')}`
}

/**
 * Catégorie au sens des Règles du jeu de la FIDE (temps + 60 x incrément).
 * Le sablier et le temps par coup n'y sont pas définis.
 */
export function fideCategory(c: TimeControl): 'Blitz' | 'Rapide' | 'Classique' | null {
  if (c.mode === 'hourglass' || c.mode === 'perMove') return null
  const minutes = (side: Side) => {
    let total = 0
    let first = 1
    for (const x of c[side].periods) {
      const last = x.moves === null ? 60 : Math.min(60, first + x.moves - 1)
      total += x.timeMs / MIN
      if (hasBonus(c.mode)) total += (Math.max(0, last - first + 1) * x.bonusMs) / MIN
      first = last + 1
    }
    return total
  }
  const longest = Math.max(minutes('white'), minutes('black'))
  if (longest <= 10) return 'Blitz'
  return longest < 60 ? 'Rapide' : 'Classique'
}

export function validateControl(c: TimeControl): string[] {
  const errors: string[] = []
  if (!c.name.trim()) errors.push('Donnez un nom à la cadence.')
  for (const side of ['white', 'black'] as const) {
    const who = side === 'white' ? 'Blancs' : 'Noirs'
    const ps = c[side].periods
    if (ps.length === 0) errors.push(`${who} : il faut au moins une période.`)
    ps.forEach((x, i) => {
      const last = i === ps.length - 1
      if (![x.timeMs, x.bonusMs].every((v) => Number.isFinite(v) && v >= 0))
        errors.push(`${who}, période ${i + 1} : temps invalide.`)
      if (!last && (x.moves === null || !Number.isInteger(x.moves) || x.moves < 1))
        errors.push(`${who}, période ${i + 1} : indiquez le nombre de coups.`)
      if (last && x.moves !== null)
        errors.push(`${who} : la dernière période couvre le reste de la partie.`)
    })
    if (ps.length > 0 && ps[0].timeMs < 1000)
      errors.push(`${who} : le temps initial doit être d'au moins 1 seconde.`)
    if ((c.mode === 'hourglass' || c.mode === 'perMove') && ps.length > 1)
      errors.push(`${who} : ce mode n'accepte qu'une seule période.`)
  }
  return errors
}
