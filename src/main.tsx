import { createRoot } from 'react-dom/client'
import { App } from './App'
import { startNative } from './app/native'
import { registerPwa } from './app/pwa'
import { settings } from './app/settings'
import './styles/index.css'

document.documentElement.dataset.theme = settings.get().theme
document.documentElement.dataset.contrast = settings.get().highContrast ? 'high' : 'normal'
registerPwa()
createRoot(document.getElementById('root')!).render(<App />)
startNative()
