/**
 * Moteur de pendule : fonctions pures (état, instant) -> état.
 *
 * Le temps restant n'est jamais décrémenté. Il est toujours recalculé à partir
 * de la réserve au début du tour et du temps écoulé entre deux horodatages
 * monotones. La cadence d'affichage n'a donc aucune influence sur la mesure.
 */
import {
  otherSide,
  type ClockState,
  type Period,
  type PressOutcome,
  type Side,
  type SideControl,
  type SideState,
  type TimeControl,
} from './types'

/**
 * Durée minimale d'un tour. Quand les deux joueurs appuient en même temps, le
 * second appui tomberait sinon sur une pendule qui vient de démarrer et
 * compterait un coup fantôme de quelques millisecondes.
 */
export const MIN_TURN_MS = 120

export function periodIndexFor(control: SideControl, completedMoves: number): number {
  let threshold = 0
  for (let i = 0; i < control.periods.length - 1; i++) {
    const required = control.periods[i].moves
    if (required === null) return i
    threshold += required
    if (completedMoves < threshold) return i
  }
  return control.periods.length - 1
}

/** Période du coup que ce joueur est en train de jouer. */
export function currentPeriod(state: ClockState, side: Side): Period {
  const sc = state.control[side]
  return sc.periods[periodIndexFor(sc, state[side].moves)]
}

/** Coups restant à jouer avant le contrôle, ou null en dernière période. */
export function movesToControl(state: ClockState, side: Side): number | null {
  const sc = state.control[side]
  const index = periodIndexFor(sc, state[side].moves)
  let threshold = 0
  for (let i = 0; i <= index; i++) {
    const required = sc.periods[i].moves
    if (required === null) return null
    threshold += required
  }
  const left = threshold - state[side].moves
  return left > 0 ? left : null
}

function initialBank(control: TimeControl, side: Side): number {
  const p = control[side].periods[0]
  const credited =
    control.bonusFromFirstMove && (control.mode === 'fischer' || control.mode === 'bronstein')
  return p.timeMs + (credited ? p.bonusMs : 0)
}

export function createClock(control: TimeControl, continueAfterFlag = false): ClockState {
  const side = (s: Side): SideState => ({ bankMs: initialBank(control, s), moves: 0, flag: null })
  return {
    control,
    status: 'ready',
    finishReason: null,
    active: control.starts,
    white: side('white'),
    black: side('black'),
    turnElapsedMs: 0,
    resumedAt: null,
    log: [],
    continueAfterFlag,
  }
}

/** Temps écoulé dans le tour en cours. */
export function turnElapsed(state: ClockState, now: number): number {
  const running = state.resumedAt === null ? 0 : Math.max(0, now - state.resumedAt)
  return state.turnElapsedMs + running
}

/** Part du délai simple encore disponible pour le joueur actif. */
export function delayLeft(state: ClockState, now: number): number {
  if (state.control.mode !== 'delay') return 0
  const bonus = currentPeriod(state, state.active).bonusMs
  if (state.status === 'ready') return bonus
  return Math.max(0, bonus - turnElapsed(state, now))
}

/** Temps débité de la réserve du joueur actif. */
function consumed(state: ClockState, elapsed: number): number {
  if (state.control.mode !== 'delay') return elapsed
  return Math.max(0, elapsed - currentPeriod(state, state.active).bonusMs)
}

export function remaining(state: ClockState, side: Side, now: number): number {
  const s = state[side]
  if (state.status === 'ready') return s.bankMs
  const used = consumed(state, turnElapsed(state, now))
  if (side === state.active) return Math.max(0, s.bankMs - used)
  if (state.control.mode === 'hourglass') {
    return s.bankMs + Math.min(used, state[state.active].bankMs)
  }
  return s.bankMs
}

/** Instant monotone où le drapeau du joueur actif tombera, ou null. */
export function flagInstant(state: ClockState): number | null {
  if (state.status !== 'running' || state.resumedAt === null) return null
  const s = state[state.active]
  if (s.flag) return null
  const grace = state.control.mode === 'delay' ? currentPeriod(state, state.active).bonusMs : 0
  return state.resumedAt + (s.bankMs + grace - state.turnElapsedMs)
}

/** Constate une éventuelle chute de drapeau à l'instant donné. */
export function tick(state: ClockState, now: number): ClockState {
  const at = flagInstant(state)
  if (at === null || now < at) return state
  const other = otherSide(state.active)
  const order: 1 | 2 = state[other].flag ? 2 : 1
  const flagged: ClockState = {
    ...state,
    [state.active]: { ...state[state.active], flag: { order, at } },
  }
  const goesOn = state.continueAfterFlag && order === 1 && state.control.mode !== 'hourglass'
  if (goesOn) return flagged
  return {
    ...flagged,
    status: 'finished',
    finishReason: 'flag',
    // L'arrêt est daté de la chute exacte, pas du passage de la vérification.
    turnElapsedMs: turnElapsed(state, at),
    resumedAt: null,
  }
}

export function start(state: ClockState, now: number): ClockState {
  if (state.status !== 'ready') return state
  return { ...state, status: 'running', resumedAt: now, turnElapsedMs: 0 }
}

/**
 * Si l'appui est antérieur à la chute constatée (fil d'exécution bloqué, appui
 * traité en retard), la chute est annulée : seul compte l'instant de l'appui.
 */
function withoutLateFlag(state: ClockState, at: number): ClockState {
  const flag = state[state.active].flag
  if (!flag || at >= flag.at) return state
  const cleared = { ...state, [state.active]: { ...state[state.active], flag: null } }
  if (state.status !== 'finished' || state.finishReason !== 'flag') return cleared
  return {
    ...cleared,
    status: 'running',
    finishReason: null,
    turnElapsedMs: 0,
    resumedAt: flag.at - state.turnElapsedMs,
  }
}

function completeMove(state: ClockState, now: number): ClockState {
  const side = state.active
  const other = otherSide(side)
  const { control } = state
  const elapsed = turnElapsed(state, now)
  const used = consumed(state, elapsed)
  const mover = state[side]
  const before = currentPeriod(state, side)
  const beforeIndex = periodIndexFor(control[side], mover.moves)
  const moves = mover.moves + 1
  const afterIndex = periodIndexFor(control[side], moves)
  const after = control[side].periods[afterIndex]

  let bank = Math.max(0, mover.bankMs - used)
  let otherBank = state[other].bankMs

  switch (control.mode) {
    case 'fischer':
      // Crédité avant le coup suivant : c'est donc le bonus de ce coup-là qui vaut.
      bank += control.bonusFromFirstMove ? after.bonusMs : before.bonusMs
      break
    case 'bronstein':
      bank += Math.min(elapsed, before.bonusMs)
      if (control.bonusFromFirstMove) bank += after.bonusMs - before.bonusMs
      break
    case 'hourglass':
      otherBank += Math.min(used, mover.bankMs)
      break
    case 'perMove':
      bank = after.timeMs
      break
  }
  if (control.mode !== 'perMove') {
    for (let i = beforeIndex + 1; i <= afterIndex; i++) bank += control[side].periods[i].timeMs
  }
  bank = Math.max(0, bank)
  // Un drapeau tombé reste tombé : aucun crédit ne le relève.
  if (mover.flag) bank = 0

  return {
    ...state,
    active: other,
    [side]: { ...mover, bankMs: bank, moves },
    [other]: { ...state[other], bankMs: otherBank },
    turnElapsedMs: 0,
    resumedAt: now,
    log: [...state.log, { side, n: moves, spentMs: elapsed, remainingMs: bank }],
  }
}

export function press(
  state: ClockState,
  side: Side,
  at: number,
): { state: ClockState; outcome: PressOutcome } {
  if (state.status === 'ready') {
    // Comme sur une vraie pendule, l'adversaire du premier joueur lance la partie.
    if (side === state.active) return { state, outcome: 'ignored-wrong-side' }
    return { state: start(state, at), outcome: 'started' }
  }
  const live = tick(side === state.active ? withoutLateFlag(state, at) : state, at)
  if (live.status !== 'running') return { state: live, outcome: 'ignored-not-running' }
  if (side !== live.active) return { state: live, outcome: 'ignored-wrong-side' }
  if (turnElapsed(live, at) < MIN_TURN_MS) return { state: live, outcome: 'ignored-too-soon' }
  return { state: completeMove(live, at), outcome: 'moved' }
}

export function pause(state: ClockState, now: number): ClockState {
  const live = tick(state, now)
  if (live.status !== 'running') return live
  return { ...live, status: 'paused', turnElapsedMs: turnElapsed(live, now), resumedAt: null }
}

export function resume(state: ClockState, now: number): ClockState {
  if (state.status !== 'paused') return state
  return { ...state, status: 'running', resumedAt: now }
}

const isStopped = (s: ClockState) => s.status !== 'running'

/** Recale la réserve d'un joueur pour que son temps affiché vaille `value`. */
function withRemaining(state: ClockState, side: Side, value: number): ClockState {
  if (state.status === 'ready') {
    return { ...state, [side]: { ...state[side], bankMs: value } }
  }
  const used = consumed(state, state.turnElapsedMs)
  let bank = value
  if (side === state.active) bank = value + used
  else if (state.control.mode === 'hourglass') {
    bank = value - Math.min(used, state[state.active].bankMs)
  }
  return { ...state, [side]: { ...state[side], bankMs: bank } }
}

/**
 * Fixe le temps d'un joueur, pendule arrêtée. Le temps déjà réfléchi pendant le
 * tour reste connu : ni le délai ni les statistiques ne sont remis à zéro.
 * Rendre du temps à un joueur tombé relève son drapeau et met la partie en pause.
 */
export function setTime(state: ClockState, side: Side, ms: number): ClockState {
  if (!isStopped(state)) return state
  const other = otherSide(side)
  const otherTime = remaining(state, other, 0)
  const value = Math.max(0, Math.round(ms))
  // En sablier, la réserve de l'un entre dans le calcul de l'autre : on recale les deux.
  let next = withRemaining(withRemaining(state, side, value), other, otherTime)
  if (value > 0 && next[side].flag) {
    next = { ...next, [side]: { ...next[side], flag: null } }
    if (next.finishReason === 'flag') next = { ...next, status: 'paused', finishReason: null }
  }
  return next
}

export function addTime(state: ClockState, side: Side, deltaMs: number): ClockState {
  if (!isStopped(state)) return state
  return setTime(state, side, remaining(state, side, 0) + deltaMs)
}

/** Corrige le nombre de coups. Ne modifie pas les temps affichés. */
export function setMoves(state: ClockState, side: Side, moves: number): ClockState {
  if (!isStopped(state)) return state
  const white = remaining(state, 'white', 0)
  const black = remaining(state, 'black', 0)
  const next = { ...state, [side]: { ...state[side], moves: Math.max(0, Math.round(moves)) } }
  return withRemaining(withRemaining(next, 'white', white), 'black', black)
}

/** Donne le trait à l'autre joueur sans compter de coup. */
export function switchActive(state: ClockState): ClockState {
  if (state.status === 'ready') return { ...state, active: otherSide(state.active) }
  if (state.status !== 'paused') return state
  return {
    ...state,
    white: { ...state.white, bankMs: remaining(state, 'white', 0) },
    black: { ...state.black, bankMs: remaining(state, 'black', 0) },
    turnElapsedMs: 0,
    active: otherSide(state.active),
  }
}

/** Rend au joueur actif un temps décompté à tort pendant ce tour (interruption). */
export function refund(state: ClockState, ms: number, now: number): ClockState {
  if (ms <= 0 || state.status === 'ready') return state
  if (state.status === 'finished' && state.finishReason !== 'flag') return state
  const elapsed = Math.max(0, turnElapsed(state, now) - ms)
  const next: ClockState = {
    ...state,
    status: state.status === 'finished' ? 'paused' : state.status,
    finishReason: null,
    turnElapsedMs: elapsed,
    resumedAt: state.status === 'running' ? now : null,
  }
  const s = next[next.active]
  if (s.flag && consumed(next, elapsed) < s.bankMs) {
    return { ...next, [next.active]: { ...s, flag: null } }
  }
  return next
}

export function finish(state: ClockState, now: number): ClockState {
  const live = state.status === 'running' ? pause(state, now) : state
  if (live.status === 'finished') return live
  return { ...live, status: 'finished', finishReason: 'manual', resumedAt: null }
}

/** Ramène un état en cours vers un état figé, sérialisable. */
export function freeze(state: ClockState, now: number): ClockState {
  if (state.status !== 'running') return state
  return { ...state, turnElapsedMs: turnElapsed(state, now), resumedAt: null }
}

export function totalElapsed(state: ClockState, now: number): number {
  return state.log.reduce((sum, m) => sum + m.spentMs, 0) + turnElapsed(state, now)
}
