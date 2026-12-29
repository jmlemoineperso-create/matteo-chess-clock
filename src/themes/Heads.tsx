import { CROWN, SKULL, WOLF, mirror, type Head } from './facets'

/** Six tons, du plus sombre au plus clair. */
export type Ramp = [string, string, string, string, string, string]

export function HeadArt({ head, ramp, eye, nose }: { head: Head; ramp: Ramp; eye: string; nose: string }) {
  return (
    <g strokeLinejoin="round" strokeWidth={0.6}>
      {head.facets.map(([tone, points], i) => (
        <g key={i}>
          <polygon points={points} fill={ramp[tone]} stroke={ramp[tone]} />
          {/* La lumière vient de la gauche : le côté droit est un ton plus sombre. */}
          <polygon points={mirror(points)} fill={ramp[Math.max(0, tone - 1)]} stroke={ramp[Math.max(0, tone - 1)]} />
        </g>
      ))}
      <polygon points={head.nose} fill={nose} />
      <g className="art-eyes" fill={eye}>
        <polygon points={head.eye} />
        <polygon points={mirror(head.eye)} />
      </g>
    </g>
  )
}

export function CrownArt({ light, dark, band }: { light: string; dark: string; band: string }) {
  return (
    <g>
      <polygon points={CROWN.left} fill={light} />
      <polygon points={CROWN.right} fill={dark} />
      <polygon points={CROWN.band} fill={band} />
      <path d="M100 -20v18M93.5 -13.5h13" stroke={light} strokeWidth="5" fill="none" />
    </g>
  )
}

export function SkullArt({ bone, shade, teeth }: { bone: string; shade: string; teeth: string }) {
  const tooth = ([x, y, w, h]: readonly number[], up: boolean) =>
    up ? `M${x} ${y}l${w} -1l${-w * 0.1} ${h * 0.55}l${-w * 0.25} ${h * 0.45}l${-w * 0.45} ${-h * 0.5}z`
      : `M${x} ${y}l${w} 0l${-w * 0.2} ${-h * 0.5}l${-w * 0.15} ${-h * 0.5}l${-w * 0.5} ${h * 0.55}z`
  return (
    <g strokeLinejoin="round">
      <g fill={teeth}>
        {SKULL.upperTeeth.map((t) => <path key={t[0]} d={tooth(t, true)} />)}
        {SKULL.lowerTeeth.map((t) => <path key={t[0]} d={tooth(t, false)} />)}
      </g>
      <path d={SKULL.cranium + SKULL.holes.join('')} fill={bone} fillRule="evenodd" />
      <path d={SKULL.jaw + SKULL.jawHole} fill={bone} fillRule="evenodd" />
      <g fill="none" stroke={shade} strokeWidth="1.6">
        <path d="M24 108L80 108L132 104L166 100L200 102M150 40L158 100M192 28L200 66M96 172L150 164L200 158M58 66L78 84M246 40L250 96" />
      </g>
    </g>
  )
}

/**
 * Emblème : loup couronné devant un arc de compte-tours.
 * `mono` le dessine d'une seule couleur, facettes séparées par des vides.
 */
export function Emblem({ mono, className, title }: { mono?: string; className?: string; title?: string }) {
  if (mono) {
    return (
      <svg viewBox="-20 -30 240 240" className={className} role={title ? 'img' : undefined} aria-label={title} aria-hidden={!title}>
        <Tach color={mono} accent={mono} />
        <g fill={mono} stroke="none">
          {WOLF.facets.filter(([t]) => t >= 1).map(([, p], i) => (
            <g key={i} fillOpacity={1}>
              <polygon points={shrink(p)} />
              <polygon points={mirror(shrink(p))} />
            </g>
          ))}
          <polygon points={WOLF.nose} />
        </g>
        <CrownArt light={mono} dark={mono} band={mono} />
      </svg>
    )
  }
  return (
    <svg viewBox="-20 -30 240 240" className={className} role={title ? 'img' : undefined} aria-label={title} aria-hidden={!title}>
      <Tach color="#5f7fa8" accent="#ff3b30" />
      <HeadArt head={WOLF} ramp={LOGO_RAMP} eye="#29b6ff" nose="#050a14" />
      <CrownArt light="#f3f7fc" dark="#b9c8da" band="#29b6ff" />
    </svg>
  )
}
export const LOGO_RAMP: Ramp = ['#101c33', '#2a3f61', '#4c678f', '#7f98ba', '#b4c5da', '#e9f0f8']

/** Rapproche une facette de son centre pour laisser un filet entre deux voisines. */
function shrink(points: string, gap = 1.3): string {
  const pts = points.split(' ').map((p) => p.split(',').map(Number))
  const cx = pts.reduce((s, p) => s + p[0], 0) / pts.length
  const cy = pts.reduce((s, p) => s + p[1], 0) / pts.length
  return pts
    .map(([x, y]) => {
      const d = Math.hypot(x - cx, y - cy)
      const k = Math.max(0, 1 - gap / d)
      return `${(cx + (x - cx) * k).toFixed(1)},${(cy + (y - cy) * k).toFixed(1)}`
    })
    .join(' ')
}

/** Graduations de compte-tours, de 150° à 390° ; les dernières en zone rouge. */
function Tach({ color, accent }: { color: string; accent: string }) {
  const ticks = Array.from({ length: 33 }, (_, i) => {
    const a = ((150 + (240 * i) / 32) * Math.PI) / 180
    if (Math.abs(i - 16) < 2) return null // place de la croix
    const big = i % 4 === 0
    const [r1, r2] = [big ? 105 : 109, 116]
    const p = (r: number) => `${(100 + r * Math.cos(a)).toFixed(1)} ${(92 + r * Math.sin(a)).toFixed(1)}`
    return <path key={i} d={`M${p(r1)}L${p(r2)}`} stroke={i >= 26 ? accent : color} strokeWidth={big ? 4 : 2} />
  })
  return <g>{ticks}</g>
}
