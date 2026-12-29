/**
 * Formatage du temps. On arrondit toujours vers le haut : l'affichage n'atteint
 * 0:00 qu'à l'instant exact où le drapeau tombe.
 */
export function formatClock(ms: number, tenthsBelowMs: number): string {
  const v = Math.max(0, ms)
  if (v <= tenthsBelowMs && tenthsBelowMs > 0) {
    const tenths = Math.ceil(v / 100)
    const s = Math.floor(tenths / 10)
    if (s >= 60) return `${Math.floor(s / 60)}:${pad(s % 60)}.${tenths % 10}`
    return `${s}.${tenths % 10}`
  }
  const total = Math.ceil(v / 1000)
  const h = Math.floor(total / 3600)
  const m = Math.floor((total % 3600) / 60)
  const s = total % 60
  return h > 0 ? `${h}:${pad(m)}:${pad(s)}` : `${m}:${pad(s)}`
}

const pad = (n: number) => String(n).padStart(2, '0')

/** Durées pour les statistiques : 4,2 s ; 1 min 05 ; 1 h 02 min. */
export function formatDuration(ms: number): string {
  const v = Math.max(0, ms)
  if (v < 59_950) return `${(v / 1000).toFixed(1).replace('.', ',')}\u00a0s`
  const total = Math.round(v / 1000)
  const h = Math.floor(total / 3600)
  const m = Math.floor((total % 3600) / 60)
  return h > 0 ? `${h}\u00a0h\u00a0${pad(m)}\u00a0min` : `${m}\u00a0min\u00a0${pad(total % 60)}`
}
