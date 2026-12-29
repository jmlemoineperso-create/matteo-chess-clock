import { describe, type Side } from '../engine'
import { NATIVE, native } from '../app/native-bridge'
import type { GameRecord } from './games'

const RESULT_LABEL: Record<string, string> = {
  '1-0': '1-0', '0-1': '0-1', '1/2-1/2': '½-½', '*': 'Non renseigné',
}
const sec = (ms: number) => (ms / 1000).toFixed(1).replace('.', ',')

/** Séparateur « ; » et virgule décimale : s'ouvre directement dans un tableur français. */
function cell(v: string | number): string {
  let s = String(v)
  // Un nom commençant par = + - @ serait exécuté comme formule par un tableur.
  if (typeof v === 'string' && /^[=+\-@\t]/.test(s)) s = `'${s}`
  return /[";\n\r]/.test(s) ? `"${s.replaceAll('"', '""')}"` : s
}
const toCsv = (rows: (string | number)[][]) => '\ufeff' + rows.map((r) => r.map(cell).join(';')).join('\r\n') + '\r\n'

export function average(g: GameRecord, side: Side): number {
  const own = g.log.filter((m) => m.side === side)
  return own.length ? own.reduce((s, m) => s + m.spentMs, 0) / own.length : 0
}

export function gamesCsv(list: GameRecord[]): string {
  return toCsv([
    ['Date', 'Blancs', 'Noirs', 'Cadence', 'Durée (s)', 'Coups Blancs', 'Coups Noirs', 'Restant Blancs (s)',
      'Restant Noirs (s)', 'Moyenne Blancs (s)', 'Moyenne Noirs (s)', 'Drapeau', 'Résultat', 'Exercice'],
    ...list.map((g) => [
      new Date(g.date).toLocaleString('fr-FR'), g.white, g.black, `${g.control.name} (${describe(g.control)})`,
      sec(g.durationMs), g.moves.white, g.moves.black, sec(g.remaining.white), sec(g.remaining.black),
      sec(average(g, 'white')), sec(average(g, 'black')),
      g.flag ? (g.flag === 'white' ? 'Blancs' : 'Noirs') : '', RESULT_LABEL[g.result],
      g.challenge ? `${g.challenge.id} ${g.challenge.success ? 'réussi' : 'échoué'}` : '',
    ]),
  ])
}

export function movesCsv(list: GameRecord[]): string {
  return toCsv([
    ['Partie', 'Date', 'Ordre', 'Joueur', 'Couleur', 'Coup', 'Temps utilisé (s)', 'Temps restant (s)'],
    ...list.flatMap((g) =>
      g.log.map((m, i) => [
        g.id, new Date(g.date).toLocaleString('fr-FR'), i + 1, m.side === 'white' ? g.white : g.black,
        m.side === 'white' ? 'Blancs' : 'Noirs', m.n, sec(m.spentMs), sec(m.remainingMs),
      ]),
    ),
  ])
}

export const gamesJson = (list: GameRecord[]) =>
  JSON.stringify({ application: 'MATTEO — CHESS CLOCK PRO', version: 1, unite: 'ms', parties: list }, null, 2)

/** Enregistre un fichier : choix du dossier sur Android natif, feuille de partage sur iPhone et iPad installés. */
export async function saveFile(name: string, content: string, type: string) {
  if (NATIVE) {
    try {
      await native.saveFile({ name, type, content })
    } catch {
      alert("Le fichier n'a pas pu être enregistré. Choisissez un autre dossier.")
    }
    return
  }
  const file = new File([content], name, { type })
  const standaloneIos = (navigator as { standalone?: boolean }).standalone === true
  if (standaloneIos && navigator.canShare?.({ files: [file] })) {
    try {
      await navigator.share({ files: [file] })
    } catch {
      /* partage annulé */
    }
    return
  }
  const url = URL.createObjectURL(file)
  const a = document.createElement('a')
  a.href = url
  a.download = name
  a.click()
  setTimeout(() => URL.revokeObjectURL(url), 10_000)
}
