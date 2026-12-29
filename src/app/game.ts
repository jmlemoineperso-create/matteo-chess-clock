/**
 * Contrôleur de partie : relie le moteur pur au temps réel, aux alertes, à la
 * sauvegarde et à l'interface. Tous les calculs de temps restent dans le moteur.
 */
import { useSyncExternalStore } from 'react'
import { games, type GameRecord, type Result } from '../data/games'
import { storage } from '../data/storage'
import {
  TimeSource, addTime, createClock, finish, flagInstant, formatClock, freeze, otherSide, pause, press, refund,
  remaining, resume, setMoves, setTime, start, switchActive, tick, totalElapsed, turnElapsed, delayLeft,
  type ClockState, type Side, type TimeControl,
} from '../engine'
import { challengeScore, findChallenge } from './challenges'
import { feedback, unlockAudio } from './feedback'
import { settings } from './settings'
import { wakeLock } from './wakelock'

export type Notice =
  /** Temps décompté pendant une absence ; remboursable tant que le tour n'a pas changé. */
  | { kind: 'gap'; cause: 'suspended' | 'background'; ms: number; debitedMs: number; turn: string }
  | { kind: 'auto-paused' }
  | { kind: 'restored'; awayMs: number; wasRunning: boolean }

export interface GameView {
  clock: ClockState
  id: string
  challengeId: string | null
  notice: Notice | null
  /** Déverrouillage temporaire des corrections en mode compétition. */
  unlocked: boolean
  canUndo: boolean
  result: Result
  challengeResult: { success: boolean; score: number } | null
  hint: { side: Side; key: number } | null
}

interface Snapshot {
  v: 1
  clock: ClockState
  wasRunning: boolean
  wall: number
  id: string
  startedAt: string
  challengeId: string | null
  result: Result
  notice: Notice | null
}

const KEY = 'matteo.game.v1'
const SAVE_EVERY_MS = 1_000
const newId = () => `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 8)}`
const turnKey = (c: ClockState) => `${c.active}${c.log.length}`

export class Game {
  private view: GameView
  private time: TimeSource
  private undoStack: ClockState[] = []
  private startedAt = ''
  private viewListeners = new Set<() => void>()
  private frameListeners = new Set<() => void>()
  private frame = 0
  private timer: ReturnType<typeof setTimeout> | undefined
  private levels: Record<Side, number> = { white: 0, black: 0 }
  private hiddenAt: number | null = null
  private lastSave = 0
  private opponentThink = 0

  constructor(time = new TimeSource()) {
    this.time = time
    this.view = this.restore() ?? this.fresh(settings.get().control, null)
    this.levels = { white: this.level('white'), black: this.level('black') }
    this.drawOpponent()
  }

  // --- abonnements ---------------------------------------------------------

  subscribe = (l: () => void) => {
    this.viewListeners.add(l)
    return () => void this.viewListeners.delete(l)
  }
  subscribeFrame = (l: () => void) => {
    this.frameListeners.add(l)
    return () => void this.frameListeners.delete(l)
  }
  getView = () => this.view

  private set(patch: Partial<GameView>) {
    const before = this.view.clock
    this.view = { ...this.view, ...patch }
    const now = this.view.clock
    if (before.status !== now.status) {
      wakeLock.want(now.status === 'running')
      if (now.status === 'finished') this.onFinished()
    }
    this.view.canUndo = this.undoStack.length > 0 && !this.view.challengeId && now.status !== 'finished'
    this.save()
    this.viewListeners.forEach((l) => l())
    this.frameListeners.forEach((l) => l())
    this.schedule()
  }

  // --- boucle --------------------------------------------------------------

  /**
   * Deux déclencheurs indépendants : l'image suivante pour l'affichage, et une
   * minuterie pour constater la chute même quand la page n'est plus dessinée.
   * Aucun des deux ne sert à mesurer le temps.
   */
  private schedule() {
    clearTimeout(this.timer)
    if (this.view.clock.status !== 'running') {
      cancelAnimationFrame(this.frame)
      this.frame = 0
      return
    }
    if (!this.frame) this.frame = requestAnimationFrame(this.onFrame)
    const at = flagInstant(this.view.clock)
    const wait = at === null ? 250 : Math.min(250, Math.max(0, at - this.time.now()))
    this.timer = setTimeout(this.check, wait)
  }

  private onFrame = () => {
    this.frame = 0
    this.check()
    this.frameListeners.forEach((l) => l())
  }

  private check = () => {
    this.detectInterruption()
    this.playOpponent()
    const now = this.time.now()
    const next = tick(this.view.clock, now)
    if (next !== this.view.clock) {
      feedback.flag()
      this.set({ clock: next })
    } else {
      this.checkAlerts()
      if (this.time.wall() - this.lastSave > SAVE_EVERY_MS) this.save()
      this.schedule()
    }
  }

  // --- interruptions -------------------------------------------------------

  private detectInterruption(): void {
    const gap = this.time.detectGap()
    if (!gap || this.view.clock.status !== 'running') return
    this.accountAbsence('suspended', gap.from, gap.ms)
  }

  private accountAbsence(cause: 'suspended' | 'background', from: number, ms: number) {
    const now = this.time.now()
    const before = turnElapsed(this.view.clock, from)
    const after = tick(this.view.clock, now)
    const debitedMs = Math.max(0, turnElapsed(after, now) - before)
    if (settings.get().onHidden === 'pause') {
      this.set({ clock: pause(refund(after, debitedMs, now), now), notice: { kind: 'auto-paused' } })
      return
    }
    if (after.status === 'finished') feedback.flag()
    this.set({ clock: after, notice: { kind: 'gap', cause, ms, debitedMs, turn: turnKey(after) } })
  }

  onVisibility = (visible: boolean) => {
    const { clock } = this.view
    if (!visible) {
      this.hiddenAt = clock.status === 'running' ? this.time.now() : null
      if (clock.status === 'running' && settings.get().onHidden === 'pause')
        this.set({ clock: pause(clock, this.time.now()), notice: { kind: 'auto-paused' } })
      this.save()
      return
    }
    const from = this.hiddenAt
    this.hiddenAt = null
    this.time.detectGap()
    if (from === null || settings.get().onHidden === 'pause') return
    const now = this.time.now()
    // La chute a pu être constatée en arrière-plan : on l'explique aussi au retour.
    const fell = clock.status === 'finished' && clock.finishReason === 'flag'
    if ((clock.status !== 'running' && !fell) || now - from < 1_000) return
    if (fell) {
      const at = clock[clock.active].flag!.at
      const debitedMs = Math.max(0, at - from)
      this.set({ notice: { kind: 'gap', cause: 'background', ms: now - from, debitedMs, turn: turnKey(clock) } })
    } else this.accountAbsence('background', from, now - from)
  }

  /** Rend au joueur le temps décompté pendant l'absence signalée. */
  refundGap = () => {
    const { notice, clock } = this.view
    if (notice?.kind !== 'gap' || !this.canRefund()) return
    this.set({ clock: refund(clock, notice.debitedMs, this.time.now()), notice: null })
  }
  canRefund = () => {
    const { notice, clock } = this.view
    return notice?.kind === 'gap' && notice.turn === turnKey(clock)
  }

  /** Après un rechargement : décompter (true) ou non le temps passé hors de l'application. */
  resolveRestore = (count: boolean) => {
    const { notice, clock } = this.view
    if (notice?.kind !== 'restored') return
    const now = this.time.now()
    if (!count) return this.set({ notice: null })
    const live = tick({ ...clock, status: 'running', resumedAt: now - notice.awayMs }, now)
    if (live.status === 'finished') feedback.flag()
    this.set({ clock: live, notice: null })
  }

  dismissNotice = () => this.set({ notice: null })

  // --- commandes -----------------------------------------------------------

  press = (side: Side, eventTime?: number) => {
    unlockAudio()
    if (this.view.challengeId && side === 'black' && findChallenge(this.view.challengeId)?.opponentMs) {
      if (this.view.clock.status !== 'ready') return
    }
    this.detectInterruption()
    this.pressAt(side, eventTime === undefined ? this.time.now() : this.time.fromEvent(eventTime))
  }

  private pressAt(side: Side, at: number) {
    const before = this.view.clock
    const { state, outcome } = press(before, side, at)
    if (outcome === 'started') {
      this.begin(state, side)
    } else if (outcome === 'moved') {
      this.undoStack.push(
        before.status === 'finished'
          ? // Appui valable traité après la chute : on mémorise l'état d'avant la chute.
            { ...before, status: 'running', finishReason: null, turnElapsedMs: state.log.at(-1)!.spentMs, [side]: { ...before[side], flag: null } }
          : freeze(before, at),
      )
      if (this.undoStack.length > 50) this.undoStack.shift()
      feedback.press(side)
      this.drawOpponent()
      this.levels[side] = this.level(side, state)
      this.set({ clock: state, hint: null })
      this.checkGoal(side)
    } else if (state !== before) {
      feedback.flag()
      this.set({ clock: state })
    } else if (before.status === 'ready') {
      this.set({ hint: { side, key: (this.view.hint?.key ?? 0) + 1 } })
    }
  }

  private begin(clock: ClockState, side: Side) {
    this.startedAt = new Date(this.time.wall()).toISOString()
    this.levels = { white: this.level('white', clock), black: this.level('black', clock) }
    feedback.press(side)
    this.drawOpponent()
    this.set({ clock, hint: null })
  }

  /** Bouton central : démarrer, mettre en pause ou reprendre. */
  toggle = () => {
    unlockAudio()
    this.detectInterruption()
    const now = this.time.now()
    const { clock } = this.view
    if (clock.status === 'ready') this.begin(start(clock, now), otherSide(clock.active))
    else if (clock.status === 'running') this.set({ clock: pause(clock, now) })
    else if (clock.status === 'paused') {
      const n = this.view.notice
      this.set({ clock: resume(clock, now), unlocked: false, notice: n?.kind === 'gap' ? n : null })
    }
  }

  pauseIfRunning = () => {
    if (this.view.clock.status === 'running') this.toggle()
  }

  /** Prépare une nouvelle partie. */
  load = (control: TimeControl, challengeId: string | null = null) => {
    this.undoStack = []
    this.view = this.fresh(control, challengeId)
    this.levels = { white: this.level('white'), black: this.level('black') }
    wakeLock.want(false)
    this.set({})
  }
  reset = () => this.load(this.view.clock.control, this.view.challengeId)

  end = () => this.set({ clock: finish(this.view.clock, this.time.now()) })

  addTime = (side: Side, ms: number) => this.correct(addTime(this.view.clock, side, ms))
  setTime = (side: Side, ms: number) => this.correct(setTime(this.view.clock, side, ms))
  setMoves = (side: Side, n: number) => this.correct(setMoves(this.view.clock, side, n))
  switchActive = () => this.correct(switchActive(this.view.clock))

  private correct(clock: ClockState) {
    if (this.locked() || clock === this.view.clock) return
    this.set({ clock })
    if (clock.status === 'finished') void this.record()
    this.levels = { white: this.level('white'), black: this.level('black') }
  }

  undo = () => {
    if (this.locked()) return
    const previous = this.undoStack.pop()
    if (!previous) return
    const { clock } = this.view
    const running = clock.status === 'running'
    this.set({
      clock: running
        ? { ...previous, status: 'running', resumedAt: this.time.now() }
        : { ...previous, status: 'paused' },
    })
    this.levels = { white: this.level('white'), black: this.level('black') }
  }

  locked = () => settings.get().competition && !this.view.challengeId && !this.view.unlocked && this.view.clock.status !== 'ready'
  unlock = () => this.set({ unlocked: true })

  setResult = (result: Result) => {
    this.set({ result })
    void this.record()
  }

  // --- lecture pour l'affichage --------------------------------------------

  timeText = (side: Side) =>
    formatClock(this.left(side), settings.get().tenthsBelowSec * 1000)
  left = (side: Side) => remaining(this.view.clock, side, this.time.now())
  /** Part du temps de référence restante, de 0 à 20, pour les jauges. */
  gauge = (side: Side) => {
    const c = this.view.clock
    const full = c.control[side].periods[0].timeMs + c.control[side].periods[0].bonusMs
    return Math.max(0, Math.min(20, Math.ceil((this.left(side) / full) * 20)))
  }
  delayText = () => {
    const ms = delayLeft(this.view.clock, this.time.now())
    return ms > 0 ? `${Math.ceil(ms / 1000)} s` : ''
  }

  level = (side: Side, clock = this.view.clock): number => {
    if (clock[side].flag) return 4
    const ms = remaining(clock, side, this.time.now())
    let level = 0
    settings.get().alerts.forEach((a, i) => {
      if (a.on && ms < a.seconds * 1000) level = i + 1
    })
    return level
  }

  private checkAlerts() {
    const side = this.view.clock.active
    const level = this.level(side)
    if (level > this.levels[side] && level < 4 && !(this.view.challengeId && side === 'black')) feedback.alert(level)
    this.levels[side] = level
  }

  // --- entraînement --------------------------------------------------------

  private drawOpponent() {
    const range = findChallenge(this.view.challengeId)?.opponentMs
    if (range) this.opponentThink = range[0] + Math.random() * (range[1] - range[0])
  }

  /** L'adversaire simulé appuie à l'instant prévu, pas à celui de la vérification. */
  private playOpponent() {
    const { clock, challengeId } = this.view
    if (!challengeId || clock.status !== 'running' || clock.active !== 'black' || clock.resumedAt === null) return
    if (!findChallenge(challengeId)?.opponentMs) return
    const at = clock.resumedAt + this.opponentThink - clock.turnElapsedMs
    if (this.time.now() >= at) this.pressAt('black', at)
  }

  private checkGoal(side: Side) {
    const c = findChallenge(this.view.challengeId)
    if (c && side === 'white' && this.view.clock.white.moves >= c.moves) this.end()
  }

  // --- fin et sauvegarde ---------------------------------------------------

  private onFinished() {
    const { clock, challengeId } = this.view
    const c = findChallenge(challengeId)
    if (c) {
      const spent = clock.log.filter((m) => m.side === 'white').map((m) => m.spentMs)
      const success = clock.white.moves >= c.moves
      const score = challengeScore(c, spent, this.left('white'), c.control.white.periods[0].timeMs, success)
      this.view.challengeResult = { success, score }
      if (success) feedback.success()
    }
    void this.record()
  }

  private async record() {
    const { clock, id, result, challengeId, challengeResult } = this.view
    if (!settings.get().recordStats || clock.log.length === 0 || clock.status !== 'finished') return
    const { names } = settings.get()
    const initial = createClock(clock.control)
    const first = clock.white.flag?.order === 1 ? 'white' : clock.black.flag?.order === 1 ? 'black' : null
    const g: GameRecord = {
      id,
      date: this.startedAt || new Date(this.time.wall()).toISOString(),
      white: names.white || 'Blancs',
      black: challengeId ? 'Adversaire simulé' : names.black || 'Noirs',
      control: clock.control,
      durationMs: totalElapsed(clock, 0),
      remaining: { white: this.left('white'), black: this.left('black') },
      start: { white: initial.white.bankMs, black: initial.black.bankMs },
      moves: { white: clock.white.moves, black: clock.black.moves },
      flag: first,
      result,
      log: clock.log,
      ...(challengeId && challengeResult ? { challenge: { id: challengeId, ...challengeResult } } : {}),
    }
    try {
      await games.put(g)
    } catch (e) {
      console.error('Enregistrement de la partie impossible', e)
    }
  }

  private fresh(control: TimeControl, challengeId: string | null): GameView {
    return {
      clock: createClock(control, settings.get().afterFlag === 'continue' && !challengeId),
      id: newId(), challengeId, notice: null, unlocked: false, canUndo: false, result: '*',
      challengeResult: null, hint: null,
    }
  }

  save = () => {
    const { clock, id, challengeId, result, notice } = this.view
    this.lastSave = this.time.wall()
    if (clock.status === 'ready' || (clock.status === 'finished' && challengeId)) return storage.remove(KEY)
    const snap: Snapshot = {
      v: 1, clock: freeze(clock, this.time.now()), wasRunning: clock.status === 'running',
      wall: this.lastSave, id, startedAt: this.startedAt, challengeId, result,
      notice: notice?.kind === 'restored' ? notice : null,
    }
    storage.set(KEY, snap)
  }

  private restore(): GameView | null {
    const s = storage.get<Snapshot>(KEY)
    if (!s || s.v !== 1 || !s.clock?.control) return null
    this.startedAt = s.startedAt
    const clock: ClockState = s.wasRunning ? { ...s.clock, status: 'paused', resumedAt: null } : s.clock
    // Second rechargement avant d'avoir répondu : l'absence continue de courir.
    const earlier = s.notice?.kind === 'restored' && s.notice.wasRunning ? s.notice.awayMs : null
    const pending = s.wasRunning || earlier !== null
    const awayMs = Math.max(0, this.time.wall() - s.wall) + (earlier ?? 0)
    return {
      clock, id: s.id, challengeId: s.challengeId, result: s.result, unlocked: false, canUndo: false,
      challengeResult: null, hint: null,
      notice: clock.status === 'finished' ? null : { kind: 'restored', awayMs, wasRunning: pending },
    }
  }
}

export const game = new Game()

if (typeof document !== 'undefined') {
  document.addEventListener('visibilitychange', () => game.onVisibility(document.visibilityState === 'visible'))
  addEventListener('pagehide', game.save)
}

export const useGame = () => useSyncExternalStore(game.subscribe, game.getView)
/** Se redessine seulement quand la valeur affichée change, pas à chaque image. */
export const useFrame = <T extends string | number>(read: () => T) =>
  useSyncExternalStore(game.subscribeFrame, read)
