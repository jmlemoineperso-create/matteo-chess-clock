import { memo } from 'react'
import type { ThemeId } from '../app/settings'
import type { Side } from '../engine'
import { BEAR, WOLF } from './facets'
import { HeadArt, SkullArt, type Ramp } from './Heads'
import { ammonite, dragon, fern, firs, koch, sierpinski } from './generate'

const WOLF_RAMP: Ramp = ['#0d1830', '#1a2b4d', '#2d4672', '#4a6794', '#6f8db6', '#a3bbd8']
const BEAR_RAMP: Ramp = ['#17100a', '#2f2012', '#4b321b', '#6d4a27', '#946a39', '#bd9054']

const FIRS_BACK = firs(400, 330, 130, 11)
const FIRS_FRONT = firs(400, 372, 96, 5)
const AMMONITE = ammonite(318, 292, 74)
const FERN_A = fern(-12, 410, 250, -1.15, 0.75)
const FERN_B = fern(120, 425, 190, -1.75, -0.7)
const SIERPINSKI = sierpinski(5, 214, 404, 210)
const KOCH = koch(4, 74, 84, 92)
const DRAGON = dragon(10, 120, 262, 5)

/**
 * Décor d'une zone de joueur. Purement décoratif, sous un voile qui garantit le
 * contraste des chiffres. Statique : aucune animation pendant la partie.
 */
export const ZoneArt = memo(function ZoneArt({ theme, side }: { theme: ThemeId; side: Side }) {
  if (theme === 'championship') return null
  return (
    <svg className="zone-art" viewBox="0 0 400 400" preserveAspectRatio="xMidYMid slice" aria-hidden="true">
      {theme === 'wolf' && <Wolf side={side} />}
      {theme === 'nitro' && <Nitro />}
      {theme === 'bear' && <Bear side={side} />}
      {theme === 'jurassic' && <Jurassic side={side} />}
      {theme === 'quantum' && <Quantum side={side} />}
    </svg>
  )
})

const flip = (side: Side) => (side === 'black' ? 'translate(400 0) scale(-1 1)' : undefined)

function Wolf({ side }: { side: Side }) {
  return (
    <g>
      {/* Crêtes sous la lune */}
      <g transform={flip(side)}>
        <circle cx="322" cy="78" r="34" fill="#8fb4e0" opacity=".16" />
        <path d="M0 330L60 268L104 300L168 228L226 292L276 250L340 306L400 262V400H0Z" fill="#12213f" />
        <path d="M0 372L84 318L150 356L238 300L312 352L400 316V400H0Z" fill="#0d1930" />
      </g>
      <g transform="translate(35 -44) scale(1.65)" opacity=".95">
        <HeadArt head={WOLF} ramp={WOLF_RAMP} eye="#29b6ff" nose="#060d1c" />
      </g>
    </g>
  )
}

function Nitro() {
  const ticks = Array.from({ length: 61 }, (_, i) => {
    const a = ((150 + i * 4) * Math.PI) / 180
    const big = i % 10 === 0
    const p = (r: number) => `${(200 + r * Math.cos(a)).toFixed(1)} ${(214 + r * Math.sin(a)).toFixed(1)}`
    return (
      <path key={i} d={`M${p(big ? 158 : 168)}L${p(180)}`} stroke={i >= 46 ? '#ff2b22' : '#8d9096'}
        strokeWidth={big ? 4 : 1.6} opacity={big ? 0.7 : 0.45} />
    )
  })
  const num = [0, 1, 2, 3, 4, 5, 6].map((n) => {
    const a = ((150 + n * 40) * Math.PI) / 180
    return (
      <text key={n} x={200 + 140 * Math.cos(a)} y={214 + 140 * Math.sin(a) + 6} textAnchor="middle"
        fontSize="17" fontStyle="italic" fontWeight="700" fill={n >= 5 ? '#ff2b22' : '#a9acb2'} opacity=".6">{n}</text>
    )
  })
  return (
    <g>
      <defs>
        {/* Sergé 2x2 : chaque mèche passe sur deux, décalée d'un rang à l'autre. */}
        <pattern id="carbon" width="16" height="16" patternUnits="userSpaceOnUse" patternTransform="scale(.75)">
          <rect width="16" height="16" fill="#0b0b0d" />
          {[[0, 0], [4, 4], [8, 8], [12, 12]].map(([x, y]) => (
            <g key={x}>
              <rect x={x} y={y} width="8" height="4" fill="#1d1d21" />
              <rect x={x - 16} y={y} width="8" height="4" fill="#1d1d21" />
              <rect x={x} y={y} width="8" height="1" fill="#2a2a30" />
              <rect x={x - 16} y={y} width="8" height="1" fill="#2a2a30" />
            </g>
          ))}
        </pattern>
        <radialGradient id="dash" cx=".5" cy=".5" r=".5">
          <stop offset=".72" stopColor="#050506" stopOpacity=".92" />
          <stop offset="1" stopColor="#050506" stopOpacity="0" />
        </radialGradient>
      </defs>
      <rect x="-400" width="1200" height="400" fill="url(#carbon)" />
      <circle cx="200" cy="214" r="215" fill="url(#dash)" />
      <path d="M44.1 304A180 180 0 1 1 355.9 304" fill="none" stroke="#55585e" strokeWidth="1.5" opacity=".6" />
      {ticks}
      {num}
      <path d="M355.9 304A180 180 0 0 0 383 208" fill="none" stroke="#ff2b22" strokeWidth="4" opacity=".75" />
    </g>
  )
}

function Bear({ side }: { side: Side }) {
  return (
    <g>
      <g transform={flip(side)}>
        <path d="M-10 262L70 170L118 214L196 120L262 200L318 150L410 246V400H-10Z" fill="#131d16" />
        <path d="M196 120L262 200L232 196L214 172L200 186L178 168L168 154Z" fill="#26352a" />
        <path d={FIRS_BACK} fill="#17291d" />
      </g>
      <g transform="translate(35 -34) scale(1.65)" opacity=".95">
        <HeadArt head={BEAR} ramp={BEAR_RAMP} eye="#ffc864" nose="#0d0805" />
      </g>
      <path d={FIRS_FRONT} fill="#0b140e" transform={flip(side)} />
    </g>
  )
}

function Jurassic({ side }: { side: Side }) {
  return (
    <g>
      {/* Coupe géologique : l'ammonite repose dans la couche la plus profonde. */}
      <path d="M-10 236C80 214 150 252 240 230S360 214 410 232V410H-10Z" fill="#0f2a1e" />
      <path d="M-10 288C70 268 170 306 260 282S370 272 410 286V410H-10Z" fill="#14301f" />
      <path d="M-10 344C90 326 160 360 250 338S370 332 410 342V410H-10Z" fill="#1d3522" />
      <g fill="none" stroke="#e0a030" opacity=".34">
        <path d={AMMONITE.shell} strokeWidth="2.4" />
        <path d={AMMONITE.ribs} strokeWidth="1.2" />
      </g>
      <g fill="#2f6b47" stroke="#2f6b47" strokeWidth=".5" opacity=".6">
        <path d={FERN_A} />
        <path d={FERN_B} />
      </g>
      <g transform={side === 'white' ? 'translate(34 -6) scale(1.13)' : 'translate(366 -6) scale(-1.13 1.13)'} opacity=".62">
        <SkullArt bone="#c9922f" shade="#5e4212" teeth="#efd9a4" />
      </g>
    </g>
  )
}

function Quantum({ side }: { side: Side }) {
  const f = { fontFamily: 'Georgia, "Times New Roman", serif', fontStyle: 'italic' as const, fill: '#b9b2ff' }
  // Colonnes de 86 à 314 : visibles même quand une zone haute et étroite rogne les côtés.
  const formulas: ['start' | 'end', number, number, string][] =
    side === 'white'
      ? [['start', 112, 20, 'iħ ∂Ψ/∂t = ĤΨ'], ['end', 112, 22, 'E = mc²'], ['start', 320, 19, 'eⁱᵠ = cos φ + i sin φ'], ['end', 296, 17, 'Δx·Δp ≥ ħ/2']]
      : [['start', 112, 21, 'F = G m₁m₂/r²'], ['end', 112, 20, '∇·E = ρ/ε₀'], ['start', 320, 21, 'S = k ln W'], ['end', 296, 18, 'ζ(2) = π²/6']]
  return (
    <g>
      <g fill="none" stroke="#4b3fb0" strokeWidth=".6" opacity=".35">
        {Array.from({ length: 21 }, (_, i) => (
          <path key={i} d={`M${i * 20} 0V400M0 ${i * 20}H400`} strokeWidth={i % 5 ? 0.4 : 1} />
        ))}
      </g>
      <g transform={flip(side)}>
        <path d={SIERPINSKI} fill="#7c4dff" opacity=".42" />
        <path d={KOCH} fill="none" stroke="#38a3ff" strokeWidth="1.3" opacity=".55" />
        <path d={DRAGON} fill="none" stroke="#9d7bff" strokeWidth="1.5" opacity=".34" />
      </g>
      <g fill="none" stroke="#38a3ff" strokeWidth="2" opacity=".42">
        {[0, 60, 120].map((a) => (
          <ellipse key={a} cx="200" cy="200" rx="172" ry="62" transform={`rotate(${a} 200 200)`} />
        ))}
      </g>
      <g fill="#6fd0ff">
        <circle cx="372" cy="200" r="5" />
        <circle cx="114" cy="51" r="5" />
        <circle cx="114" cy="349" r="5" />
      </g>
      <g {...f} opacity=".66">
        {formulas.map(([anchor, y, size, t]) => <text key={t} x={anchor === 'start' ? 86 : 314} y={y} fontSize={size} textAnchor={anchor}>{t}</text>)}
      </g>
    </g>
  )
}
