import { useState } from 'react'
import { game } from '../../app/game'
import { go } from '../../app/router'
import { settings, toggleFavorite, useSettings } from '../../app/settings'
import {
  MODE_LABEL, PRESETS, describe, fideCategory, hasBonus, isAsymmetric, shortTime, validateControl,
  type Category, type Period, type Side, type TimeControl, type TimingMode,
} from '../../engine'
import { Icon, King } from '../Icon'
import { Btn, Choice, Confirm, Duration, Num, Page, Row, Section, Toggle, type ConfirmRequest } from '../kit'

const GROUPS: [Category, string][] = [
  ['perso', 'Mes cadences'], ['bullet', 'Bullet'], ['blitz', 'Blitz'], ['rapide', 'Rapide'], ['classique', 'Classique'],
  ['multi', 'Compétition, plusieurs périodes'], ['special', 'Modes spéciaux'],
]

/** Charger une cadence efface la partie en cours : on demande d'abord. */
export function useLoad() {
  const [confirm, setConfirm] = useState<ConfirmRequest | null>(null)
  const load = (c: TimeControl, challengeId: string | null = null) => {
    const run = () => {
      if (!challengeId) settings.set({ control: c })
      game.load(c, challengeId)
      go('pendule')
    }
    const { status, log } = game.getView().clock
    if ((status === 'paused' || status === 'running') && log.length > 0)
      setConfirm({ title: 'Abandonner la partie en cours ?', body: 'Une partie est en pause. En lancer une autre l’efface.', yes: 'Abandonner et continuer', onYes: run })
    else run()
  }
  return { load, dialog: confirm && <Confirm request={confirm} onClose={() => setConfirm(null)} /> }
}

export function Controls() {
  const s = useSettings()
  const { load, dialog } = useLoad()
  const all = [...s.custom, ...PRESETS]
  const favorites = all.filter((c) => s.favorites.includes(c.id))

  const line = (c: TimeControl) => {
    const fav = s.favorites.includes(c.id)
    return (
      <li key={c.id} className="flex items-center gap-1">
        <button type="button" onClick={() => load(c)} className="min-h-14 min-w-0 flex-1 py-2 text-left active:opacity-70">
          <span className="font-display text-xl leading-tight font-bold">{c.name}</span>
          {!/^\d+\+\d+$/.test(c.name) && <span className="block text-[0.95rem] text-muted">{describe(c)}</span>}
        </button>
        {c.category === 'perso' && (
          <button type="button" onClick={() => go(`editeur/${encodeURIComponent(c.id)}`)} aria-label={`Modifier ${c.name}`} className="grid size-11 place-items-center rounded-md active:bg-panel2">
            <Icon name="edit" />
          </button>
        )}
        <button type="button" aria-pressed={fav} aria-label={`${c.name} en favori`} onClick={() => toggleFavorite(c.id)}
          className={`grid size-11 place-items-center rounded-md active:bg-panel2 ${fav ? 'text-accent' : 'text-muted'}`}>
          <Icon name="star" fill={fav} />
        </button>
      </li>
    )
  }

  return (
    <Page title="Cadences" action={<Btn kind="primary" icon="plus" onClick={() => go('editeur')}>Créer</Btn>}>
      {favorites.length > 0 && (
        <div className="mb-8 grid grid-cols-[repeat(auto-fill,minmax(7.5rem,1fr))] gap-2" aria-label="Favoris">
          {favorites.map((c) => (
            <button key={c.id} type="button" onClick={() => load(c)}
              className="min-h-20 rounded-lg bg-panel2 px-3 py-2 font-display text-2xl leading-tight font-bold active:brightness-125">
              {c.name}
            </button>
          ))}
        </div>
      )}
      <div className="gap-8 md:columns-2">
        {GROUPS.map(([cat, title]) => {
          const list = all.filter((c) => c.category === cat)
          if (!list.length) return null
          return (
            <section key={cat} className="mb-7 break-inside-avoid">
              <h2 className="mb-1 text-xl text-accent">{title}</h2>
              <ul className="divide-y divide-line">{list.map(line)}</ul>
            </section>
          )
        })}
      </div>
      {dialog}
    </Page>
  )
}

// ---------------------------------------------------------------------------

const blank = (): TimeControl => ({
  id: `perso-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 6)}`,
  name: '', category: 'perso', mode: 'fischer',
  white: { periods: [{ moves: null, timeMs: 600_000, bonusMs: 5_000 }] },
  black: { periods: [{ moves: null, timeMs: 600_000, bonusMs: 5_000 }] },
  starts: 'white', bonusFromFirstMove: true,
})

const autoName = (c: TimeControl) => {
  const one = (side: Side) => {
    const [p] = c[side].periods
    return `${shortTime(p.timeMs)}${hasBonus(c.mode) && p.bonusMs ? ` + ${shortTime(p.bonusMs)}` : ''}`
  }
  const base = isAsymmetric(c) ? `${one('white')} / ${one('black')}` : one('white')
  return c.mode === 'fischer' || c.mode === 'none' ? base : `${MODE_LABEL[c.mode]} ${base}`
}

export function Editor({ id }: { id: string | null }) {
  const s = useSettings()
  const existing = s.custom.find((c) => c.id === id)
  const [c, setC] = useState<TimeControl>(() => (existing ? structuredClone(existing) : blank()))
  const [same, setSame] = useState(() => !isAsymmetric(c))
  const [confirm, setConfirm] = useState<ConfirmRequest | null>(null)
  const { load, dialog } = useLoad()

  const single = c.mode === 'hourglass' || c.mode === 'perMove'
  const setPeriods = (side: Side, periods: Period[]) =>
    setC((x) => ({ ...x, [side]: { periods }, ...(same ? { [side === 'white' ? 'black' : 'white']: { periods: structuredClone(periods) } } : {}) }))
  const setMode = (mode: TimingMode) =>
    setC((x) => {
      const one = mode === 'hourglass' || mode === 'perMove'
      const fix = (ps: Period[]) => {
        const kept = one ? [{ ...ps[0], moves: null }] : ps
        return kept.map((p) => ({ ...p, bonusMs: hasBonus(mode) ? p.bonusMs || 5_000 : 0 }))
      }
      return { ...x, mode, white: { periods: fix(x.white.periods) }, black: { periods: fix(x.black.periods) } }
    })

  const final: TimeControl = { ...c, name: c.name.trim() || autoName(c) }
  const errors = validateControl(final)
  const save = () => {
    const custom = existing ? s.custom.map((x) => (x.id === final.id ? final : x)) : [...s.custom, final]
    settings.set({ custom })
  }
  const category = errors.length ? null : fideCategory(final)

  return (
    <Page title={existing ? 'Modifier la cadence' : 'Nouvelle cadence'} to="cadences">
      <Section title="Mode">
        <Row label="Type de décompte" hint={MODE_HINT[c.mode]} stack>
          <select className="field" value={c.mode} aria-label="Type de décompte" onChange={(e) => setMode(e.target.value as TimingMode)}>
            {Object.entries(MODE_LABEL).map(([k, v]) => <option key={k} value={k}>{v}</option>)}
          </select>
        </Row>
        <Row label="Nom" hint="Facultatif" stack>
          <input className="field" value={c.name} maxLength={40} placeholder={autoName(c)} aria-label="Nom de la cadence" onChange={(e) => setC({ ...c, name: e.target.value })} />
        </Row>
      </Section>

      <Section title="Temps">
        <Toggle label="Même temps pour les deux joueurs" on={same}
          onChange={(v) => {
            setSame(v)
            if (v) setC((x) => ({ ...x, black: structuredClone(x.white) }))
          }} />
        {(same ? (['white'] as const) : (['white', 'black'] as const)).map((side) => (
          <div key={side} className="py-4">
            {!same && <h3 className="mb-3 flex items-center gap-2 text-xl"><King side={side} />{side === 'white' ? 'Blancs' : 'Noirs'}</h3>}
            <Periods mode={c.mode} single={single} who={same ? '' : side === 'white' ? ' des Blancs' : ' des Noirs'} periods={c[side].periods} onChange={(p) => setPeriods(side, p)} />
          </div>
        ))}
      </Section>

      <Section title="Départ">
        <Row label="Joueur qui commence">
          <Choice label="Joueur qui commence" value={c.starts} options={[['white', 'Blancs'], ['black', 'Noirs']]} onChange={(starts) => setC({ ...c, starts })} />
        </Row>
        {(c.mode === 'fischer' || c.mode === 'bronstein') && (
          <Toggle label={c.mode === 'fischer' ? 'Incrément dès le premier coup' : 'Délai crédité dès le premier coup'}
            hint="Usage des compétitions FIDE : une cadence 3+2 s'ouvre à 3:02." on={c.bonusFromFirstMove} onChange={(v) => setC({ ...c, bonusFromFirstMove: v })} />
        )}
        <Toggle label="Partie Armageddon" hint="Rappelle à l'écran qu'une nulle vaut victoire pour les Noirs." on={!!c.armageddon} onChange={(v) => setC({ ...c, armageddon: v })} />
      </Section>

      {errors.length > 0 ? (
        <ul role="alert" className="mb-4 list-inside list-disc text-warn">{errors.map((e) => <li key={e}>{e}</li>)}</ul>
      ) : (
        <p className="mb-4 text-muted">{describe(final)}{category && `. Catégorie FIDE : ${category.toLowerCase()}.`}</p>
      )}
      <div className="flex flex-wrap gap-2">
        <Btn kind="primary" icon="play" disabled={errors.length > 0} onClick={() => { save(); load(final) }}>Enregistrer et jouer</Btn>
        <Btn icon="check" disabled={errors.length > 0} onClick={() => { save(); go('cadences') }}>Enregistrer</Btn>
        {existing && (
          <Btn kind="ghost" icon="trash" onClick={() =>
            setConfirm({
              title: `Supprimer « ${existing.name} » ?`, body: 'Les parties déjà jouées restent dans les statistiques.', yes: 'Supprimer',
              onYes: () => {
                settings.set({ custom: s.custom.filter((x) => x.id !== existing.id), favorites: s.favorites.filter((f) => f !== existing.id) })
                go('cadences')
              },
            })}>Supprimer</Btn>
        )}
      </div>
      {confirm && <Confirm request={confirm} onClose={() => setConfirm(null)} />}
      {dialog}
    </Page>
  )
}

const MODE_HINT: Record<TimingMode, string> = {
  none: 'Le temps descend, rien ne le remonte.',
  fischer: 'Le bonus est toujours crédité, et se cumule.',
  bronstein: 'Le temps utilisé est remboursé, au plus le délai.',
  delay: 'Le temps ne descend qu’une fois le délai écoulé.',
  hourglass: 'Le temps que vous perdez, l’adversaire le gagne.',
  perMove: 'Un temps fixe à chaque coup, sans report.',
}

function Periods({ mode, single, who, periods, onChange }: {
  mode: TimingMode
  single: boolean
  who: string
  periods: Period[]
  onChange: (p: Period[]) => void
}) {
  const edit = (i: number, patch: Partial<Period>) => onChange(periods.map((p, k) => (k === i ? { ...p, ...patch } : p)))
  const add = () => {
    const last = periods.length - 1
    onChange([...periods.slice(0, last), { ...periods[last], moves: 40 }, { moves: null, timeMs: 1_800_000, bonusMs: periods[last].bonusMs }])
  }
  const remove = (i: number) => {
    const next = periods.filter((_, k) => k !== i)
    next[next.length - 1] = { ...next[next.length - 1], moves: null }
    onChange(next)
  }
  return (
    <div className="grid gap-5">
      {periods.map((p, i) => {
        const last = i === periods.length - 1
        const label = periods.length > 1 ? ` de la période ${i + 1}` : ''
        return (
          <div key={i} className="grid gap-3">
            {periods.length > 1 && (
              <div className="flex items-center justify-between">
                <h4 className="font-bold">Période {i + 1}{last ? ', reste de la partie' : ''}</h4>
                <button type="button" aria-label={`Retirer la période ${i + 1}`} onClick={() => remove(i)} className="-my-2 grid size-11 place-items-center rounded-md active:bg-panel2"><Icon name="trash" size={20} /></button>
              </div>
            )}
            {!last && (
              <label className="flex items-center justify-between gap-3">
                Nombre de coups
                <Num className="w-20" label={`Nombre de coups${label}${who}`} value={p.moves ?? 40} min={1} max={200} onChange={(moves) => edit(i, { moves })} />
              </label>
            )}
            <div className="flex flex-wrap items-center justify-between gap-2">
              <span>{mode === 'perMove' ? 'Temps par coup' : i === 0 ? 'Temps initial' : 'Temps ajouté'}</span>
              <Duration label={`Temps${label}${who}`} ms={p.timeMs} onChange={(timeMs) => edit(i, { timeMs })} />
            </div>
            {hasBonus(mode) && (
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span>{mode === 'fischer' ? 'Incrément par coup' : 'Délai par coup'}</span>
                <Duration hours={false} label={`${mode === 'fischer' ? 'Incrément' : 'Délai'}${label}${who}`} ms={p.bonusMs} onChange={(bonusMs) => edit(i, { bonusMs })} />
              </div>
            )}
          </div>
        )
      })}
      {!single && <Btn kind="ghost" icon="plus" onClick={add} className="justify-self-start">Ajouter une période</Btn>}
    </div>
  )
}
