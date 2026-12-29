import { Emblem } from '../themes/Heads'

export function Logo({ size = 'lg' }: { size?: 'lg' | 'sm' }) {
  const lg = size === 'lg'
  return (
    <div className={`flex items-center ${lg ? 'gap-4' : 'gap-2'}`}>
      <Emblem className={lg ? 'w-32 shrink-0 sm:w-44' : 'w-12 shrink-0'} />
      <div>
        <div className={`wordmark ${lg ? 'text-6xl sm:text-8xl' : 'text-2xl'}`}>Matteo</div>
        <div className={`font-display font-bold tracking-wide text-accent ${lg ? 'mt-2 text-xl sm:text-2xl' : 'text-sm'}`}>Chess Clock Pro</div>
      </div>
    </div>
  )
}
