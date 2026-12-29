import { describe, expect, it } from 'vitest'
import {
  PRESETS, TimeSource, describe as describeControl, fideCategory, formatClock, formatDuration, validateControl,
} from '../../src/engine'

const byId = (id: string) => PRESETS.find((p) => p.id === id)!

describe('affichage du temps', () => {
  it.each([
    [300_000, '5:00'], [299_999, '5:00'], [299_000, '4:59'], [3_600_000, '1:00:00'], [5_400_000, '1:30:00'],
    [20_001, '0:21'], [20_000, '20.0'], [9_940, '10.0'], [9_900, '9.9'], [1, '0.1'], [0, '0.0'], [-5, '0.0'],
  ])('%i ms -> %s', (ms, text) => expect(formatClock(ms, 20_000)).toBe(text))
  it('sans dixièmes, 0:00 seulement à la chute', () => {
    expect(formatClock(1, 0)).toBe('0:01')
    expect(formatClock(0, 0)).toBe('0:00')
  })
  it('seuil des dixièmes au-delà d’une minute', () => expect(formatClock(65_300, 120_000)).toBe('1:05.3'))
  it('durées', () => {
    expect(formatDuration(4_200)).toBe('4,2\u00a0s')
    expect(formatDuration(65_000)).toBe('1\u00a0min\u00a005')
    expect(formatDuration(3_720_000)).toBe('1\u00a0h\u00a002\u00a0min')
  })
})

describe('bibliothèque de cadences', () => {
  it('contient toutes les cadences demandées et chacune est valide', () => {
    for (const id of ['1+0', '1+1', '2+1', '3+0', '3+2', '5+0', '5+3', '10+0', '10+5', '15+10', '20+10', '25+10', '30+0', '60+0', '60+30', '90+30'])
      expect(byId(id), id).toBeTruthy()
    for (const p of PRESETS) expect(validateControl(p), p.id).toEqual([])
    expect(new Set(PRESETS.map((p) => p.id)).size).toBe(PRESETS.length)
  })
  it('classe selon les définitions FIDE', () => {
    expect(fideCategory(byId('3+2'))).toBe('Blitz')
    expect(fideCategory(byId('10+0'))).toBe('Blitz')
    expect(fideCategory(byId('10+5'))).toBe('Rapide')
    expect(fideCategory(byId('60+0'))).toBe('Classique')
    expect(fideCategory(byId('multi-90-30'))).toBe('Classique')
    expect(fideCategory(byId('sablier-1'))).toBeNull()
  })
  it('refuse les cadences incohérentes', () => {
    const c = structuredClone(byId('multi-90-30'))
    c.white.periods[0].moves = null
    expect(validateControl(c).length).toBeGreaterThan(0)
    const z = structuredClone(byId('5+0'))
    z.black.periods[0].timeMs = 0
    expect(validateControl(z).length).toBeGreaterThan(0)
  })
  it('décrit les cadences en français', () => {
    expect(describeControl(byId('arma-10-7'))).toBe('Blancs 10\u00a0min / Noirs 7\u00a0min')
  })
})

describe('référence temporelle', () => {
  const make = () => {
    const raw = { m: 100, w: 1e12, mono() { return this.m }, wall() { return this.w } }
    const go = (mono: number, wall = mono) => { raw.m += mono; raw.w += wall }
    return { raw, go, src: new TimeSource(raw) }
  }
  it("n'annonce rien en marche normale, ni pour un petit réglage d'heure", () => {
    const { go, src } = make()
    go(5000); expect(src.detectGap()).toBeNull()
    go(1000, 1400); expect(src.detectGap()).toBeNull()
    expect(src.now()).toBe(6100)
  })
  it('détecte une veille où l’horloge monotone s’est arrêtée et réintègre le temps', () => {
    const { go, src } = make()
    go(1000); src.detectGap()
    go(200, 45_200)
    expect(src.detectGap()).toEqual({ from: 1100, ms: 45_000 })
    expect(src.now()).toBe(1300 + 45_000)
    expect(src.detectGap()).toBeNull()
  })
  it('ignore un recul de l’horloge système', () => {
    const { go, src } = make()
    go(1000, -3_600_000)
    expect(src.detectGap()).toBeNull()
    expect(src.now()).toBe(1100)
  })
  it('utilise l’horodatage de l’appui, sauf valeur aberrante', () => {
    const { go, src } = make()
    go(1000)
    expect(src.fromEvent(800)).toBe(800)
    expect(src.fromEvent(0)).toBe(1100)
    expect(src.fromEvent(5000)).toBe(1100)
  })
})
