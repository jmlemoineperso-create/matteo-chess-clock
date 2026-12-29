import { settings, useSettings } from '../../app/settings'
import { THEMES } from '../../themes'
import { ZoneArt } from '../../themes/ZoneArt'
import { Icon } from '../Icon'
import { Page } from '../kit'

export function Themes() {
  const s = useSettings()
  return (
    <Page title="Thèmes">
      <div className="grid gap-4 sm:grid-cols-2" role="radiogroup" aria-label="Thème graphique">
        {THEMES.map((t) => {
          const on = s.theme === t.id
          return (
            <button key={t.id} type="button" role="radio" aria-checked={on} data-theme={t.id} data-testid={`theme-${t.id}`}
              onClick={() => settings.set({ theme: t.id })}
              className={`overflow-hidden rounded-xl bg-(--bg) text-left text-(--ink) ${on ? 'ring-4 ring-(--accent)' : 'ring-1 ring-(--line)'}`}>
              <div className="clock static! grid h-44 grid-cols-2!" data-layout="preview" data-status="preview" aria-hidden="true">
                {(['white', 'black'] as const).map((side) => (
                  <div key={side} className="zone block! h-full" data-side={side} data-active={side === 'white'} data-level="0">
                    <ZoneArt theme={t.id} side={side} />
                    <span className="zone-scrim" />
                    <span className="zone-rim" />
                    <span className="digits h-full! items-center" style={{ '--ems': 'calc(3 * var(--dw) + var(--pw))', '--scale': 0.86 } as React.CSSProperties}>
                      {[...(side === 'white' ? '4:27' : '3:58')].map((ch, i) => <span key={i} className={ch === ':' ? 'sep' : undefined}>{ch}</span>)}
                    </span>
                  </div>
                ))}
              </div>
              <div className="flex items-center gap-3 px-4 py-3">
                <div className="flex-1">
                  <div className="font-display text-2xl leading-tight font-bold">{t.name}</div>
                  <div className="text-(--muted)">{t.tagline}</div>
                </div>
                {on && <span className="text-(--accent)"><Icon name="check" size={28} /></span>}
              </div>
            </button>
          )
        })}
      </div>
    </Page>
  )
}
