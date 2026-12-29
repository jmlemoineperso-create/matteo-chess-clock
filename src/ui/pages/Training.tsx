import { useState } from 'react'
import { CHALLENGES, HANDICAPS } from '../../app/challenges'
import { feedback, unlockAudio } from '../../app/feedback'
import { go } from '../../app/router'
import { storage } from '../../data/storage'
import { analyse } from '../../data/analysis'
import { describe, formatDuration } from '../../engine'
import { ScoreLine } from '../charts'
import { Btn, Page } from '../kit'
import { useLoad } from './Controls'
import { useGames } from './Stats'

export function Training() {
  const list = useGames() ?? []
  const { load, dialog } = useLoad()
  const mine = list.filter((g) => !g.challenge).slice(0, 10)
  const previous = list.filter((g) => !g.challenge).slice(10, 20)
  // Le propriétaire de l'appareil est celui dont le nom revient le plus souvent.
  const count = new Map<string, number>()
  for (const g of [...mine, ...previous]) for (const n of [g.white, g.black]) count.set(n, (count.get(n) ?? 0) + 1)
  const player = [...count].sort((a, b) => b[1] - a[1])[0]?.[0]
  const average = (set: typeof list) => {
    const own = set.filter((g) => g.white === player || g.black === player).map((g) => analyse(g, g.white === player ? 'white' : 'black'))
    const n = own.reduce((t, a) => t + a.moves, 0)
    return n ? own.reduce((t, a) => t + a.totalMs, 0) / n : null
  }
  const [now, before] = [average(mine), average(previous)]

  return (
    <Page title="Entraînement">
      <p className="mb-6 max-w-prose text-muted">Seul devant un échiquier ou des exercices : jouez les Blancs, appuyez après chaque décision. L'adversaire simulé répond de lui-même.</p>
      <h2 className="mb-1 text-2xl">Défis chronométrés</h2>
      <ul className="mb-9 divide-y divide-line">
        {CHALLENGES.map((c) => {
          const tries = list.filter((g) => g.challenge?.id === c.id).reverse()
          const scores = tries.map((g) => g.challenge!.score).slice(-20)
          return (
            <li key={c.id} className="flex flex-wrap items-center gap-x-6 gap-y-3 py-4">
              <div className="min-w-0 flex-1 basis-64">
                <h3 className="text-xl">{c.title}</h3>
                <p className="font-bold text-accent">{c.goal}</p>
                <p className="text-muted">{c.why}</p>
                {scores.length > 0 && (
                  <div className="mt-2">
                    <p className="nums">{tries.length} essai{tries.length > 1 ? 's' : ''}, {tries.filter((g) => g.challenge!.success).length} réussi{tries.filter((g) => g.challenge!.success).length > 1 ? 's' : ''}, record {Math.max(...tries.map((g) => g.challenge!.score))}/100</p>
                    {scores.length > 1 && <ScoreLine scores={scores} label={`Scores de ${c.title}`} />}
                  </div>
                )}
              </div>
              <Btn kind="primary" icon="play" onClick={() => load(c.control, c.id)} aria-label={`Lancer ${c.title}`}>Lancer</Btn>
            </li>
          )
        })}
      </ul>

      <InnerClock />

      <h2 className="mb-1 text-2xl">Parties à handicap</h2>
      <p className="mb-3 text-muted">À deux, avec moins de temps pour le plus fort.</p>
      <div className="mb-9 grid gap-2 sm:grid-cols-2">
        {HANDICAPS.map((c) => (
          <button key={c.id} type="button" onClick={() => load(c)} className="min-h-14 rounded-lg bg-panel2 px-4 py-2 text-left active:brightness-125">
            <span className="block font-display text-xl font-bold">{c.name}</span>
            <span className="text-muted">{describe(c)}</span>
          </button>
        ))}
      </div>

      <h2 className="mb-1 text-2xl">Vos parties</h2>
      {now === null ? (
        <p className="text-muted">Après quelques parties enregistrées, votre temps moyen par coup sera comparé ici d'une série à l'autre.</p>
      ) : (
        <p className="nums max-w-prose">
          {player} réfléchit en moyenne <b>{formatDuration(now)}</b> par coup sur {mine.length > 1 ? `les ${mine.length} dernières parties` : 'la dernière partie'}
          {before !== null ? <>, contre <b>{formatDuration(before)}</b> sur les {previous.length > 1 ? `${previous.length} précédentes` : 'précédentes'}.</> : '.'}
        </p>
      )}
      <Btn icon="chart" className="mt-3" onClick={() => go('statistiques')}>Analyser une partie</Btn>
      {dialog}
    </Page>
  )
}

interface Guess {
  target: number
  error: number
}
const KEY = 'matteo.inner-clock.v1'

/** Estimer une durée sans la voir : la base de la gestion du temps. */
function InnerClock() {
  const [target, setTarget] = useState(30)
  const [startedAt, setStartedAt] = useState<number | null>(null)
  const [tries, setTries] = useState<Guess[]>(() => storage.get<Guess[]>(KEY) ?? [])
  const last = tries.at(-1)
  const same = tries.filter((t) => t.target === target)
  const best = same.length ? Math.min(...same.map((t) => Math.abs(t.error))) : null

  const toggle = (at: number) => {
    unlockAudio()
    feedback.press('white')
    if (startedAt === null) return setStartedAt(at)
    const next = [...tries, { target, error: at - startedAt - target * 1000 }].slice(-100)
    storage.set(KEY, next)
    setTries(next)
    setStartedAt(null)
  }

  return (
    <section className="mb-9">
      <h2 className="mb-1 text-2xl">Horloge intérieure</h2>
      <p className="mb-3 max-w-prose text-muted">Appuyez, comptez de tête, puis appuyez de nouveau quand vous pensez que le temps est écoulé.</p>
      <div className="mb-3 flex gap-2">
        {[10, 30, 60, 120].map((t) => (
          <Btn key={t} kind={t === target ? 'primary' : 'plain'} disabled={startedAt !== null} aria-pressed={t === target} className="flex-1" onClick={() => setTarget(t)}>{t < 60 ? `${t} s` : `${t / 60} min`}</Btn>
        ))}
      </div>
      <button type="button" data-testid="inner-clock" onClick={(e) => toggle(e.timeStamp || performance.now())}
        className={`min-h-28 w-full rounded-xl px-4 font-display text-3xl font-bold active:brightness-90 ${startedAt === null ? 'bg-panel2' : 'bg-accent text-onaccent'}`}>
        {startedAt === null ? 'Commencer' : 'Le temps est écoulé'}
      </button>
      <p className="nums mt-2 min-h-7" aria-live="polite">
        {startedAt === null && last && (
          <>Dernier essai : <b>{formatDuration(Math.abs(last.error))}</b> {last.error > 0 ? 'de trop' : 'trop tôt'} sur {last.target} s.{best !== null && ` Meilleur écart sur ${target} s : ${formatDuration(best)}.`}</>
        )}
      </p>
    </section>
  )
}
