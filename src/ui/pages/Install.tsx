import { useEffect, useState } from 'react'
import { PREVIEW, install, useInstallPrompt, useOfflineReady } from '../../app/pwa'
import { NATIVE } from '../../app/native-bridge'
import { canVibrate } from '../../app/feedback'
import { askPersistence, storage } from '../../data/storage'
import { canFullscreen, isInstalled } from '../fullscreen'
import { Icon } from '../Icon'
import { Btn, Page } from '../kit'

const STEPS: [string, string[]][] = [
  ['iPhone et iPad', ['Ouvrez le lien dans Safari.', 'Touchez le bouton Partager, puis « Sur l’écran d’accueil ».', 'Laissez « Ouvrir comme app web » activé si l’option apparaît, puis touchez Ajouter.']],
  ['Android, téléphone et tablette', ['Ouvrez le lien dans Chrome.', 'Touchez le menu ⋮, puis « Ajouter à l’écran d’accueil » ou « Installer l’application ».', 'Confirmez avec Installer.']],
  ['Windows', ['Ouvrez le lien dans Edge ou Chrome.', 'Cliquez sur l’icône d’installation à droite de la barre d’adresse.', 'L’application rejoint le menu Démarrer.']],
  ['Mac', ['Dans Safari : menu Fichier, « Ajouter au Dock ».', 'Dans Chrome : icône d’installation à droite de la barre d’adresse.']],
]

export function Install() {
  const prompt = useInstallPrompt()
  const offline = useOfflineReady()
  const [copied, setCopied] = useState(false)
  const [persisted, setPersisted] = useState<boolean | null>(null)
  useEffect(() => void askPersistence().then(setPersisted), [])
  const installed = isInstalled()
  const url = location.href.split('#')[0]

  const share = async () => {
    try {
      if (navigator.share) return await navigator.share({ title: 'Matteo Chess Clock Pro', url })
      await navigator.clipboard.writeText(url)
      setCopied(true)
    } catch {
      /* partage annulé : le lien reste affiché */
    }
  }

  const checks: [boolean | null, string, string][] = [
    [installed, 'Installée sur cet appareil', 'Ouverte dans un navigateur, pas encore installée'],
    [offline || NATIVE, 'Prête à fonctionner hors connexion', 'Pas encore disponible hors connexion'],
    [NATIVE || 'wakeLock' in navigator, 'Garde l’écran allumé pendant la partie', 'Ne peut pas garder l’écran allumé : désactivez la mise en veille automatique'],
    [canVibrate(), 'Vibrations disponibles', 'Vibrations non proposées par ce navigateur'],
    [canFullscreen() || installed, 'Plein écran disponible', 'Plein écran réservé à l’application installée'],
    [storage.persistent, 'Réglages et partie en cours conservés', 'Stockage bloqué : tout sera perdu à la fermeture'],
    [persisted, 'Historique protégé contre le nettoyage automatique', 'Le système peut effacer l’historique s’il manque de place : exportez-le de temps en temps'],
  ]

  return (
    <Page title={NATIVE ? 'État de l’application' : 'Installer et partager'}>
      {PREVIEW && <p className="mb-6 rounded-lg border border-warn p-4">Vous êtes dans un aperçu : l'installation, le mode hors connexion et l'export ne fonctionneront qu'une fois l'application mise en ligne à son adresse définitive.</p>}
      <div className="mb-8 flex flex-wrap gap-2">
        {prompt && !installed && <Btn kind="primary" icon="download" onClick={() => void install()}>Installer sur cet appareil</Btn>}
        {!PREVIEW && !NATIVE && <Btn icon="share" onClick={() => void share()}>{copied ? 'Lien copié' : 'Partager le lien'}</Btn>}
      </div>
      {!NATIVE && <div className="mb-8 grid gap-x-10 gap-y-6 sm:grid-cols-2">
        {STEPS.map(([title, steps]) => (
          <section key={title}>
            <h2 className="mb-2 text-xl text-accent">{title}</h2>
            <ol className="list-decimal space-y-1 pl-5">{steps.map((x) => <li key={x}>{x}</li>)}</ol>
          </section>
        ))}
      </div>}
      <h2 className="mb-2 text-xl text-accent">Sur cet appareil</h2>
      <ul className="mb-8 space-y-2">
        {checks.map(([ok, yes, no]) => ok !== null && (
          <li key={yes} className="flex gap-3">
            <span className={ok ? 'text-good' : 'text-warn'}><Icon name={ok ? 'check' : 'warn'} /></span>
            <span>{ok ? yes : no}</span>
          </li>
        ))}
      </ul>
      {NATIVE && <p className="mb-4 max-w-prose">Version {__VERSION__}. Pour la mettre à jour, ouvrez le nouveau fichier APK sur ce téléphone, sans désinstaller l’application : les réglages et les parties sont conservés. La désinstaller les efface.</p>}
      <p className="max-w-prose text-muted">Gratuite, sans compte et sans publicité. Aucune donnée ne quitte votre appareil.</p>
    </Page>
  )
}
