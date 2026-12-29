/** Sons synthétisés (aucun fichier audio) et vibrations. */
import { settings } from './settings'

let ctx: AudioContext | null = null

/** Les navigateurs n'autorisent le son qu'après un geste : à appeler sur un appui. */
export function unlockAudio() {
  const s = settings.get()
  if (s.silent || (!s.pressSound && !s.alertSound)) return
  try {
    ctx ??= new AudioContext()
    if (ctx.state !== 'running') void ctx.resume()
  } catch {
    ctx = null
  }
}

function tone(freq: number, at: number, length: number, gain: number, type: OscillatorType = 'sine') {
  if (!ctx || ctx.state === 'closed') return
  const t = ctx.currentTime + at
  const osc = ctx.createOscillator()
  const amp = ctx.createGain()
  const volume = (settings.get().volume / 100) * gain
  osc.type = type
  osc.frequency.value = freq
  amp.gain.setValueAtTime(0, t)
  amp.gain.linearRampToValueAtTime(volume, t + 0.004)
  amp.gain.exponentialRampToValueAtTime(0.0001, t + length)
  osc.connect(amp).connect(ctx.destination)
  osc.start(t)
  osc.stop(t + length + 0.02)
}

export const canVibrate = () => typeof navigator !== 'undefined' && 'vibrate' in navigator

const buzz = (pattern: number | number[]) => {
  const s = settings.get()
  if (s.vibrate && !s.silent && canVibrate()) navigator.vibrate(pattern)
}

export const feedback = {
  press(side: 'white' | 'black') {
    const s = settings.get()
    if (!s.silent && s.pressSound) {
      tone(side === 'white' ? 1900 : 1500, 0, 0.035, 0.5, 'triangle')
      tone(side === 'white' ? 420 : 340, 0, 0.05, 0.7)
    }
    buzz(12)
  },
  /** Niveaux 1 à 3, du plus lointain au plus urgent. */
  alert(level: number) {
    const s = settings.get()
    if (!s.silent && s.alertSound) for (let i = 0; i < level; i++) tone(880, i * 0.16, 0.11, 0.6)
    buzz(Array.from({ length: level * 2 - 1 }, (_, i) => (i % 2 ? 70 : 90)))
  },
  flag() {
    const s = settings.get()
    if (!s.silent && s.alertSound) [660, 550, 440].forEach((f, i) => tone(f, i * 0.24, 0.32, 0.8, 'triangle'))
    buzz([350, 120, 350])
  },
  success() {
    const s = settings.get()
    if (!s.silent && s.alertSound) [523, 659, 784].forEach((f, i) => tone(f, i * 0.1, 0.22, 0.6))
  },
}
