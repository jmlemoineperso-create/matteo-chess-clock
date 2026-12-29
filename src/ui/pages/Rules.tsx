import type { ReactNode } from 'react'
import { Page } from '../kit'

const MODES: { name: string; body: ReactNode; example: string; official: string }[] = [
  {
    name: 'Temps simple', body: 'Chaque joueur dispose d’une réserve qui descend pendant sa réflexion. Rien ne la remonte.',
    example: '5+0 : après 8 s de réflexion, 5:00 devient 4:52.', official: 'Prévu par les Règles du jeu de la FIDE.',
  },
  {
    name: 'Incrément Fischer', body: 'Un bonus fixe est ajouté pour chaque coup, même si vous avez joué plus vite : le temps peut donc augmenter. Il est crédité dès le premier coup, avant qu’il soit joué.',
    example: '3+2 : la pendule s’ouvre à 3:02. Un coup joué en 1 s la fait monter à 3:03.', official: 'Mode « cumulatif » de la FIDE, le plus utilisé en compétition.',
  },
  {
    name: 'Délai Bronstein', body: 'Le temps descend tout de suite, puis on vous rembourse ce que vous avez utilisé, au plus le délai. Le temps ne dépasse jamais sa valeur de départ.',
    example: 'Délai 3 s : un coup en 2 s ne coûte rien, un coup en 10 s coûte 7 s.', official: 'Forme de délai. L’affichage part du temps initial plus le délai.',
  },
  {
    name: 'Délai simple', body: 'À chaque coup, la réserve attend la fin du délai avant de descendre. Un délai non utilisé est perdu.',
    example: 'Délai 5 s : un coup en 4 s ne coûte rien, un coup en 10 s coûte 5 s.', official: 'Courant aux États-Unis. Le résultat est identique au Bronstein, seul l’affichage diffère.',
  },
  {
    name: 'Sablier', body: 'Le temps que vous dépensez passe à l’adversaire. Le total des deux pendules ne change jamais.',
    example: '1 min chacun : après 10 s de réflexion, 0:50 contre 1:10.', official: 'Mode de loisir, absent des Règles du jeu.',
  },
  {
    name: 'Temps par coup', body: 'Chaque coup dispose du même temps. Ce qui reste n’est pas reporté.',
    example: '10 s par coup : que vous jouiez en 1 s ou en 9 s, le coup suivant repart à 10 s.', official: 'Mode de loisir et d’entraînement.',
  },
  {
    name: 'Cadence asymétrique', body: 'Chaque joueur a son propre temps, son propre bonus et ses propres périodes. Utile pour équilibrer deux niveaux.',
    example: 'Handicap 5 contre 3.', official: 'Hors tournoi, sauf départage.',
  },
  {
    name: 'Armageddon', body: 'Partie de départage décisive. Les Blancs ont plus de temps, mais une nulle donne la victoire aux Noirs.',
    example: '5 contre 4, avec 3 s par coup à partir du 61e.', official: 'Les temps exacts sont fixés par le règlement de chaque tournoi.',
  },
  {
    name: 'Plusieurs périodes', body: 'Un nombre de coups doit être joué avant chaque contrôle. Le temps de la période suivante est ajouté dès que le dernier coup requis est achevé, et le temps restant est conservé.',
    example: '40 coups en 90 min, puis 30 min, avec 30 s par coup dès le premier.', official: 'Prévu par la FIDE. Vérifiez le compteur : un appui oublié décale le contrôle. L’arbitre peut le corriger en pause.',
  },
]

export function Rules() {
  return (
    <Page title="Règles des modes">
      <div className="divide-y divide-line">
        {MODES.map((m) => (
          <section key={m.name} className="max-w-prose py-5 first:pt-0">
            <h2 className="mb-1.5 text-2xl text-accent">{m.name}</h2>
            <p>{m.body}</p>
            <p className="mt-2 border-l-2 border-line pl-3">{m.example}</p>
            <p className="mt-2 text-muted">{m.official}</p>
          </section>
        ))}
        <section className="max-w-prose py-5">
          <h2 className="mb-1.5 text-2xl text-accent">Quand le drapeau tombe</h2>
          <p>L’application montre quel joueur a épuisé son temps, sans déclarer de vainqueur. D’après l’article 6.9 des Règles du jeu, le joueur perd, sauf si l’adversaire ne peut le mater par aucune suite de coups légaux : la partie est alors nulle.</p>
        </section>
        <section className="max-w-prose py-5">
          <h2 className="mb-1.5 text-2xl text-accent">Catégories</h2>
          <p>Pour la FIDE, on additionne le temps et 60 fois l’incrément : jusqu’à 10 minutes, c’est du blitz ; plus de 10 et moins de 60, du rapide ; à partir de 60, du classique. Une partie 10+0, rangée ici en Rapide selon l’usage, est donc un blitz au sens strict.</p>
        </section>
        <section className="max-w-prose py-5">
          <h2 className="mb-1.5 text-2xl text-accent">Homologation</h2>
          <p>Matteo Chess Clock Pro n’est pas homologuée par la FIDE. En tournoi officiel, utilisez la pendule fournie par l’organisateur et demandez l’accord de l’arbitre pour toute autre.</p>
        </section>
      </div>
    </Page>
  )
}
