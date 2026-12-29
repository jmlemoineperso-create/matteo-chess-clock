import { useEffect, useState } from 'react'
import { PREVIEW } from '../../app/pwa'
import { findChallenge } from '../../app/challenges'
import { go } from '../../app/router'
import { useSettings } from '../../app/settings'
import { analyse } from '../../data/analysis'
import { gamesCsv, gamesJson, movesCsv, saveFile } from '../../data/export'
import { games, type GameRecord, type Result } from '../../data/games'
import { describe, formatClock, formatDuration, type Side } from '../../engine'
import { RemainingChart, SERIES, SpentCharts } from '../charts'
import { Icon } from '../Icon'
import { Btn, Choice, Confirm, Dialog, Page, type ConfirmRequest } from '../kit'

export function useGames(): GameRecord[] | null {
  const [list, setList] = useState<GameRecord[] | null>(null)
  useEffect(() => {
    let live = true
    const load = () => void games.all().then((l) => live && setList(l), () => live && setList([]))
    load()
    const off = games.subscribe(load)
    return () => {
      live = false
      off()
    }
  }, [])
  return list
}

const RESULT: Record<Result, string> = { '1-0': '1-0', '0-1': '0-1', '1/2-1/2': '½-½', '*': 'sans résultat' }
const day = (iso: string) => new Date(iso).toLocaleString('fr-FR', { dateStyle: 'medium', timeStyle: 'short' })
const stamp = () => new Date().toISOString().slice(0, 10)

export function Stats() {
  const list = useGames()
  const s = useSettings()
  const [filter, setFilter] = useState<'all' | 'games' | 'training'>('all')
  const [exporting, setExporting] = useState(false)
  const [confirm, setConfirm] = useState<ConfirmRequest | null>(null)
  if (!list) return <Page title="Statistiques"><p className="text-muted">Chargement…</p></Page>

  const shown = list.filter((g) => filter === 'all' || (filter === 'training') === !!g.challenge)
  const duration = shown.reduce((t, g) => t + g.durationMs, 0)
  const moves = shown.reduce((t, g) => t + g.log.length, 0)

  return (
    <Page title="Statistiques" action={list.length > 0 && <Btn icon="download" onClick={() => setExporting(true)}>Exporter</Btn>}>
      {list.length === 0 ? (
        <div className="py-8">
          <p className="mb-5 max-w-prose">{s.recordStats ? "Aucune partie enregistrée. Jouez, puis touchez Terminer : le temps de chaque coup s'affichera ici." : "L'enregistrement des parties est désactivé dans les réglages."}</p>
          <Btn kind="primary" onClick={() => go(s.recordStats ? 'pendule' : 'reglages')}>{s.recordStats ? 'Ouvrir la pendule' : 'Ouvrir les réglages'}</Btn>
        </div>
      ) : (
        <>
          <Choice label="Filtrer" value={filter} options={[['all', 'Tout'], ['games', 'Parties'], ['training', 'Entraînement']]} onChange={setFilter} />
          <dl className="nums my-6 grid grid-cols-3 gap-4">
            {[['Parties', String(shown.length)], ['Temps joué', formatDuration(duration)], ['Moyenne par coup', moves ? formatDuration(duration / moves) : '–']].map(([k, v]) => (
              <div key={k}><dt className="text-muted">{k}</dt><dd className="font-display text-2xl font-bold sm:text-3xl">{v}</dd></div>
            ))}
          </dl>
          <ul className="divide-y divide-line border-y border-line">
            {shown.map((g) => (
              <li key={g.id}>
                <a href={`#/statistiques/${encodeURIComponent(g.id)}`} className="flex min-h-16 items-center gap-3 py-2.5 active:bg-panel">
                  <span className="min-w-0 flex-1">
                    <span className="block truncate text-lg font-bold">
                      {g.challenge ? findChallenge(g.challenge.id)?.title ?? 'Entraînement' : `${g.white} – ${g.black}`}
                    </span>
                    <span className="nums block text-muted">{day(g.date)} · {g.control.name} · {Math.max(g.moves.white, g.moves.black)} coups</span>
                  </span>
                  <span className="nums font-display text-xl font-bold">{g.challenge ? `${g.challenge.score}/100` : g.result === '*' ? '' : RESULT[g.result]}</span>
                  <span className="text-muted"><Icon name="next" size={20} /></span>
                </a>
              </li>
            ))}
          </ul>
          <Btn kind="ghost" icon="trash" className="mt-6" onClick={() =>
            setConfirm({ title: 'Effacer tout l’historique ?', body: `${list.length} enregistrement${list.length > 1 ? 's' : ''} seront supprimés définitivement de cet appareil. Exportez-les d’abord si vous voulez les garder.`, yes: 'Tout effacer', onYes: () => void games.clear() })}>
            Effacer l'historique
          </Btn>
        </>
      )}
      {exporting && (
        <Dialog title="Exporter les statistiques" onClose={() => setExporting(false)}>
          <p className="mb-4 text-muted">{shown.length} enregistrement{shown.length > 1 ? 's' : ''}, selon le filtre choisi.</p>
          {PREVIEW && <p className="mb-4 text-warn">Les téléchargements sont bloqués dans cet aperçu. L'export fonctionnera dans l'application mise en ligne.</p>}
          <div className="grid gap-2">
            <Btn disabled={PREVIEW} onClick={() => void saveFile(`parties-${stamp()}.csv`, gamesCsv(shown), 'text/csv')}>CSV, une ligne par partie</Btn>
            <Btn disabled={PREVIEW} onClick={() => void saveFile(`coups-${stamp()}.csv`, movesCsv(shown), 'text/csv')}>CSV, une ligne par coup</Btn>
            <Btn disabled={PREVIEW} onClick={() => void saveFile(`parties-${stamp()}.json`, gamesJson(shown), 'application/json')}>JSON complet</Btn>
          </div>
        </Dialog>
      )}
      {confirm && <Confirm request={confirm} onClose={() => setConfirm(null)} />}
    </Page>
  )
}

export function StatsDetail({ id }: { id: string }) {
  const list = useGames()
  const [confirm, setConfirm] = useState<ConfirmRequest | null>(null)
  const g = list?.find((x) => x.id === id)
  if (!list) return <Page title="Partie" to="statistiques"><p className="text-muted">Chargement…</p></Page>
  if (!g) return <Page title="Partie introuvable" to="statistiques"><p>Cette partie a été supprimée.</p></Page>
  const a = { white: analyse(g, 'white'), black: analyse(g, 'black') }
  const rows: [string, (s: Side) => string][] = [
    ['Temps restant', (x) => formatClock(g.remaining[x], 60_000)],
    ['Temps utilisé', (x) => formatDuration(a[x].totalMs)],
    ['Moyenne par coup', (x) => formatDuration(a[x].averageMs)],
    ['Médiane par coup', (x) => formatDuration(a[x].medianMs)],
    ['Plus longue réflexion', (x) => (a[x].longest ? `${formatDuration(a[x].longest!.ms)} (coup\u00a0${a[x].longest!.n})` : '–')],
    ['Coups joués', (x) => String(g.moves[x])],
    ['Coups sous 30 s', (x) => `${Math.round(a[x].pressure * 100)} %`],
  ]
  return (
    <Page title={g.challenge ? findChallenge(g.challenge.id)?.title ?? 'Entraînement' : `${g.white} – ${g.black}`} to="statistiques">
      <p className="nums mb-1">{day(g.date)}, {formatDuration(g.durationMs)}</p>
      <p className="mb-5 text-muted">{/^\d+\+\d+$/.test(g.control.name) ? g.control.name : `${g.control.name} : ${describe(g.control)}`}
        {g.flag && `. Drapeau tombé : ${g.flag === 'white' ? 'Blancs' : 'Noirs'}.`}
        {g.challenge && `. ${g.challenge.success ? 'Réussi' : 'Manqué'}, ${g.challenge.score}/100.`}</p>
      {!g.challenge && (
        <div className="mb-7">
          <Choice<Result> label="Résultat" value={g.result} options={[['1-0', '1-0'], ['1/2-1/2', '½-½'], ['0-1', '0-1'], ['*', 'Aucun']]} onChange={(result) => void games.put({ ...g, result })} />
        </div>
      )}
      <div className="mb-8 rounded-lg bg-panel p-4"><RemainingChart game={g} /></div>
      <div className="mb-8 rounded-lg bg-panel p-4"><SpentCharts game={g} /></div>

      <h2 className="mb-2 text-xl">Gestion du temps</h2>
      <table className="nums mb-8 w-full">
        <thead><tr className="border-b border-line text-left"><th /><th className="py-2 pr-2">Blancs</th><th className="py-2">Noirs</th></tr></thead>
        <tbody className="divide-y divide-line">
          {rows.map(([k, f]) => <tr key={k}><th scope="row" className="py-2.5 pr-3 text-left font-medium text-muted">{k}</th><td className="py-2.5 pr-2 font-bold">{f('white')}</td><td className="py-2.5 font-bold">{f('black')}</td></tr>)}
        </tbody>
      </table>

      <h2 className="mb-2 text-xl">Où part le temps</h2>
      <div className="mb-8 grid gap-5 sm:grid-cols-2">
        {(['white', 'black'] as const).map((side) => (
          <div key={side}>
            <h3 className="mb-2 text-lg">{side === 'white' ? g.white : g.black}</h3>
            {a[side].phases.map((p) => {
              const share = a[side].totalMs ? p.ms / a[side].totalMs : 0
              return (
                <div key={p.label} className="nums mb-2">
                  <div className="flex justify-between"><span className="text-muted">{p.label}</span><span><b>{Math.round(share * 100)} %</b>, {formatDuration(p.ms / p.moves)} par coup</span></div>
                  <div className="mt-1 h-2 rounded-r bg-panel2"><div className="h-2 rounded-r" style={{ width: `${share * 100}%`, background: SERIES[side] }} /></div>
                </div>
              )
            })}
          </div>
        ))}
      </div>

      <details className="mb-8">
        <summary className="min-h-11 cursor-pointer py-2 text-lg font-bold">Historique coup par coup</summary>
        <table className="nums w-full text-left">
          <thead><tr className="border-b border-line"><th className="py-2">Coup</th><th>Joueur</th><th>Utilisé</th><th>Restant</th></tr></thead>
          <tbody className="divide-y divide-line">
            {g.log.map((m, i) => <tr key={i}><td className="py-1.5">{m.n}</td><td>{m.side === 'white' ? 'Blancs' : 'Noirs'}</td><td>{formatDuration(m.spentMs)}</td><td>{formatClock(m.remainingMs, 20_000)}</td></tr>)}
          </tbody>
        </table>
      </details>
      <div className="flex flex-wrap gap-2">
        <Btn icon="download" disabled={PREVIEW} onClick={() => void saveFile(`partie-${g.date.slice(0, 10)}.csv`, movesCsv([g]), 'text/csv')}>CSV</Btn>
        <Btn icon="download" disabled={PREVIEW} onClick={() => void saveFile(`partie-${g.date.slice(0, 10)}.json`, gamesJson([g]), 'application/json')}>JSON</Btn>
        <Btn kind="ghost" icon="trash" onClick={() => setConfirm({ title: 'Supprimer cette partie ?', body: 'Cette action est définitive.', yes: 'Supprimer', onYes: () => { void games.remove(g.id); go('statistiques') } })}>Supprimer</Btn>
      </div>
      {confirm && <Confirm request={confirm} onClose={() => setConfirm(null)} />}
    </Page>
  )
}
