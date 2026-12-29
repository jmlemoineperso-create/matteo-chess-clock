import { useId, useLayoutEffect, useRef, useState, type ReactNode } from 'react'
import { formatClock, formatDuration, type Side } from '../engine'
import type { GameRecord } from '../data/games'

/** Couple validé (daltonisme et contraste) sur les fonds des six thèmes. */
export const SERIES: Record<Side, string> = { white: '#3987e5', black: '#d95926' }

/** Largeur réelle en pixels : les textes gardent leur taille sur téléphone comme sur ordinateur. */
function useWidth() {
  const ref = useRef<HTMLElement>(null)
  const [width, setWidth] = useState(340)
  useLayoutEffect(() => {
    const el = ref.current!
    const measure = () => setWidth(Math.max(200, Math.round(el.clientWidth)))
    measure()
    const o = new ResizeObserver(measure)
    o.observe(el)
    return () => o.disconnect()
  }, [])
  return [ref, width] as const
}
const PAD = { l: 44, r: 10, t: 12, b: 26 }

/** Graduations rondes, au plus cinq. */
function timeTicks(maxMs: number): number[] {
  const steps = [1, 2, 5, 10, 15, 30, 60, 120, 300, 600, 900, 1800, 3600].map((s) => s * 1000)
  const step = steps.find((s) => maxMs / s <= 5) ?? 7_200_000
  const out: number[] = []
  for (let v = 0; v < maxMs + step; v += step) out.push(v)
  return out
}
function moveTicks(max: number): number[] {
  const step = [1, 2, 5, 10, 20, 50].find((s) => max / s <= 8) ?? 100
  const out: number[] = []
  for (let v = step; v <= max; v += step) out.push(v)
  return out
}

function Frame({ width: W, height, yMax, xMax, ticks, xOf, yOf, label, onPick, picked, children }: {
  width: number
  height: number
  yMax: number
  xMax: number
  ticks: number[]
  xOf: (n: number) => number
  yOf: (v: number) => number
  label: string
  onPick: (n: number | null) => void
  picked: number | null
  children: ReactNode
}) {
  const ref = useRef<SVGSVGElement>(null)
  const pick = (clientX: number) => {
    const box = ref.current!.getBoundingClientRect()
    const x = ((clientX - box.left) / box.width) * W
    // xOf est affine : on l'inverse pour trouver le coup le plus proche.
    const n = Math.round((x - xOf(0)) / (xOf(1) - xOf(0)))
    onPick(Math.max(1, Math.min(xMax, n)))
  }
  return (
    <svg ref={ref} viewBox={`0 0 ${W} ${height}`} className="nums block w-full touch-pan-y" role="img" aria-label={label} tabIndex={0}
      onPointerMove={(e) => pick(e.clientX)} onPointerDown={(e) => pick(e.clientX)} onPointerLeave={() => onPick(null)} onBlur={() => onPick(null)}
      onKeyDown={(e) => {
        if (e.key !== 'ArrowLeft' && e.key !== 'ArrowRight') return
        e.preventDefault()
        onPick(Math.max(1, Math.min(xMax, (picked ?? 0) + (e.key === 'ArrowRight' ? 1 : -1))))
      }}>
      {ticks.filter((t) => t <= yMax).map((t) => (
        <g key={t}>
          <path d={`M${PAD.l} ${yOf(t)}H${W - PAD.r}`} stroke="var(--line)" strokeWidth={t === 0 ? 1.5 : 0.75} />
          <text x={PAD.l - 8} y={yOf(t) + 5} textAnchor="end" fontSize="13" fill="var(--muted)">{formatClock(t, 0)}</text>
        </g>
      ))}
      {moveTicks(xMax).map((n) => (
        <text key={n} x={xOf(n)} y={height - 6} textAnchor="middle" fontSize="13" fill="var(--muted)">{n}</text>
      ))}
      {picked !== null && <path d={`M${xOf(picked)} ${PAD.t}V${height - PAD.b}`} stroke="var(--muted)" strokeWidth="1" />}
      {children}
    </svg>
  )
}

function Key({ side, name }: { side: Side; name: string }) {
  return (
    <span className="inline-flex min-w-0 items-center gap-2">
      <span className="h-[3px] w-5 shrink-0" style={{ background: SERIES[side] }} />
      <span className="truncate">{name}</span>
    </span>
  )
}

/** Temps restant après chaque coup, pour les deux joueurs. */
export function RemainingChart({ game: g }: { game: GameRecord }) {
  const [at, setAt] = useState<number | null>(null)
  const [ref, W] = useWidth()
  const height = 240
  const rows = (side: Side) => [{ n: 0, ms: g.start[side] }, ...g.log.filter((m) => m.side === side).map((m) => ({ n: m.n, ms: m.remainingMs }))]
  const data = { white: rows('white'), black: rows('black') }
  const xMax = Math.max(1, data.white.at(-1)!.n, data.black.at(-1)!.n)
  const ticks = timeTicks(Math.max(...data.white.map((d) => d.ms), ...data.black.map((d) => d.ms), 1000))
  const yMax = ticks.at(-1)!
  const xOf = (n: number) => PAD.l + (n / xMax) * (W - PAD.l - PAD.r)
  const yOf = (v: number) => PAD.t + (1 - v / yMax) * (height - PAD.t - PAD.b)
  const value = (side: Side, n: number) => data[side].find((d) => d.n === n)?.ms

  return (
    <figure ref={ref}>
      <figcaption className="mb-2">
        <h3 className="text-xl">Temps restant après chaque coup</h3>
        <div className="mt-1 flex flex-wrap gap-x-5 gap-y-1"><Key side="white" name={`${g.white} (Blancs)`} /><Key side="black" name={`${g.black} (Noirs)`} /></div>
      </figcaption>
      <Frame width={W} height={height} yMax={yMax} xMax={xMax} ticks={ticks} xOf={xOf} yOf={yOf} picked={at} onPick={setAt}
        label={`Temps restant par coup. À la fin : ${g.white} ${formatClock(g.remaining.white, 0)}, ${g.black} ${formatClock(g.remaining.black, 0)}. Flèches gauche et droite pour parcourir.`}>
        {(['white', 'black'] as const).map((side) => (
          <g key={side}>
            <path d={data[side].map((d, i) => `${i ? 'L' : 'M'}${xOf(d.n).toFixed(1)} ${yOf(d.ms).toFixed(1)}`).join('')}
              fill="none" stroke={SERIES[side]} strokeWidth="2.5" strokeLinejoin="round" strokeLinecap="round" />
            {at !== null && value(side, at) !== undefined && (
              <circle cx={xOf(at)} cy={yOf(value(side, at)!)} r="5" fill={SERIES[side]} stroke="var(--panel)" strokeWidth="2" />
            )}
          </g>
        ))}
      </Frame>
      <p className="nums min-h-7 text-muted" aria-live="polite">
        {at === null ? 'Touchez le graphique pour lire un coup.' : (
          <>Coup {at} : {(['white', 'black'] as const).map((side) => {
            const v = value(side, at)
            return v === undefined ? null : <span key={side} className="mr-3 inline-flex items-center gap-1.5"><span className="h-[3px] w-3.5" style={{ background: SERIES[side] }} /><b className="text-ink">{formatClock(v, 60_000)}</b></span>
          })}</>
        )}
      </p>
    </figure>
  )
}

/** Temps utilisé par coup, un cadre par joueur, même échelle. */
export function SpentCharts({ game: g }: { game: GameRecord }) {
  const own = (side: Side) => g.log.filter((m) => m.side === side)
  const max = Math.max(1000, ...g.log.map((m) => m.spentMs))
  const xMax = Math.max(1, own('white').length, own('black').length)
  return (
    <div className="grid gap-6">
      {(['white', 'black'] as const).map((side) => (
        <Bars key={side} side={side} name={side === 'white' ? g.white : g.black} rows={own(side)} max={max} xMax={xMax} />
      ))}
    </div>
  )
}

function Bars({ side, name, rows, max, xMax }: { side: Side; name: string; rows: { n: number; spentMs: number }[]; max: number; xMax: number }) {
  const [at, setAt] = useState<number | null>(null)
  const [ref, W] = useWidth()
  const id = useId()
  const height = 150
  const ticks = timeTicks(max)
  const yMax = ticks.at(-1)!
  const slot = (W - PAD.l - PAD.r) / xMax
  const xOf = (n: number) => PAD.l + (n - 0.5) * slot
  const yOf = (v: number) => PAD.t + (1 - v / yMax) * (height - PAD.t - PAD.b)
  const width = Math.min(24, Math.max(1.5, slot - 2))
  const picked = at === null ? undefined : rows.find((r) => r.n === at)
  return (
    <figure ref={ref} aria-labelledby={id}>
      <figcaption className="flex flex-wrap items-baseline justify-between gap-x-4">
        <h3 id={id} className="text-xl">Temps par coup, {name}</h3>
        <span className="nums text-muted" aria-live="polite">{picked ? <>Coup {picked.n} : <b className="text-ink">{formatDuration(picked.spentMs)}</b></> : ''}</span>
      </figcaption>
      <Frame width={W} height={height} yMax={yMax} xMax={xMax} ticks={ticks} xOf={xOf} yOf={yOf} picked={null} onPick={setAt} label={`Temps utilisé par coup, ${name}`}>
        {rows.map((r) => {
          const y = yOf(r.spentMs)
          const h = yOf(0) - y
          const rad = Math.min(4, width / 2, h)
          const x = xOf(r.n) - width / 2
          return (
            <path key={r.n} fill={SERIES[side]} opacity={at === null || at === r.n ? 1 : 0.55}
              d={`M${x} ${yOf(0)}V${y + rad}Q${x} ${y} ${x + rad} ${y}H${x + width - rad}Q${x + width} ${y} ${x + width} ${y + rad}V${yOf(0)}Z`} />
          )
        })}
      </Frame>
    </figure>
  )
}

/** Progression d'un score sur 100 au fil des essais. Une seule série : pas de légende. */
export function ScoreLine({ scores, label }: { scores: number[]; label: string }) {
  const w = 300
  const h = 64
  const x = (i: number) => 6 + (scores.length < 2 ? 0 : (i / (scores.length - 1)) * (w - 50))
  const y = (v: number) => 6 + (1 - v / 100) * (h - 12)
  const last = scores.length - 1
  return (
    <svg viewBox={`0 0 ${w} ${h}`} className="nums block w-full max-w-xs" role="img" aria-label={`${label} : ${scores.join(', ')}`}>
      <path d={`M6 ${y(0)}H${w - 44}`} stroke="var(--line)" />
      <path d={scores.map((v, i) => `${i ? 'L' : 'M'}${x(i)} ${y(v)}`).join('')} fill="none" stroke={SERIES.white} strokeWidth="2" strokeLinejoin="round" />
      <circle cx={x(last)} cy={y(scores[last])} r="4" fill={SERIES.white} />
      <text x={x(last) + 9} y={y(scores[last]) + 5} fontSize="16" fontWeight="700" fill="var(--ink)">{scores[last]}</text>
    </svg>
  )
}
