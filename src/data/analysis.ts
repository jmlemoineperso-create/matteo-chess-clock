import type { Side } from '../engine'
import type { GameRecord } from './games'

export interface Analysis {
  moves: number
  totalMs: number
  averageMs: number
  medianMs: number
  longest: { n: number; ms: number } | null
  /** Temps par phase, découpée selon le numéro du coup. */
  phases: { label: string; ms: number; moves: number }[]
  /** Part des coups joués avec moins de 30 s au compteur. */
  pressure: number
}

const PHASES: [string, number, number][] = [
  ['Coups 1 à 10', 1, 10],
  ['Coups 11 à 30', 11, 30],
  ['Coups 31 et plus', 31, Infinity],
]

export function analyse(g: GameRecord, side: Side): Analysis {
  const own = g.log.filter((m) => m.side === side)
  const spent = own.map((m) => m.spentMs)
  const totalMs = spent.reduce((a, b) => a + b, 0)
  const sorted = spent.toSorted((a, b) => a - b)
  const mid = sorted.length >> 1
  const long = own.reduce<Analysis['longest']>((best, m) => (!best || m.spentMs > best.ms ? { n: m.n, ms: m.spentMs } : best), null)
  return {
    moves: own.length,
    totalMs,
    averageMs: own.length ? totalMs / own.length : 0,
    medianMs: sorted.length ? (sorted.length % 2 ? sorted[mid] : (sorted[mid - 1] + sorted[mid]) / 2) : 0,
    longest: long,
    phases: PHASES.map(([label, from, to]) => {
      const part = own.filter((m) => m.n >= from && m.n <= to)
      return { label, moves: part.length, ms: part.reduce((s, m) => s + m.spentMs, 0) }
    }).filter((p) => p.moves > 0),
    pressure: own.length ? own.filter((m) => m.remainingMs < 30_000).length / own.length : 0,
  }
}
