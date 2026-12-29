import { useState } from 'react'
import { canVibrate, feedback, unlockAudio } from '../../app/feedback'
import { game, useGame } from '../../app/game'
import { settings, useSettings, type Settings as S } from '../../app/settings'
import { go } from '../../app/router'
import type { Side } from '../../engine'
import { themeMeta } from '../../themes'
import { Btn, Choice, Confirm, Num, Page, Row, Section, Toggle } from '../kit'

export function Settings() {
  const s = useSettings()
  const { clock, challengeId } = useGame()
  const [confirm, setConfirm] = useState(false)
  const set = (patch: Partial<S>) => settings.set(patch)
  const inGame = clock.status === 'paused' || clock.status === 'running'
  const locked = s.competition && inGame && !challengeId
  // Ces règles sont fixées au lancement : une pendule prête est préparée à nouveau.
  const setRule = (patch: Partial<S>) => {
    set(patch)
    if (game.getView().clock.status === 'ready') game.reset()
  }

  if (locked)
    return (
      <Page title="Réglages" to="pendule">
        <p className="mb-5 max-w-prose">Une partie de compétition est en cours : les réglages sont verrouillés. Terminez-la ou réinitialisez la pendule pour les modifier.</p>
        <Btn kind="primary" onClick={() => go('pendule')}>Revenir à la pendule</Btn>
      </Page>
    )

  const color = (side: Side, label: string) => (
    <Row label={label} hint={s.digitColors[side] ? 'Couleur personnalisée' : 'Couleur du thème'}>
      <div className="flex gap-2">
        <input type="color" className="field" aria-label={label} value={s.digitColors[side] ?? '#ffffff'}
          onChange={(e) => set({ digitColors: { ...s.digitColors, [side]: e.target.value } })} />
        <Btn kind="ghost" disabled={!s.digitColors[side]} onClick={() => set({ digitColors: { ...s.digitColors, [side]: null } })}>Thème</Btn>
      </div>
    </Row>
  )

  return (
    <Page title="Réglages" to={inGame ? 'pendule' : 'accueil'}>
      <Section title="Joueurs">
        {(['white', 'black'] as const).map((side) => (
          <Row key={side} label={side === 'white' ? 'Blancs' : 'Noirs'}>
            <input className="field w-52!" value={s.names[side]} maxLength={24} autoComplete="off" aria-label={side === 'white' ? 'Nom des Blancs' : 'Nom des Noirs'}
              onChange={(e) => set({ names: { ...s.names, [side]: e.target.value } })} />
          </Row>
        ))}
        <Row label="Échanger les noms"><Btn icon="swap" onClick={() => set({ names: { white: s.names.black, black: s.names.white } })}>Échanger</Btn></Row>
      </Section>

      <Section title="Partie">
        <Toggle label="Verrouillage de compétition" hint="En pause, corrections, réglages et fin de partie exigent un appui maintenu de 1,5 seconde. L'annulation d'un coup est désactivée."
          on={s.competition} onChange={(v) => set({ competition: v })} />
        <Row label="À la chute d'un drapeau" hint="« L'autre continue » : l'adversaire garde son décompte et l'ordre des chutes est retenu. S'applique à la prochaine partie." stack>
          <Choice label="À la chute d'un drapeau" value={s.afterFlag} options={[['stop', 'Tout arrêter'], ['continue', "L'autre continue"]]} onChange={(v) => setRule({ afterFlag: v })} />
        </Row>
        <Row label="Si l'application quitte l'écran" hint="« Décompter » se comporte comme une vraie pendule. Dans les deux cas, vous êtes prévenu au retour." stack>
          <Choice label="Si l'application quitte l'écran" value={s.onHidden} options={[['continue', 'Décompter'], ['pause', 'Mettre en pause']]} onChange={(v) => set({ onHidden: v })} />
        </Row>
        <Toggle label="Enregistrer les parties" hint="Sur cet appareil uniquement. Rien n'est envoyé." on={s.recordStats} onChange={(v) => set({ recordStats: v })} />
      </Section>

      <Section title="Affichage">
        <Row label="Thème" hint={themeMeta(s.theme).name}><Btn icon="palette" onClick={() => go('themes')}>Choisir</Btn></Row>
        <Row label="Disposition" hint="Automatique : face à face en portrait, côte à côte en paysage." stack>
          <Choice label="Disposition" value={s.orientation} options={[['auto', 'Auto'], ['face', 'Face à face'], ['side', 'Côte à côte']]} onChange={(v) => set({ orientation: v })} />
        </Row>
        <Toggle label="Inverser les côtés" on={s.swapSides} onChange={(v) => set({ swapSides: v })} />
        <Row label="Taille des chiffres" hint={`${s.digitScale} %`} stack>
          <input type="range" min={60} max={110} step={5} value={s.digitScale} aria-label="Taille des chiffres" onChange={(e) => set({ digitScale: Number(e.target.value) })} />
        </Row>
        {color('white', 'Chiffres des Blancs')}
        {color('black', 'Chiffres des Noirs')}
        <Toggle label="Contraste renforcé" hint="Retire les décors et agrandit l'écart entre texte et fond." on={s.highContrast} onChange={(v) => set({ highContrast: v })} />
        <Row label="Luminosité" hint={`${s.brightness} %. Assombrit l'application ; une page web ne peut pas dépasser la luminosité réglée sur l'appareil.`} stack>
          <input type="range" min={30} max={100} step={5} value={s.brightness} aria-label="Luminosité" onChange={(e) => set({ brightness: Number(e.target.value) })} />
        </Row>
        <Row label="Dixièmes de seconde sous" hint="0 pour ne jamais les afficher">
          <span className="flex items-center gap-2"><Num className="w-20" label="Seuil des dixièmes en secondes" value={s.tenthsBelowSec} max={600} onChange={(v) => set({ tenthsBelowSec: v })} />s</span>
        </Row>
        <Toggle label="Compteur de coups" on={s.showMoves} onChange={(v) => set({ showMoves: v })} />
      </Section>

      <Section title="Alertes">
        {s.alerts.map((a, i) => (
          <Row key={i} label={['Première alerte', 'Deuxième alerte', 'Dernière alerte'][i]} hint={['un signal', 'deux signaux', 'trois signaux'][i]}>
            <div className="flex items-center gap-2">
              <Num className="w-20" label={`Seuil d'alerte ${i + 1} en secondes`} value={a.seconds} min={1} max={3600}
                onChange={(seconds) => set({ alerts: s.alerts.map((x, k) => (k === i ? { ...x, seconds } : x)) as S['alerts'] })} />
              s
              <Choice label={`Alerte ${i + 1}`} value={a.on ? 'on' : 'off'} options={[['on', 'Oui'], ['off', 'Non']]}
                onChange={(v) => set({ alerts: s.alerts.map((x, k) => (k === i ? { ...x, on: v === 'on' } : x)) as S['alerts'] })} />
            </div>
          </Row>
        ))}
        <Toggle label="Changement de couleur" on={s.alertColors} onChange={(v) => set({ alertColors: v })} />
        <Toggle label="Clignotement à la dernière alerte" on={s.blink} onChange={(v) => set({ blink: v })} />
      </Section>

      <Section title="Sons et vibrations">
        <Toggle label="Mode silencieux tournoi" hint="Coupe tous les sons et vibrations. Les alertes visuelles restent." on={s.silent} onChange={(v) => set({ silent: v })} />
        <Toggle label="Clic à chaque coup" disabled={s.silent} on={s.pressSound} onChange={(v) => set({ pressSound: v })} />
        <Toggle label="Signaux d'alerte" disabled={s.silent} on={s.alertSound} onChange={(v) => set({ alertSound: v })} />
        <Row label="Volume" hint={`${s.volume} %`} stack>
          <div className="flex items-center gap-3">
            <input type="range" min={0} max={100} step={5} value={s.volume} disabled={s.silent} aria-label="Volume" onChange={(e) => set({ volume: Number(e.target.value) })} />
            <Btn disabled={s.silent || !s.alertSound} onClick={() => { unlockAudio(); feedback.alert(2) }}>Tester</Btn>
          </div>
        </Row>
        <Toggle label="Vibrations" disabled={s.silent || !canVibrate()} hint={canVibrate() ? undefined : 'Non proposées par ce navigateur. C’est le cas sur iPhone et iPad.'}
          on={s.vibrate && canVibrate()} onChange={(v) => set({ vibrate: v })} />
      </Section>

      <Section title="Clavier">
        <table className="w-full"><tbody className="divide-y divide-line">
          {[['Espace', 'Appuyer pour le joueur au trait'], ['← ou Q', 'Zone de gauche ou du haut'], ['→ ou M', 'Zone de droite ou du bas'], ['P', 'Pause et reprise'], ['Z', 'Annuler la dernière pression'], ['F', 'Plein écran'], ['Échap', 'Pause, puis menu']].map(([k, v]) => (
            <tr key={k}><th scope="row" className="py-2.5 pr-4 text-left whitespace-nowrap">{k}</th><td className="py-2.5 text-muted">{v}</td></tr>
          ))}
        </tbody></table>
      </Section>

      <Btn kind="ghost" icon="reset" onClick={() => setConfirm(true)}>Rétablir les réglages d'origine</Btn>
      {confirm && (
        <Confirm onClose={() => setConfirm(false)}
          request={{ title: "Rétablir les réglages d'origine ?", body: 'Vos cadences, favoris et parties sont conservés.', yes: 'Rétablir', onYes: () => settings.reset() }} />
      )}
    </Page>
  )
}
