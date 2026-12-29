import { useEffect, useId, useRef, useState, type ReactNode } from 'react'
import { go } from '../app/router'
import { Icon, type IconName } from './Icon'

type BtnKind = 'primary' | 'plain' | 'danger' | 'ghost'
const KIND: Record<BtnKind, string> = {
  primary: 'bg-accent text-onaccent',
  plain: 'bg-panel2 text-ink',
  danger: 'bg-[#8f1d14] text-white',
  ghost: 'text-ink border border-line',
}

export function Btn({ kind = 'plain', icon, children, className = '', ...rest }: {
  kind?: BtnKind
  icon?: IconName
} & React.ButtonHTMLAttributes<HTMLButtonElement>) {
  return (
    <button type="button" {...rest}
      className={`inline-flex min-h-11 items-center justify-center gap-2 rounded-md px-4 py-2 text-base font-bold active:brightness-90 disabled:opacity-40 ${KIND[kind]} ${className}`}>
      {icon && <Icon name={icon} size={20} />}
      {children}
    </button>
  )
}

export function Page({ title, children, to = 'accueil', action }: {
  title: string
  children: ReactNode
  /** Destination du bouton Retour. */
  to?: string
  action?: ReactNode
}) {
  useEffect(() => {
    document.title = `${title} · Matteo Chess Clock Pro`
  }, [title])
  return (
    <main className="page mx-auto max-w-3xl">
      <header className="mb-5 flex items-center gap-2">
        <button type="button" onClick={() => go(to)} aria-label="Retour" className="-ml-2 grid size-11 place-items-center rounded-md active:bg-panel2">
          <Icon name="back" size={26} />
        </button>
        <h1 className="flex-1 text-3xl">{title}</h1>
        {action}
      </header>
      {children}
    </main>
  )
}

export function Section({ title, children, note }: { title: string; children: ReactNode; note?: ReactNode }) {
  return (
    <section className="mb-8">
      <h2 className="mb-2 text-xl">{title}</h2>
      {note && <p className="mb-3 max-w-prose text-muted">{note}</p>}
      <div className="divide-y divide-line rounded-lg bg-panel px-4">{children}</div>
    </section>
  )
}

export function Row({ label, hint, children, stack = false }: { label: ReactNode; hint?: ReactNode; children: ReactNode; stack?: boolean }) {
  return (
    <div className={`py-3 ${stack ? 'grid gap-2' : 'flex flex-wrap items-center justify-between gap-x-4 gap-y-2'}`}>
      <div className="min-w-0 flex-1 basis-48">
        <div className="font-bold">{label}</div>
        {hint && <div className="text-[0.95rem] text-muted">{hint}</div>}
      </div>
      <div className={stack ? 'min-w-0' : 'shrink-0'}>{children}</div>
    </div>
  )
}

export function Toggle({ label, hint, on, onChange, disabled }: {
  label: string
  hint?: ReactNode
  on: boolean
  onChange: (v: boolean) => void
  disabled?: boolean
}) {
  const id = useId()
  return (
    <label className={`flex items-center justify-between gap-4 py-3 ${disabled ? 'opacity-50' : ''}`}>
      <span className="min-w-0">
        <span className="block font-bold">{label}</span>
        {hint && <span id={id} className="block text-[0.95rem] text-muted">{hint}</span>}
      </span>
      <span className="relative shrink-0">
        <input type="checkbox" role="switch" aria-describedby={hint ? id : undefined} checked={on} disabled={disabled}
          onChange={(e) => onChange(e.target.checked)} className="peer absolute inset-0 z-10 h-full w-full cursor-pointer opacity-0" />
        <span className="block h-8 w-14 rounded-full border-2 border-muted bg-bg peer-checked:border-accent peer-checked:bg-accent peer-focus-visible:outline-3 peer-focus-visible:outline-offset-2 peer-focus-visible:outline-accent" />
        <span className="absolute top-1.5 left-1.5 size-5 rounded-full bg-muted transition-transform peer-checked:translate-x-6 peer-checked:bg-onaccent" />
      </span>
    </label>
  )
}

export function Choice<T extends string>({ value, options, onChange, label }: {
  value: T
  options: [T, string][]
  onChange: (v: T) => void
  label: string
}) {
  const name = useId()
  return (
    <fieldset className="flex flex-wrap gap-1 rounded-md bg-bg p-1" aria-label={label}>
      {options.map(([v, text]) => (
        <label key={v} className="relative flex min-h-11 flex-1 basis-auto items-center justify-center rounded px-3 text-center font-bold has-checked:bg-accent has-checked:text-onaccent has-focus-visible:outline-3 has-focus-visible:outline-accent">
          <input type="radio" name={name} checked={v === value} onChange={() => onChange(v)} className="absolute inset-0 opacity-0" />
          {text}
        </label>
      ))}
    </fieldset>
  )
}

/** Champ numérique qui laisse vider la case pendant la saisie. */
export function Num({ value, min = 0, max, onChange, label, className = '' }: {
  value: number
  min?: number
  max: number
  onChange: (v: number) => void
  label: string
  className?: string
}) {
  const [text, setText] = useState(String(value))
  const last = useRef(value)
  if (last.current !== value) {
    last.current = value
    if (Number(text) !== value) setText(String(value))
  }
  return (
    <input className={`field nums text-center ${className}`} inputMode="numeric" aria-label={label} value={text}
      onFocus={(e) => e.target.select()}
      onChange={(e) => {
        const raw = e.target.value.replace(/\D/g, '')
        setText(raw)
        if (raw === '') return
        const v = Math.min(max, Math.max(min, Number(raw)))
        last.current = v
        onChange(v)
      }}
      onBlur={() => setText(String(last.current))} />
  )
}

/** Durée en heures, minutes, secondes. */
export function Duration({ ms, onChange, label, hours = true }: {
  ms: number
  onChange: (ms: number) => void
  label: string
  hours?: boolean
}) {
  // Même arrondi que la pendule, vers le haut.
  const total = Math.ceil(Math.round(ms) / 1000)
  const h = hours ? Math.floor(total / 3600) : 0
  const m = Math.floor((total - h * 3600) / 60)
  const s = total % 60
  const set = (nh: number, nm: number, ns: number) => onChange((nh * 3600 + nm * 60 + ns) * 1000)
  const unit = 'text-muted'
  return (
    <div className="flex items-center gap-1.5" role="group" aria-label={label}>
      {hours && (<><Num className="w-12 px-1!" label={`${label}, heures`} value={h} max={9} onChange={(v) => set(v, m, s)} /><span className={unit}>h</span></>)}
      <Num className="w-14 px-1!" label={`${label}, minutes`} value={m} max={hours ? 59 : 180} onChange={(v) => set(h, v, s)} />
      <span className={unit}>min</span>
      <Num className="w-14 px-1!" label={`${label}, secondes`} value={s} max={59} onChange={(v) => set(h, m, v)} />
      <span className={unit}>s</span>
    </div>
  )
}

/** Boîte modale native : piège le focus et se ferme avec Échap. */
export function Dialog({ title, children, onClose, dismissable = true, backdrop = true }: {
  title: string
  children: ReactNode
  onClose: () => void
  dismissable?: boolean
  /** Un appui en dehors ferme la boîte. */
  backdrop?: boolean
}) {
  const ref = useRef<HTMLDialogElement>(null)
  // Si la boîte s'ouvre sous le doigt, la fin de ce même appui ne doit pas la refermer.
  const pressedOutside = useRef(false)
  const id = useId()
  useEffect(() => {
    const d = ref.current!
    if (!d.open) d.showModal()
    return () => d.close()
  }, [])
  return (
    <dialog ref={ref} aria-labelledby={id}
      onCancel={(e) => {
        e.preventDefault()
        if (dismissable) onClose()
      }}
      onPointerDown={(e) => {
        pressedOutside.current = e.target === ref.current
      }}
      onClick={(e) => {
        if (dismissable && backdrop && pressedOutside.current && e.target === ref.current) onClose()
      }}
      className="m-auto max-h-[calc(100dvh-1.5rem)] w-[min(34rem,calc(100vw-1.5rem))] overflow-y-auto rounded-xl border border-line bg-panel p-0 text-ink backdrop:bg-black/70">
      <div className="p-5">
        <div className="mb-3 flex items-start justify-between gap-3">
          <h2 id={id} className="pt-1.5 text-2xl">{title}</h2>
          {dismissable && (
            <button type="button" onClick={onClose} aria-label="Fermer" className="-mt-1 -mr-2 grid size-11 shrink-0 place-items-center rounded-md active:bg-panel2">
              <Icon name="close" />
            </button>
          )}
        </div>
        {children}
      </div>
    </dialog>
  )
}

export interface ConfirmRequest {
  title: string
  body: string
  yes: string
  onYes: () => void
}

export function Confirm({ request, onClose }: { request: ConfirmRequest; onClose: () => void }) {
  return (
    <Dialog title={request.title} onClose={onClose}>
      <p className="mb-5 text-muted">{request.body}</p>
      <div className="flex flex-wrap justify-end gap-2">
        <Btn kind="ghost" onClick={onClose}>Annuler</Btn>
        <Btn kind="danger" onClick={() => { onClose(); request.onYes() }}>{request.yes}</Btn>
      </div>
    </Dialog>
  )
}
