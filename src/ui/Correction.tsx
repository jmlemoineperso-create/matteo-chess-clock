import { useState } from 'react'
import { game, useGame } from '../app/game'
import { useSettings } from '../app/settings'
import { formatClock, remaining, type Side } from '../engine'
import { King } from './Icon'
import { Btn, Dialog, Duration, Num } from './kit'

const STEPS: [number, string][] = [[-60, '-1 min'], [-10, '-10 s'], [10, '+10 s'], [60, '+1 min']]

/**
 * Corrections de l'arbitre ou des joueurs. Rien n'est appliqué avant « Appliquer » :
 * un appui malheureux ne change donc pas la pendule.
 */
export function CorrectionDialog({ onClose }: { onClose: () => void }) {
  const { clock } = useGame()
  const s = useSettings()
  const read = (side: Side) => ({ ms: remaining(clock, side, 0), moves: clock[side].moves })
  const [initial] = useState(() => ({ white: read('white'), black: read('black'), active: clock.active }))
  const [draft, setDraft] = useState(initial)
  const set = (side: Side, patch: Partial<{ ms: number; moves: number }>) =>
    setDraft((d) => ({ ...d, [side]: { ...d[side], ...patch } }))
  const canSwitch = clock.status !== 'finished'

  const apply = () => {
    if (canSwitch && draft.active !== initial.active) game.switchActive()
    for (const side of ['white', 'black'] as const) {
      // On ne touche qu'à ce qui a changé, pour garder les millisecondes du reste.
      if (draft[side].moves !== initial[side].moves) game.setMoves(side, draft[side].moves)
      if (draft[side].ms !== initial[side].ms) game.setTime(side, draft[side].ms)
    }
    onClose()
  }

  return (
    <Dialog title="Corriger la pendule" onClose={onClose}>
      {(['white', 'black'] as const).map((side) => (
        <section key={side} className="mb-5">
          <div className="mb-2 flex items-center gap-2">
            <King side={side} />
            <h3 className="flex-1 truncate text-xl">{s.names[side] || (side === 'white' ? 'Blancs' : 'Noirs')}</h3>
            <span className="nums font-display text-2xl font-bold" data-testid={`draft-${side}`}>{formatClock(draft[side].ms, 0)}</span>
          </div>
          <div className="mb-2 grid grid-cols-4 gap-1.5">
            {STEPS.map(([sec, label]) => (
              <Btn key={sec} className="px-1!" onClick={() => set(side, { ms: Math.max(0, draft[side].ms + sec * 1000) })}>{label}</Btn>
            ))}
          </div>
          <div className="flex flex-wrap items-center gap-x-5 gap-y-2">
            <Duration label={side === 'white' ? 'Temps des Blancs' : 'Temps des Noirs'} ms={draft[side].ms} onChange={(ms) => set(side, { ms })} />
            <label className="flex items-center gap-2">
              <span className="text-muted">Coups</span>
              <Num className="w-16" label={side === 'white' ? 'Coups des Blancs' : 'Coups des Noirs'} value={draft[side].moves} max={999} onChange={(moves) => set(side, { moves })} />
            </label>
          </div>
        </section>
      ))}
      {canSwitch && (
        <div className="mb-5 flex flex-wrap items-center justify-between gap-2">
          <span>Trait aux <b>{draft.active === 'white' ? 'Blancs' : 'Noirs'}</b></span>
          <Btn icon="swap" onClick={() => setDraft((d) => ({ ...d, active: d.active === 'white' ? 'black' : 'white' }))}>Changer le joueur actif</Btn>
        </div>
      )}
      {clock.control.white.periods.length > 1 && (
        <p className="mb-4 text-muted">Corriger le nombre de coups change la période en cours, sans ajouter le temps du contrôle : ajoutez-le vous-même si besoin.</p>
      )}
      <div className="flex justify-end gap-2">
        <Btn kind="ghost" onClick={onClose}>Annuler</Btn>
        <Btn kind="primary" icon="check" onClick={apply}>Appliquer</Btn>
      </div>
    </Dialog>
  )
}
