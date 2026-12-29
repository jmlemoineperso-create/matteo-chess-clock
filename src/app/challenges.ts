import { sudden, type Period, type TimeControl } from '../engine'

export interface Challenge {
  id: string
  title: string
  goal: string
  why: string
  control: TimeControl
  /** Coups à achever par le joueur (Blancs) pour réussir. */
  moves: number
  /** Temps de réflexion simulé de l'adversaire. null : deux vrais joueurs. */
  opponentMs: [number, number] | null
  /** Rythme visé par coup ; le score mesure alors la régularité. */
  paceMs?: number
}

const build = (id: string, name: string, white: Period[], black: Period[], mode: TimeControl['mode'] = 'none'): TimeControl => ({
  id: `defi-${id}`, name, category: 'special', mode,
  white: { periods: white }, black: { periods: black }, starts: 'white', bonusFromFirstMove: true,
})

const secs = (s: number, bonus = 0): Period[] => [{ moves: null, timeMs: s * 1000, bonusMs: bonus * 1000 }]

export const CHALLENGES: Challenge[] = [
  {
    id: 'rythme', title: 'Régularité', goal: '20 coups à 10 s chacun',
    why: 'Appuyez après chaque décision. Le score mesure votre écart au rythme visé.',
    control: build('rythme', 'Régularité', secs(300), secs(600)), moves: 20, opponentMs: [1500, 4000], paceMs: 10_000,
  },
  {
    id: 'zeitnot-60', title: 'Zeitnot', goal: '15 coups en 60 s',
    why: 'Une position gagnante, mais une minute au compteur. Gardez de quoi conclure.',
    control: build('zeitnot-60', 'Zeitnot 60 s', secs(60), secs(300)), moves: 15, opponentMs: [900, 3500],
  },
  {
    id: 'zeitnot-20', title: 'Zeitnot extrême', goal: '20 coups en 20 s, +1 s par coup',
    why: "Survivre sur l'incrément : chaque coup doit coûter environ deux secondes.",
    control: build('zeitnot-20', 'Zeitnot extrême', secs(20, 1), secs(300), 'fischer'), moves: 20, opponentMs: [700, 2200],
  },
  {
    id: 'controle', title: 'Contrôle du 40e coup', goal: '10 coups en 2 min',
    why: 'Du 31e au 40e coup avec deux minutes : répartir le temps sans tout dépenser sur un seul coup.',
    control: build('controle', 'Contrôle du 40e coup', secs(120), secs(300)), moves: 10, opponentMs: [1500, 5000],
  },
  {
    id: 'sprint', title: 'Sprint', goal: '40 coups en 3 min',
    why: "Le rythme d'un blitz entier : 4,5 s par coup en moyenne.",
    control: build('sprint', 'Sprint 40 coups', secs(180), secs(600)), moves: 40, opponentMs: [800, 3000],
  },
]

/** Cadences asymétriques à deux joueurs, lancées depuis l'entraînement. */
export const HANDICAPS: TimeControl[] = [
  build('5-3', 'Handicap 5 contre 3', sudden(5), sudden(3)),
  build('5-2', 'Handicap 5 contre 2', sudden(5), sudden(2)),
  build('10-3', 'Handicap 10 contre 3', sudden(10), sudden(3)),
  build('5-1', 'Handicap 5 contre 1', sudden(5), sudden(1)),
]

export const findChallenge = (id: string | null | undefined) => CHALLENGES.find((c) => c.id === id) ?? null

/**
 * Score sur 100. Rythme : proximité moyenne avec la cible.
 * Autres défis : temps gardé en réserve, 50 points étant acquis dès la réussite.
 */
export function challengeScore(c: Challenge, spent: number[], leftMs: number, startMs: number, success: boolean): number {
  if (c.paceMs) {
    if (!spent.length) return 0
    const target = c.paceMs
    const near = spent.reduce((s, ms) => s + Math.max(0, 1 - Math.abs(ms - target) / target), 0) / spent.length
    return Math.round(100 * near * Math.min(1, spent.length / c.moves))
  }
  if (!success) return Math.round(50 * Math.min(1, spent.length / c.moves))
  return Math.round(50 + 50 * Math.min(1, leftMs / startMs))
}
