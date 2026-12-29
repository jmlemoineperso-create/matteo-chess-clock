import { useEffect, useRef, useState, type CSSProperties } from 'react'
import { findChallenge } from '../app/challenges'
import { game, useFrame, useGame } from '../app/game'
import { go } from '../app/router'
import { settings, useSettings } from '../app/settings'
import { useWakeStatus } from '../app/wakelock'
import { MODE_LABEL, formatClock, formatDuration, movesToControl, otherSide, periodIndexFor, type Side } from '../engine'
import type { Result } from '../data/games'
import { ZoneArt } from '../themes/ZoneArt'
import { CorrectionDialog } from './Correction'
import { toggleFullscreen } from './fullscreen'
import { Icon, King, type IconName } from './Icon'
import { Btn, Confirm, Dialog, type ConfirmRequest } from './kit'

const SIDE_NAME: Record<Side, string> = { white: 'Blancs', black: 'Noirs' }

function useLayout(orientation: 'auto' | 'face' | 'side'): 'face' | 'side' {
  const query = '(orientation: landscape)'
  const [landscape, set] = useState(() => matchMedia(query).matches)
  useEffect(() => {
    const m = matchMedia(query)
    const f = () => set(m.matches)
    m.addEventListener('change', f)
    return () => m.removeEventListener('change', f)
  }, [])
  return orientation === 'auto' ? (landscape ? 'side' : 'face') : orientation
}

export function ClockScreen() {
  const view = useGame()
  const s = useSettings()
  const layout = useLayout(s.orientation)
  const [dialog, setDialog] = useState<'correct' | 'menu' | 'result' | null>(null)
  const [confirm, setConfirm] = useState<ConfirmRequest | null>(null)
  const { clock } = view
  // En portrait, les Noirs sont en haut ; en paysage, les Blancs à gauche.
  const natural: [Side, Side] = layout === 'face' ? ['black', 'white'] : ['white', 'black']
  const [first, second] = s.swapSides ? [natural[1], natural[0]] : natural

  useEffect(() => {
    document.title = 'Pendule · Matteo Chess Clock Pro'
  }, [])

  const modal = dialog !== null || confirm !== null || view.notice?.kind === 'restored'
  useEffect(() => {
    if (modal) return
    const down = (e: KeyboardEvent) => {
      if (e.ctrlKey || e.metaKey || e.altKey) return
      const key = e.key.toLowerCase()
      const { clock: c } = game.getView()
      const actions: Record<string, () => void> = {
        ' ': () => game.press(c.status === 'ready' ? otherSide(c.active) : c.active, e.timeStamp),
        arrowleft: () => game.press(first, e.timeStamp),
        arrowup: () => game.press(first, e.timeStamp),
        q: () => game.press(first, e.timeStamp),
        a: () => game.press(first, e.timeStamp),
        arrowright: () => game.press(second, e.timeStamp),
        arrowdown: () => game.press(second, e.timeStamp),
        m: () => game.press(second, e.timeStamp),
        l: () => game.press(second, e.timeStamp),
        p: () => game.toggle(),
        f: () => void toggleFullscreen(),
        z: () => !settings.get().competition && game.undo(),
        escape: () => (c.status === 'running' ? game.pauseIfRunning() : !game.locked() && setDialog('menu')),
      }
      const action = actions[key]
      if (!action) return
      e.preventDefault()
      if (!e.repeat) action()
    }
    // Sans ceci, Espace relâché déclencherait aussi le bouton qui a le focus.
    const up = (e: KeyboardEvent) => e.key === ' ' && e.preventDefault()
    addEventListener('keydown', down)
    addEventListener('keyup', up)
    return () => {
      removeEventListener('keydown', down)
      removeEventListener('keyup', up)
    }
  }, [modal, first, second])

  const started = clock.status !== 'ready'
  const askReset = () => {
    if (clock.status === 'ready' || clock.status === 'finished') return game.reset()
    setConfirm({
      title: 'Réinitialiser la pendule ?', yes: 'Réinitialiser', onYes: game.reset,
      body: 'La partie en cours sera abandonnée et ne figurera pas dans les statistiques.',
    })
  }
  const leave = (to: string) => {
    setDialog(null)
    game.pauseIfRunning()
    go(to)
  }

  return (
    <div className="clock" data-layout={layout} data-status={clock.status} data-testid="clock">
      <Zone side={first} />
      <div className="bar">
        <Bar onCorrect={() => setDialog('correct')} onMenu={() => setDialog('menu')} onResult={() => setDialog('result')}
          onEnd={() =>
            setConfirm({
              title: 'Terminer la partie ?', yes: 'Terminer', onYes: () => { game.end(); setDialog('result') },
              body: "La pendule s'arrête et vous pourrez indiquer le résultat.",
            })
          } />
      </div>
      <Zone side={second} />

      <NoticeBanner />
      {view.notice?.kind === 'restored' && <RestoreDialog />}
      {dialog === 'correct' && <CorrectionDialog onClose={() => setDialog(null)} />}
      {dialog === 'result' && <ResultDialog onClose={() => setDialog(null)} />}
      {view.challengeResult && clock.status === 'finished' && dialog === null && <ChallengeDialog />}
      {dialog === 'menu' && (
        <Dialog title="Partie" onClose={() => setDialog(null)}>
          <div className="grid gap-2 sm:grid-cols-2">
            <Btn icon="reset" onClick={() => { setDialog(null); askReset() }}>Réinitialiser</Btn>
            <Btn icon="clock" onClick={() => leave('cadences')}>Changer de cadence</Btn>
            <Btn icon="swap" onClick={() => settings.set({ swapSides: !s.swapSides })}>Inverser les côtés</Btn>
            <Btn icon="full" onClick={() => void toggleFullscreen()}>Plein écran</Btn>
            <Btn icon="palette" onClick={() => leave('themes')}>Thèmes</Btn>
            <Btn icon="gear" onClick={() => leave('reglages')}>Réglages</Btn>
            <Btn icon="book" onClick={() => leave('regles')}>Règles des modes</Btn>
            <Btn icon="home" onClick={() => leave('accueil')}>Accueil</Btn>
          </div>
          <WakeLine />
          {started && clock.status !== 'finished' && (
            <p className="mt-3 text-muted">La partie reste en pause et vous attend, même si vous fermez l'application.</p>
          )}
        </Dialog>
      )}
      {confirm && <Confirm request={confirm} onClose={() => setConfirm(null)} />}
    </div>
  )
}

function WakeLine() {
  const wake = useWakeStatus()
  if (wake !== 'unsupported' && wake !== 'refused') return null
  return (
    <p className="mt-4 flex gap-2 text-warn">
      <Icon name="warn" />
      {wake === 'unsupported'
        ? "Ce navigateur ne sait pas garder l'écran allumé. Désactivez la mise en veille automatique de l'appareil pendant la partie."
        : "L'appareil a refusé de garder l'écran allumé, souvent à cause de l'économie d'énergie."}
    </p>
  )
}

// ---------------------------------------------------------------------------

function Zone({ side }: { side: Side }) {
  const { clock, hint, challengeId } = useGame()
  const s = useSettings()
  const level = useFrame(() => game.level(side))
  const active = clock.active === side && (clock.status === 'running' || clock.status === 'paused')
  const challenge = findChallenge(challengeId)
  const flag = clock[side].flag
  const name = challenge && side === 'black' && challenge.opponentMs ? 'Adversaire simulé' : s.names[side].trim() || SIDE_NAME[side]
  const starter = clock.active === side

  let status = ''
  if (flag) status = flag.order === 1 ? 'Temps écoulé' : 'Temps écoulé (second drapeau)'
  else if (clock.status === 'ready') status = starter ? 'Joue en premier' : 'Appuyez ici pour démarrer'
  else if (clock.status === 'paused') status = active ? 'En pause, au trait' : 'En pause'
  else if (clock.status === 'running' && active) status = 'À vous de jouer'
  if (hint?.side === side && clock.status === 'ready') status = "C'est à l'adversaire de lancer la pendule"

  return (
    <button type="button" className="zone" data-side={side} data-active={active} data-flag={!!flag}
      data-level={s.alertColors && (clock.status !== 'ready') ? level : 0} data-blink={s.blink && active && clock.status === 'running'}
      data-testid={`zone-${side}`}
      aria-label={`${name}, ${SIDE_NAME[side]}. ${status}`}
      style={{ '--digit-custom': s.digitColors[side] ?? undefined } as CSSProperties}
      onPointerDown={(e) => {
        if (e.button !== 0) return
        e.preventDefault()
        game.press(side, e.timeStamp)
      }}
      onContextMenu={(e) => e.preventDefault()}
      // Lecteurs d'écran et Entrée : clic sans pointeur (detail = 0).
      onClick={(e) => e.detail === 0 && game.press(side, e.timeStamp)}>
      <ZoneArt theme={s.theme} side={side} />
      <span className="zone-scrim" />
      <span className="zone-rim" />
      <span className="zone-head">
        <span className="zone-label flex items-center justify-center gap-2">
          <King side={side} size={26} />
          <span className="truncate">{name}</span>
        </span>
        {s.theme === 'nitro' && <Leds side={side} />}
        <span className="zone-sub mt-1 flex min-h-[1.4em] items-center justify-center gap-1.5 font-bold" data-testid={`status-${side}`}>
          {flag && <Icon name="flag" size={20} />}
          {!flag && level > 0 && active && s.alertColors && <Icon name="warn" size={18} />}
          {status}
        </span>
      </span>
      <Digits side={side} scale={s.digitScale} />
      <Foot side={side} />
    </button>
  )
}

function Digits({ side, scale }: { side: Side; scale: number }) {
  const text = useFrame(() => game.timeText(side))
  const seps = text.replace(/\d/g, '').length
  const digits = text.length - seps
  // Au moins la largeur du temps de départ : la taille ne saute pas en cours de partie.
  const start = game.getView().clock.control[side].periods[0]
  const n = Math.max(3, digits, formatClock(start.timeMs + start.bonusMs, 0).replace(/\D/g, '').length)
  return (
    <span className="digits" data-testid={`time-${side}`} aria-hidden="true"
      style={{ '--ems': `calc(${n} * var(--dw) + ${Math.max(1, seps)} * var(--pw))`, '--scale': scale / 100 } as CSSProperties}>
      {[...text].map((ch, i) => <span key={text.length - i} className={/\d/.test(ch) ? undefined : 'sep'}>{ch}</span>)}
    </span>
  )
}

function Leds({ side }: { side: Side }) {
  const on = useFrame(() => game.gauge(side))
  return (
    <span className="leds" aria-hidden="true">
      {Array.from({ length: 20 }, (_, i) => <i key={i} data-on={i < on} />)}
    </span>
  )
}

function Foot({ side }: { side: Side }) {
  const { clock, challengeId } = useGame()
  const s = useSettings()
  const delay = useFrame(() => (game.getView().clock.active === side ? game.delayText() : ''))
  const c = clock.control
  const toControl = movesToControl(clock, side)
  const period = periodIndexFor(c[side], clock[side].moves)
  const goal = side === 'white' ? findChallenge(challengeId)?.moves : undefined
  const parts: string[] = []
  if (goal) parts.push(`Coup ${clock[side].moves} sur ${goal}`)
  else if (s.showMoves) parts.push(`${clock[side].moves} ${clock[side].moves > 1 ? 'coups' : 'coup'}`)
  if (toControl !== null) parts.push(`contrôle dans ${toControl}`)
  if (c[side].periods.length > 1) parts.push(`période ${period + 1}/${c[side].periods.length}`)
  return (
    <span className="zone-foot">
      <span className="zone-sub nums block min-h-[1.3em]" data-testid={`foot-${side}`}>
        {delay && <b className="mr-2 text-(--zone-accent,var(--accent))">Délai {delay}</b>}
        {parts.join(' · ')}
      </span>
      {clock.status === 'ready' && (
        <span className="zone-sub block opacity-80">
          {c.name}{c.armageddon && side === 'black' ? ' · nulle = victoire' : c.mode !== 'none' && c.mode !== 'fischer' ? ` · ${MODE_LABEL[c.mode]}` : ''}
        </span>
      )}
    </span>
  )
}

// ---------------------------------------------------------------------------

function BarBtn({ icon, children, ...rest }: { icon: IconName } & React.ButtonHTMLAttributes<HTMLButtonElement>) {
  return (
    <button type="button" className="bar-btn" {...rest}>
      <Icon name={icon} />
      <span className="max-w-full truncate">{children}</span>
    </button>
  )
}

function Bar({ onCorrect, onMenu, onResult, onEnd }: Record<'onCorrect' | 'onMenu' | 'onResult' | 'onEnd', () => void>) {
  const { clock, canUndo, unlocked, challengeId } = useGame()
  const s = useSettings()
  const { status } = clock
  const locked = s.competition && !challengeId && !unlocked && status !== 'ready'

  if (status === 'running')
    return (
      <button type="button" className="bar-main" onClick={game.toggle} aria-label="Mettre en pause" data-testid="pause">
        <Icon name="pause" size={30} />
      </button>
    )

  if (status === 'ready')
    return (
      <>
        <BarBtn icon="home" onClick={() => go('accueil')}>Accueil</BarBtn>
        <BarBtn icon="clock" onClick={() => go('cadences')}>Cadence</BarBtn>
        <button type="button" className="bar-main" onClick={game.toggle} aria-label="Démarrer" data-testid="start">
          <Icon name="play" size={32} />
        </button>
        <BarBtn icon="swap" onClick={() => settings.set({ swapSides: !s.swapSides })}>Côtés</BarBtn>
        <BarBtn icon="menu" onClick={onMenu}>Menu</BarBtn>
      </>
    )

  const main =
    status === 'paused' ? (
      <button type="button" className="bar-main" onClick={game.toggle} aria-label="Reprendre" data-testid="resume">
        <Icon name="play" size={32} />
      </button>
    ) : (
      <button type="button" className="bar-main" onClick={game.reset} aria-label="Nouvelle partie" data-testid="new-game">
        <Icon name="reset" size={28} />
      </button>
    )

  if (locked)
    return (
      <>
        <HoldButton onDone={game.unlock} />
        {main}
        {status === 'finished' && <BarBtn icon="flag" onClick={onResult}>Résultat</BarBtn>}
      </>
    )

  return (
    <>
      <BarBtn icon="edit" onClick={onCorrect} disabled={!!challengeId}>Corriger</BarBtn>
      {status === 'paused' && (
        <BarBtn icon="undo" onClick={game.undo} disabled={!canUndo || s.competition} aria-label="Annuler la dernière pression">Annuler</BarBtn>
      )}
      {main}
      {status === 'paused' ? <BarBtn icon="flag" onClick={onEnd}>Terminer</BarBtn> : <BarBtn icon="flag" onClick={onResult}>Résultat</BarBtn>}
      <BarBtn icon="menu" onClick={onMenu}>Menu</BarBtn>
    </>
  )
}

/** Maintien de 1,5 s : impossible à déclencher d'un simple effleurement. */
function HoldButton({ onDone }: { onDone: () => void }) {
  const [holding, setHolding] = useState(false)
  const timer = useRef<ReturnType<typeof setTimeout>>(undefined)
  const begin = () => {
    if (timer.current) return
    setHolding(true)
    timer.current = setTimeout(onDone, 1500)
  }
  const cancel = () => {
    clearTimeout(timer.current)
    timer.current = undefined
    setHolding(false)
  }
  useEffect(() => () => clearTimeout(timer.current), [])
  return (
    <button type="button" className="bar-btn relative overflow-hidden" data-testid="unlock" aria-label="Arbitre : maintenir pour déverrouiller les corrections"
      onPointerDown={begin} onPointerUp={cancel} onPointerLeave={cancel} onPointerCancel={cancel}
      onKeyDown={(e) => e.key === 'Enter' && begin()} onKeyUp={cancel} onBlur={cancel} onContextMenu={(e) => e.preventDefault()}>
      <span className="absolute inset-x-0 bottom-0 h-1 origin-left bg-accent"
        style={{ transform: `scaleX(${holding ? 1 : 0})`, transition: holding ? 'transform 1.5s linear' : 'none' }} />
      <Icon name="lock" />
      <span>{holding ? 'Maintenir' : 'Arbitre'}</span>
    </button>
  )
}

// ---------------------------------------------------------------------------

function NoticeBanner() {
  const { notice, clock } = useGame()
  if (!notice || notice.kind === 'restored') return null
  const refundable = game.canRefund() && notice.kind === 'gap' && notice.debitedMs > 0
  return (
    <div role="alert" data-testid="notice"
      className="fixed inset-x-3 top-[max(0.75rem,env(safe-area-inset-top))] z-20 mx-auto max-w-xl rounded-lg border border-warn bg-panel p-4 text-ink shadow-xl">
      {notice.kind === 'auto-paused' ? (
        <p>La pendule s'est mise en pause parce que l'application a quitté l'écran.</p>
      ) : (
        <p>
          {notice.cause === 'suspended'
            ? `L'appareil s'est mis en veille ou a changé d'heure : ${formatDuration(notice.ms)} non mesurées directement. `
            : `L'application est restée ${formatDuration(notice.ms)} en arrière-plan. `}
          <b>{formatDuration(notice.debitedMs)}</b> ont été décomptées du temps des {SIDE_NAME[clock.active]}
          {notice.cause === 'suspended' ? ", d'après l'horloge de l'appareil. Vérifiez avec votre adversaire." : '.'}
        </p>
      )}
      <div className="mt-3 flex flex-wrap gap-2">
        {refundable && <Btn onClick={game.refundGap}>Rendre ce temps</Btn>}
        <Btn kind="ghost" onClick={game.dismissNotice}>Fermer</Btn>
      </div>
    </div>
  )
}

function RestoreDialog() {
  const { notice, clock } = useGame()
  if (notice?.kind !== 'restored') return null
  return (
    <Dialog title="Partie retrouvée" onClose={() => {}} dismissable={false}>
      <p>
        {notice.wasRunning
          ? `La pendule tournait quand l'application a été fermée ou rechargée. Il s'est écoulé ${formatDuration(notice.awayMs)} depuis, d'après l'horloge de l'appareil.`
          : 'La partie était en pause. Les temps sont ceux du moment où vous avez quitté.'}
      </p>
      {notice.wasRunning && <p className="mt-2 text-muted">Trait aux {SIDE_NAME[clock.active]}. La mesure n'a pas pu être continue : décidez ensemble.</p>}
      <div className="mt-5 grid gap-2">
        {notice.wasRunning && <Btn onClick={() => game.resolveRestore(true)}>Décompter ce temps et continuer</Btn>}
        <Btn kind="primary" onClick={() => game.resolveRestore(false)}>
          {notice.wasRunning ? 'Ne pas le décompter, rester en pause' : 'Retrouver la pendule'}
        </Btn>
        <Btn kind="ghost" onClick={() => game.reset()}>Abandonner cette partie</Btn>
      </div>
    </Dialog>
  )
}

const RESULTS: [Result, string][] = [
  ['1-0', 'Victoire des Blancs'], ['0-1', 'Victoire des Noirs'], ['1/2-1/2', 'Partie nulle'], ['*', 'Ne pas renseigner'],
]

function ResultDialog({ onClose }: { onClose: () => void }) {
  const { clock, result } = useGame()
  const s = useSettings()
  const fallen = (['white', 'black'] as const).filter((x) => clock[x].flag)
  return (
    <Dialog title="Résultat de la partie" onClose={onClose}>
      {fallen.length > 0 && (
        <p className="mb-4 text-muted">
          Drapeau tombé : {fallen.map((x) => SIDE_NAME[x]).join(' puis ')}. La chute du drapeau perd la partie, sauf si l'adversaire
          ne peut mater par aucune suite de coups légaux : la partie est alors nulle. À vous de trancher sur l'échiquier.
        </p>
      )}
      <div className="grid gap-2">
        {RESULTS.map(([r, label]) => (
          <Btn key={r} kind={result === r ? 'primary' : 'plain'} icon={result === r ? 'check' : undefined}
            onClick={() => { game.setResult(r); onClose() }}>{label}</Btn>
        ))}
      </div>
      {!s.recordStats && <p className="mt-3 text-muted">L'enregistrement des parties est désactivé dans les réglages.</p>}
    </Dialog>
  )
}

function ChallengeDialog() {
  const { challengeResult, challengeId, clock } = useGame()
  const c = findChallenge(challengeId)
  if (!c || !challengeResult) return null
  const own = clock.log.filter((m) => m.side === 'white')
  const avg = own.length ? own.reduce((t, m) => t + m.spentMs, 0) / own.length : 0
  return (
    <Dialog backdrop={false} title={challengeResult.success ? 'Défi réussi' : 'Défi manqué'} onClose={() => { game.reset(); go('entrainement') }}>
      <p className="text-muted">{c.title} : {c.goal}</p>
      <dl className="nums my-4 grid grid-cols-3 gap-3">
        {[['Score', `${challengeResult.score}/100`], ['Coups', `${own.length}/${c.moves}`], ['Moyenne', formatDuration(avg)]].map(([k, v]) => (
          <div key={k}><dt className="text-muted">{k}</dt><dd className="font-display text-2xl font-bold">{v}</dd></div>
        ))}
      </dl>
      <div className="flex flex-wrap gap-2">
        <Btn kind="primary" icon="reset" onClick={game.reset}>Recommencer</Btn>
        <Btn onClick={() => { game.reset(); go('entrainement') }}>Autres exercices</Btn>
      </div>
    </Dialog>
  )
}
