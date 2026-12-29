import { NATIVE } from '../../app/native-bridge'
import { useEffect } from 'react'
import { game, useGame } from '../../app/game'
import { go } from '../../app/router'
import { allControls, useSettings } from '../../app/settings'
import { applyUpdate, useUpdate } from '../../app/pwa'
import { describe, formatClock, remaining } from '../../engine'
import { Logo } from '../Brand'
import { Icon, type IconName } from '../Icon'
import { Btn } from '../kit'

const LINKS: [string, string, IconName][] = [
  ['cadences', 'Cadences', 'clock'],
  ['entrainement', 'Entraînement', 'target'],
  ['statistiques', 'Statistiques', 'chart'],
  ['themes', 'Thèmes', 'palette'],
  ['reglages', 'Réglages', 'gear'],
  ['regles', 'Règles des modes', 'book'],
  ['installer', NATIVE ? 'État de l’application' : 'Installer et partager', 'phone'],
]

export function Home() {
  const s = useSettings()
  const { clock } = useGame()
  const update = useUpdate()
  const pending = clock.status === 'paused' || clock.status === 'running'
  const favorites = allControls(s).filter((c) => s.favorites.includes(c.id))
  useEffect(() => {
    document.title = 'Matteo Chess Clock Pro'
  }, [])

  return (
    <main className="page mx-auto flex min-h-dvh max-w-5xl flex-col">
      <div className="grid flex-1 items-center gap-8 landscape:lg:grid-cols-2 landscape:lg:gap-14">
        <div className="pt-4">
          <Logo />
          <button type="button" data-testid="play"
            onClick={() => go('pendule')}
            className="mt-8 flex w-full items-center gap-4 rounded-xl bg-accent px-5 py-4 text-left text-onaccent active:brightness-90">
            <Icon name="play" size={40} />
            <span className="min-w-0">
              <span className="block font-display text-3xl leading-none font-bold">{pending ? 'Reprendre' : 'Jouer'}</span>
              <span className="nums mt-1 block truncate font-bold">
                {pending
                  ? `Blancs ${formatClock(remaining(clock, 'white', 0), 0)}, Noirs ${formatClock(remaining(clock, 'black', 0), 0)}`
                  : /^\d+\+\d+$/.test(clock.control.name) ? clock.control.name : `${clock.control.name}, ${describe(clock.control)}`}
              </span>
            </span>
          </button>
          {!pending && favorites.length > 0 && (
            <div className="mt-3 flex flex-wrap gap-2" aria-label="Cadences favorites">
              {favorites.slice(0, 8).map((c) => (
                <button key={c.id} type="button" onClick={() => { game.load(c); go('pendule') }}
                  className="min-h-11 flex-auto rounded-md bg-panel2 px-4 font-display text-xl font-bold active:brightness-125">
                  {c.name}
                </button>
              ))}
            </div>
          )}
          {update && !pending && (
            <div className="mt-4 flex flex-wrap items-center justify-between gap-2 rounded-lg border border-accent p-3">
              <span>Une nouvelle version est prête.</span>
              <Btn kind="primary" onClick={applyUpdate}>Mettre à jour</Btn>
            </div>
          )}
        </div>
        <nav className="divide-y divide-line border-y border-line" aria-label="Menu principal">
          {LINKS.map(([to, label, icon]) => (
            <a key={to} href={`#/${to}`} className="flex min-h-14 items-center gap-4 px-1 active:bg-panel">
              <span className="text-accent"><Icon name={icon} size={24} /></span>
              <span className="flex-1 text-lg font-bold">{label}</span>
              <span className="text-muted"><Icon name="next" size={20} /></span>
            </a>
          ))}
        </nav>
      </div>
      <p className="mt-8 text-center text-muted">Designed for Matteo</p>
    </main>
  )
}
