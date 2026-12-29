/** Types du moteur de chronométrage. Aucune dépendance au DOM ni à React. */

export type Side = 'white' | 'black'

export type TimingMode =
  /** Temps simple, sans incrément. */
  | 'none'
  /** Incrément Fischer (mode cumulatif) : le bonus est toujours crédité. */
  | 'fischer'
  /** Bronstein : on rembourse le temps réellement utilisé, au plus le délai. */
  | 'bronstein'
  /** Délai simple : le temps principal ne descend qu'une fois le délai épuisé. */
  | 'delay'
  /** Sablier : le temps consommé par l'un est transféré à l'autre. */
  | 'hourglass'
  /** Temps fixe par coup, non cumulable. */
  | 'perMove'

export interface Period {
  /** Nombre de coups à jouer dans la période ; null = reste de la partie. */
  moves: number | null
  /** Temps crédité à l'entrée de la période. */
  timeMs: number
  /** Incrément ou délai par coup pendant la période. */
  bonusMs: number
}

export interface SideControl {
  periods: Period[]
}

export type Category = 'bullet' | 'blitz' | 'rapide' | 'classique' | 'multi' | 'special' | 'perso'

export interface TimeControl {
  id: string
  name: string
  category: Category
  mode: TimingMode
  white: SideControl
  black: SideControl
  starts: Side
  /** Le bonus vaut dès le premier coup (usage FIDE). */
  bonusFromFirstMove: boolean
  /** Une nulle vaut victoire des Noirs : simple rappel à l'affichage. */
  armageddon?: boolean
}

export interface Flag {
  /** 1 = premier drapeau tombé, 2 = second. */
  order: 1 | 2
  /** Instant monotone de la chute. */
  at: number
}

export interface SideState {
  /** Temps au début du tour en cours (ou temps courant si le joueur attend). */
  bankMs: number
  /** Coups achevés depuis le début de la partie. */
  moves: number
  flag: Flag | null
}

export interface MoveRecord {
  side: Side
  /** Numéro du coup de ce joueur, à partir de 1. */
  n: number
  spentMs: number
  /** Temps restant après application du bonus et des changements de période. */
  remainingMs: number
}

export type Status = 'ready' | 'running' | 'paused' | 'finished'
export type FinishReason = 'flag' | 'manual'

export interface ClockState {
  control: TimeControl
  status: Status
  finishReason: FinishReason | null
  active: Side
  white: SideState
  black: SideState
  /** Temps déjà écoulé dans le tour en cours, hors segment actif. */
  turnElapsedMs: number
  /** Instant monotone de départ du segment actif ; null si arrêté. */
  resumedAt: number | null
  log: MoveRecord[]
  /** Faut-il laisser tourner la partie après la chute d'un drapeau ? */
  continueAfterFlag: boolean
}

export type PressOutcome =
  | 'started'
  | 'moved'
  | 'ignored-wrong-side'
  | 'ignored-too-soon'
  | 'ignored-not-running'

export const otherSide = (s: Side): Side => (s === 'white' ? 'black' : 'white')
