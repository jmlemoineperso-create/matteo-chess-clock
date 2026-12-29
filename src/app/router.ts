import { useSyncExternalStore } from 'react'
import { game } from './game'

/** Routage par # : fonctionne hors connexion, dans un sous-dossier, et avec le bouton Retour d'Android. */
export type Route =
  | 'accueil' | 'pendule' | 'cadences' | 'editeur' | 'themes' | 'reglages' | 'entrainement' | 'statistiques' | 'regles' | 'installer'

const read = () => location.hash.replace(/^#\/?/, '') || 'accueil'
let path = read()
const listeners = new Set<() => void>()

addEventListener('hashchange', () => {
  const next = read()
  // Un « Retour » accidentel ne doit pas faire quitter une pendule qui tourne.
  if (path === 'pendule' && next !== 'pendule' && game.getView().clock.status === 'running') {
    history.pushState(null, '', '#/pendule')
    return
  }
  path = next
  scrollTo(0, 0)
  listeners.forEach((l) => l())
})

export function go(to: string) {
  if (read() === to) return
  location.hash = `/${to}`
}
export const back = () => (history.length > 1 ? history.back() : go('accueil'))

export function useRoute(): { page: Route; param: string | null } {
  const p = useSyncExternalStore(
    (l) => {
      listeners.add(l)
      return () => void listeners.delete(l)
    },
    () => path,
  )
  const [page, param] = p.split('/')
  return { page: page as Route, param: param ? decodeURIComponent(param) : null }
}
