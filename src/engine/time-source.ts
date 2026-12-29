/**
 * Référence temporelle.
 *
 * performance.now() est monotone mais, selon le système, ne progresse pas
 * pendant la mise en veille de l'appareil. On la compare donc à l'horloge
 * système : un écart brusque révèle une suspension (ou un changement d'heure,
 * ce qu'une page web ne peut pas distinguer). Le temps perdu est réinjecté dans
 * l'horloge corrigée et signalé, pour que l'utilisateur tranche.
 */
export interface RawTime {
  mono(): number
  wall(): number
}

export const browserTime: RawTime = {
  mono: () => performance.now(),
  wall: () => Date.now(),
}

/** En dessous, un écart est attribué au réglage fin de l'horloge système. */
export const GAP_THRESHOLD_MS = 1_000

export interface Gap {
  /** Instant corrigé juste avant la suspension. */
  from: number
  ms: number
}

export class TimeSource {
  private offset = 0
  private lastMono: number
  private lastWall: number

  constructor(private raw: RawTime = browserTime) {
    this.lastMono = raw.mono()
    this.lastWall = raw.wall()
  }

  /** Instant corrigé, monotone. */
  now(): number {
    return this.raw.mono() + this.offset
  }

  wall(): number {
    return this.raw.wall()
  }

  /** À appeler régulièrement et avant toute décision. */
  detectGap(): Gap | null {
    const mono = this.raw.mono()
    const wall = this.raw.wall()
    const missing = wall - this.lastWall - (mono - this.lastMono)
    const from = this.lastMono + this.offset
    this.lastMono = mono
    this.lastWall = wall
    if (missing < GAP_THRESHOLD_MS) return null
    this.offset += missing
    return { from, ms: missing }
  }

  /**
   * Convertit l'horodatage d'un événement d'entrée. Il date l'appui lui-même,
   * même si le fil d'exécution était occupé. Valeur aberrante : on prend l'instant présent.
   */
  fromEvent(timeStamp: number): number {
    const mono = this.raw.mono()
    const late = mono - timeStamp
    if (!(timeStamp > 0) || late < 0 || late > 10_000) return mono + this.offset
    return timeStamp + this.offset
  }
}
