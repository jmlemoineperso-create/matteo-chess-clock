import type { ThemeId } from '../app/settings'

export interface ThemeMeta {
  id: ThemeId
  name: string
  tagline: string
  chrome: string
}

export const THEMES: ThemeMeta[] = [
  { id: 'championship', name: 'Championship', tagline: 'Noir et blanc, rien d’autre', chrome: '#000000' },
  { id: 'wolf', name: 'Wolf Edition', tagline: 'Bleu nuit, argent, regard électrique', chrome: '#0a1326' },
  { id: 'nitro', name: 'Nitro Racing', tagline: 'Carbone, rouge, chiffres de tableau de bord', chrome: '#0c0c0e' },
  { id: 'bear', name: 'Bear Power', tagline: 'Bronze et vert forêt', chrome: '#0d120d' },
  { id: 'jurassic', name: 'Jurassic', tagline: 'Ambre et fossiles', chrome: '#0a1a13' },
  { id: 'quantum', name: 'Quantum', tagline: 'Fractales, orbites et équations', chrome: '#0c0a24' },
]

export const themeMeta = (id: ThemeId) => THEMES.find((t) => t.id === id)!
