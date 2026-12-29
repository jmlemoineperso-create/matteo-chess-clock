import { game } from './game'
import { NATIVE, native } from './native-bridge'
import { back } from './router'

/** Bouton ou geste Retour d'Android. */
function onBack() {
  const open = [...document.querySelectorAll<HTMLDialogElement>('dialog[open]')].at(-1)
  if (open) return void open.dispatchEvent(new Event('cancel', { cancelable: true }))
  const page = location.hash.replace(/^#\/?/, '') || 'accueil'
  if (page === 'accueil') return void native.leave()
  // Un geste accidentel ne doit pas interrompre une pendule qui tourne.
  if (page === 'pendule' && game.getView().clock.status === 'running') return
  back()
}

export function startNative() {
  if (!NATIVE) return
  addEventListener('matteoBack', onBack)
  // L'écran de lancement reste jusqu'à la première image de l'application.
  requestAnimationFrame(() => requestAnimationFrame(() => void native.ready()))
}
