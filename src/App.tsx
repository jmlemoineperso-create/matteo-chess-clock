import { useEffect } from 'react'
import { useRoute } from './app/router'
import { useSettings } from './app/settings'
import { themeMeta } from './themes'
import { ClockScreen } from './ui/Clock'
import { Controls, Editor } from './ui/pages/Controls'
import { Home } from './ui/pages/Home'
import { Install } from './ui/pages/Install'
import { Rules } from './ui/pages/Rules'
import { Settings } from './ui/pages/Settings'
import { Stats, StatsDetail } from './ui/pages/Stats'
import { Themes } from './ui/pages/Themes'
import { Training } from './ui/pages/Training'

export function App() {
  const { page, param } = useRoute()
  const s = useSettings()

  useEffect(() => {
    const root = document.documentElement
    root.dataset.theme = s.theme
    root.dataset.contrast = s.highContrast ? 'high' : 'normal'
    document.querySelector('meta[name="theme-color"]')?.setAttribute('content', themeMeta(s.theme).chrome)
  }, [s.theme, s.highContrast])

  return (
    <>
      {s.brightness < 100 && <div className="dimmer" style={{ opacity: 1 - s.brightness / 100 }} />}
      {render()}
    </>
  )

  function render() {
    switch (page) {
      case 'pendule': return <ClockScreen />
      case 'cadences': return <Controls />
      case 'editeur': return <Editor key={param} id={param} />
      case 'themes': return <Themes />
      case 'reglages': return <Settings />
      case 'entrainement': return <Training />
      case 'statistiques': return param ? <StatsDetail id={param} /> : <Stats />
      case 'regles': return <Rules />
      case 'installer': return <Install />
      default: return <Home />
    }
  }
}
