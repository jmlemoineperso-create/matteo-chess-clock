import { describe, expect, it } from 'vitest'
import {
  MIN_TURN_MS, PRESETS, addTime, createClock, currentPeriod, delayLeft, finish, flagInstant, freeze,
  movesToControl, otherSide, pause, press, refund, remaining, resume, setMoves, setTime, start,
  sudden, switchActive, tick, totalElapsed,
  type ClockState, type Period, type Side, type TimeControl, type TimingMode,
} from '../../src/engine'

/** Horloge simulée : le temps n'avance que sur ordre du test. */
class Sim {
  t = 1_000
  s: ClockState
  constructor(control: TimeControl, continueAfterFlag = false) {
    this.s = createClock(control, continueAfterFlag)
  }
  wait(ms: number) { this.t += ms; return this }
  tick() { this.s = tick(this.s, this.t); return this }
  go() { this.s = start(this.s, this.t); return this }
  press(side: Side, at = this.t) {
    const r = press(this.s, side, at)
    this.s = r.state
    return r.outcome
  }
  /** Le joueur au trait réfléchit `ms` puis appuie. */
  play(ms: number) { this.wait(ms); return this.press(this.s.active) }
  left(side: Side) { return remaining(this.s, side, this.t) }
  both() { return [this.left('white'), this.left('black')] }
}

const S = 1_000
const M = 60_000
const ctl = (mode: TimingMode, white: Period[], black = white, extra: Partial<TimeControl> = {}): TimeControl => ({
  id: 't', name: 't', category: 'perso', mode, white: { periods: white }, black: { periods: black },
  starts: 'white', bonusFromFirstMove: true, ...extra,
})
const preset = (id: string) => PRESETS.find((p) => p.id === id)!

describe('démarrage et alternance', () => {
  it("ne décompte rien tant que la partie n'a pas commencé", () => {
    const g = new Sim(preset('5+0')).wait(60 * S)
    expect(g.both()).toEqual([5 * M, 5 * M])
  })
  it("se lance par l'appui de l'adversaire du premier joueur", () => {
    const g = new Sim(preset('5+0'))
    expect(g.press('white')).toBe('ignored-wrong-side')
    expect(g.s.status).toBe('ready')
    expect(g.press('black')).toBe('started')
    g.wait(3 * S)
    expect(g.both()).toEqual([5 * M - 3 * S, 5 * M])
  })
  it('respecte le joueur qui commence', () => {
    const g = new Sim({ ...preset('5+0'), starts: 'black' })
    expect(g.press('white')).toBe('started')
    g.wait(S)
    expect(g.both()).toEqual([5 * M, 5 * M - S])
  })
  it('un seul compteur tourne, et les coups sont comptés', () => {
    const g = new Sim(preset('5+0')).go()
    expect(g.play(10 * S)).toBe('moved')
    g.wait(4 * S)
    expect(g.both()).toEqual([290 * S, 296 * S])
    g.press('black')
    g.wait(1 * S)
    expect(g.both()).toEqual([289 * S, 296 * S])
    expect([g.s.white.moves, g.s.black.moves]).toEqual([1, 1])
  })
})

describe('Fischer', () => {
  it('crédite le bonus dès le premier coup, puis après chaque coup', () => {
    const g = new Sim(preset('3+2')).go()
    expect(g.left('white')).toBe(182 * S)
    g.play(5 * S)
    expect(g.left('white')).toBe(179 * S)
  })
  it('est cumulatif : jouer plus vite que le bonus fait gagner du temps', () => {
    const g = new Sim(preset('3+2')).go()
    g.play(500)
    expect(g.left('white')).toBe(182 * S - 500 + 2 * S)
  })
  it('peut ignorer le bonus du premier coup', () => {
    const g = new Sim({ ...preset('3+2'), bonusFromFirstMove: false }).go()
    expect(g.left('white')).toBe(180 * S)
    g.play(5 * S)
    expect(g.left('white')).toBe(177 * S)
  })
})

describe('Bronstein', () => {
  const c = ctl('bronstein', sudden(5, 3))
  it('rembourse le temps utilisé quand il est inférieur au délai', () => {
    const g = new Sim(c).go()
    const before = g.left('white')
    g.wait(2 * S)
    expect(g.left('white')).toBe(before - 2 * S)
    g.press('white')
    expect(g.left('white')).toBe(before)
  })
  it('rembourse au plus le délai', () => {
    const g = new Sim(c).go()
    const before = g.left('white')
    g.play(10 * S)
    expect(g.left('white')).toBe(before - 7 * S)
  })
  it('ne fait jamais gagner de temps', () => {
    const g = new Sim(c).go()
    const before = g.both()
    for (let i = 0; i < 40; i++) g.play(200)
    expect(g.both()).toEqual(before)
  })
  it('conserve le remboursement après une correction en pause', () => {
    const g = new Sim(c).go().wait(2 * S)
    g.s = pause(g.s, g.t)
    g.s = addTime(g.s, 'white', 10 * S)
    g.s = resume(g.s, g.t)
    const now = g.left('white')
    g.play(S)
    expect(g.left('white')).toBe(now - S + 3 * S)
  })
})

describe('délai simple', () => {
  const c = ctl('delay', sudden(5, 5))
  it('ne touche pas au temps principal pendant le délai', () => {
    const g = new Sim(c).go().wait(4 * S)
    expect(g.left('white')).toBe(5 * M)
    expect(delayLeft(g.s, g.t)).toBe(S)
    g.wait(3 * S)
    expect(g.left('white')).toBe(5 * M - 2 * S)
    expect(delayLeft(g.s, g.t)).toBe(0)
  })
  it('rend un délai complet à chaque coup, sans cumul', () => {
    const g = new Sim(c).go()
    g.play(S); g.play(S)
    expect(delayLeft(g.s, g.t)).toBe(5 * S)
    expect(g.both()).toEqual([5 * M, 5 * M])
  })
  it('une correction en pause ne redonne pas de délai', () => {
    const g = new Sim(c).go().wait(4 * S)
    g.s = pause(g.s, g.t)
    g.s = setTime(g.s, 'white', 60 * S)
    g.s = resume(g.s, g.t)
    g.wait(2 * S)
    expect(g.left('white')).toBe(59 * S)
  })
  it('équivaut au Bronstein : même instant de chute, réserve décalée du délai', () => {
    const d = new Sim(ctl('delay', sudden(1, 3))).go()
    const b = new Sim(ctl('bronstein', sudden(1, 3))).go()
    for (const ms of [500, 2000, 3000, 9000, 4100, 20000, 1000]) {
      d.play(ms); b.play(ms)
      expect(b.left('white')).toBe(d.left('white') + 3 * S)
      expect(flagInstant(b.s)).toBe(flagInstant(d.s))
    }
  })
})

describe('sablier', () => {
  const g0 = () => new Sim(ctl('hourglass', sudden(1))).go()
  it("transfère en continu le temps à l'adversaire", () => {
    const g = g0().wait(10 * S)
    expect(g.both()).toEqual([50 * S, 70 * S])
    g.press('white')
    g.wait(25 * S)
    expect(g.both()).toEqual([75 * S, 45 * S])
  })
  it('conserve le total, même à la chute du drapeau et après correction', () => {
    const g = g0().wait(10 * S)
    g.s = pause(g.s, g.t)
    g.s = setTime(g.s, 'black', 30 * S)
    expect(g.both()).toEqual([50 * S, 30 * S])
    g.s = setTime(g.s, 'white', 20 * S)
    expect(g.both()).toEqual([20 * S, 30 * S])
    g.s = resume(g.s, g.t)
    g.wait(500 * S).tick()
    expect(g.both()).toEqual([0, 50 * S])
    expect(g.s.status).toBe('finished')
  })
})

describe('temps par coup', () => {
  it('repart du temps plein à chaque coup, sans report', () => {
    const g = new Sim(preset('coup-10')).go()
    g.play(9 * S)
    expect(g.left('white')).toBe(10 * S)
    g.wait(10 * S).tick()
    expect(g.s.black.flag?.order).toBe(1)
  })
})

describe('cadences asymétriques et Armageddon', () => {
  it('gère des temps et des incréments propres à chaque joueur', () => {
    const g = new Sim(ctl('fischer', sudden(5, 1), sudden(3, 4))).go()
    expect(g.both()).toEqual([301 * S, 184 * S])
    g.play(10 * S); g.play(10 * S)
    expect(g.both()).toEqual([292 * S, 178 * S])
  })
  it('Armageddon 5 contre 4 : +3 s à partir du 61e coup seulement', () => {
    const g = new Sim(preset('arma-5-4')).go()
    expect(g.both()).toEqual([300 * S, 240 * S])
    for (let i = 0; i < 59 * 2; i++) g.play(S)
    expect(g.left('white')).toBe(241 * S)
    g.play(S)
    expect(g.s.white.moves).toBe(60)
    expect(g.left('white')).toBe(243 * S)
    g.play(S); g.play(S)
    expect(g.left('white')).toBe(245 * S)
  })
})

describe('cadences multiséquences', () => {
  const c = preset('multi-100-50-15')
  const fast = (g: Sim, moves: number) => { for (let i = 0; i < moves * 2; i++) g.play(30 * S) }
  it('ajoute le temps au coup exact de chaque contrôle', () => {
    const g = new Sim(c).go()
    const base = 100 * M + 30 * S
    expect(g.left('white')).toBe(base)
    fast(g, 39)
    expect(movesToControl(g.s, 'white')).toBe(1)
    expect(g.left('white')).toBe(base)
    fast(g, 1)
    expect(g.left('white')).toBe(base + 50 * M)
    expect(movesToControl(g.s, 'white')).toBe(20)
    fast(g, 20)
    expect(g.left('white')).toBe(base + 65 * M)
    expect(movesToControl(g.s, 'white')).toBeNull()
  })
  it("applique l'incrément propre à chaque période", () => {
    const g = new Sim(ctl('fischer', [
      { moves: 2, timeMs: 60 * S, bonusMs: 0 }, { moves: null, timeMs: 10 * S, bonusMs: 5 * S },
    ])).go()
    g.play(S); g.play(S)
    expect(g.left('white')).toBe(59 * S)
    g.play(S)
    expect(g.left('white')).toBe(58 * S + 10 * S + 5 * S)
    expect(currentPeriod(g.s, 'white').bonusMs).toBe(5 * S)
  })
  it('garde Bronstein et délai simple équivalents au changement de délai', () => {
    const ps: Period[] = [{ moves: 2, timeMs: 60 * S, bonusMs: 2 * S }, { moves: null, timeMs: 10 * S, bonusMs: 5 * S }]
    const d = new Sim(ctl('delay', ps)).go()
    const b = new Sim(ctl('bronstein', ps)).go()
    for (const ms of [1000, 3000, 2500, 800, 6000, 4000, 7000]) {
      d.play(ms); b.play(ms)
      expect(flagInstant(b.s)).toBe(flagInstant(d.s))
    }
  })
  it('un drapeau tombe si les coups requis ne sont pas joués', () => {
    const g = new Sim(c).go().wait(100 * M + 30 * S).tick()
    expect(g.s.white.flag).not.toBeNull()
  })
  it('corriger le nombre de coups change la période, pas le temps', () => {
    const g = new Sim(c).go().wait(7 * S)
    g.s = pause(g.s, g.t)
    const t = g.both()
    g.s = setMoves(g.s, 'white', 45)
    expect(g.both()).toEqual(t)
    expect(movesToControl(g.s, 'white')).toBe(15)
  })
})

describe('fin du temps', () => {
  it("date la chute à l'instant exact, même constatée en retard", () => {
    const g = new Sim(preset('1+0')).go()
    const t0 = g.t
    g.wait(75 * S).tick()
    expect(g.s.white.flag).toEqual({ order: 1, at: t0 + 60 * S })
    expect(g.s.turnElapsedMs).toBe(60 * S)
    expect(g.left('white')).toBe(0)
    expect(g.s.finishReason).toBe('flag')
  })
  it("ne tombe pas une milliseconde trop tôt", () => {
    const g = new Sim(preset('1+0')).go().wait(60 * S - 1).tick()
    expect(g.s.white.flag).toBeNull()
    g.wait(1).tick()
    expect(g.s.white.flag).not.toBeNull()
  })
  it('refuse un appui postérieur à la chute', () => {
    const g = new Sim(preset('1+0')).go()
    expect(g.play(60 * S + 1)).toBe('ignored-not-running')
    expect(g.s.white.moves).toBe(0)
  })
  it("accepte un appui antérieur à la chute, traité en retard", () => {
    const g = new Sim(preset('1+0')).go()
    const t0 = g.t
    g.wait(60 * S + 400).tick()
    expect(g.s.status).toBe('finished')
    expect(g.press('white', t0 + 60 * S - 50)).toBe('moved')
    expect(g.left('white')).toBe(50)
    expect(g.left('black')).toBe(60 * S - 450)
  })
  it("peut laisser tourner l'adversaire et retient l'ordre des chutes", () => {
    const g = new Sim(preset('1+0'), true).go().wait(61 * S).tick()
    expect(g.s.status).toBe('running')
    expect(g.press('white')).toBe('moved')
    expect(g.left('white')).toBe(0)
    g.wait(60 * S).tick()
    expect(g.s.black.flag?.order).toBe(2)
    expect(g.s.status).toBe('finished')
  })
  it('un incrément ne relève pas un drapeau tombé', () => {
    const g = new Sim(preset('1+1'), true).go().wait(62 * S).tick()
    g.press('white')
    expect(g.left('white')).toBe(0)
  })
})

describe('pause, corrections, commandes', () => {
  it('la pause fige tout, la reprise ne perd rien', () => {
    const g = new Sim(preset('5+3')).go().wait(7 * S)
    g.s = pause(g.s, g.t)
    const t = g.both()
    g.wait(3600 * S).tick()
    expect(g.both()).toEqual(t)
    expect(g.press('white')).toBe('ignored-not-running')
    g.s = resume(g.s, g.t)
    g.wait(S)
    expect(g.left('white')).toBe(t[0] - S)
    g.press('white')
    expect(g.s.log[0].spentMs).toBe(8 * S)
  })
  it('refuse de corriger un temps pendant la marche', () => {
    const g = new Sim(preset('5+0')).go()
    expect(setTime(g.s, 'white', 1)).toBe(g.s)
  })
  it('rendre du temps après la chute relève le drapeau et met en pause', () => {
    const g = new Sim(preset('1+0')).go().wait(90 * S).tick()
    g.s = addTime(g.s, 'white', 30 * S)
    expect(g.s.status).toBe('paused')
    expect(g.s.white.flag).toBeNull()
    expect(g.left('white')).toBe(30 * S)
  })
  it('donner le trait ne compte pas de coup', () => {
    const g = new Sim(preset('5+0')).go().wait(5 * S)
    g.s = switchActive(pause(g.s, g.t))
    g.s = resume(g.s, g.t)
    g.wait(2 * S)
    expect(g.both()).toEqual([295 * S, 298 * S])
    expect(g.s.white.moves).toBe(0)
  })
  it('terminer arrête la pendule et conserve la durée totale', () => {
    const g = new Sim(preset('5+0')).go()
    g.play(5 * S); g.wait(3 * S)
    g.s = finish(g.s, g.t)
    g.wait(99 * S)
    expect(g.s.finishReason).toBe('manual')
    expect(totalElapsed(g.s, g.t)).toBe(8 * S)
  })
})

describe('appuis rapides et simultanés', () => {
  it('un double appui ne compte qu’un coup', () => {
    const g = new Sim(preset('5+0')).go()
    g.play(5 * S)
    g.wait(40)
    expect(g.press('white')).toBe('ignored-wrong-side')
    expect(g.s.active).toBe('black')
    expect(g.s.log).toHaveLength(1)
  })
  it('appuis simultanés : un seul coup, quel que soit l’ordre reçu', () => {
    const a = new Sim(preset('5+0')).go().wait(5 * S)
    expect(a.press('white')).toBe('moved')
    expect(a.press('black')).toBe('ignored-too-soon')
    const b = new Sim(preset('5+0')).go().wait(5 * S)
    expect(b.press('black')).toBe('ignored-wrong-side')
    expect(b.press('white')).toBe('moved')
    expect(a.s).toEqual(b.s)
  })
  it('accepte une vraie riposte rapide', () => {
    const g = new Sim(preset('5+0')).go()
    g.play(5 * S)
    expect(g.play(MIN_TURN_MS)).toBe('moved')
  })
})

describe('indépendance vis-à-vis du rafraîchissement', () => {
  it('10 000 vérifications ou aucune donnent le même résultat', () => {
    for (const c of PRESETS) {
      const run = (steps: number) => {
        const g = new Sim(c).go()
        for (let i = 0; i < 30; i++) {
          const think = 200 + ((i * 7919) % 6000)
          for (let k = 0; k < steps; k++) { g.wait(think / steps).tick() }
          if (!steps) g.wait(think)
          g.press(g.s.active)
        }
        return g.both()
      }
      const [w, b] = run(0)
      const [w2, b2] = run(64)
      expect(w2).toBeCloseTo(w, 5)
      expect(b2).toBeCloseTo(b, 5)
    }
  })
  it('aucune dérive sur une partie longue : bilan exact', () => {
    const g = new Sim(preset('90+30')).go()
    let white = 0
    for (let i = 0; i < 300; i++) {
      const ms = 1000 + ((i * 104729) % 25000)
      if (g.s.active === 'white') white += ms
      expect(g.play(ms)).toBe('moved')
    }
    expect(g.left('white')).toBe(90 * M + 30 * S - white + 150 * 30 * S)
  })
})

describe('interruption', () => {
  it('rend exactement le temps perdu, y compris si le drapeau est tombé pendant', () => {
    const g = new Sim(preset('1+0')).go().wait(20 * S)
    const before = g.left('white')
    const e0 = g.t
    g.wait(300 * S).tick()
    expect(g.s.status).toBe('finished')
    const debited = g.s.turnElapsedMs - 20 * S
    g.s = refund(g.s, debited, g.t)
    expect(g.s.status).toBe('paused')
    expect(g.left('white')).toBe(before)
    expect(e0).toBeLessThan(g.t)
  })
  it('un état figé se sérialise et se restaure à l’identique', () => {
    for (const c of PRESETS) {
      const g = new Sim(c).go()
      g.play(3 * S); g.play(2 * S); g.wait(1500)
      const live = g.both()
      const restored = JSON.parse(JSON.stringify(freeze(g.s, g.t))) as ClockState
      expect([remaining(restored, 'white', 0), remaining(restored, 'black', 0)]).toEqual(live)
      expect(restored.active).toBe(g.s.active)
      expect(otherSide(otherSide(restored.active))).toBe(restored.active)
    }
  })
})
