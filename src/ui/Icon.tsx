const PATHS = {
  play: 'M7 4.5v15l13-7.5z',
  pause: 'M7 4.5h3.5v15H7zM13.5 4.5H17v15h-3.5z',
  back: 'M15 5l-7 7 7 7',
  next: 'M9 5l7 7-7 7',
  undo: 'M8 5L4 9l4 4M4 9h10a6 6 0 0 1 0 12h-3',
  edit: 'M4 20h4L19 9l-4-4L4 16zM13 7l4 4',
  flag: 'M5 21V4M5 4h13l-3 4 3 4H5',
  menu: 'M4 7h16M4 12h16M4 17h16',
  swap: 'M7 4v14M3 14l4 4 4-4M17 20V6M13 10l4-4 4 4',
  lock: 'M6 11h12v9H6zM8.5 11V8a3.5 3.5 0 0 1 7 0v3',
  reset: 'M20 12a8 8 0 1 1-2.5-5.8M20 3v5h-5',
  clock: 'M12 8v5l3 2M9.5 2.5h5M12 5.5a7.8 7.8 0 1 0 0 15.6 7.8 7.8 0 0 0 0-15.6z',
  star: 'M12 3.5l2.6 5.4 5.9.8-4.3 4.1 1 5.9L12 16.9l-5.2 2.8 1-5.9L3.5 9.7l5.9-.8z',
  palette: 'M12 3a9 9 0 1 0 0 18c1.5 0 2-1 1.6-2.2-.5-1.5.4-2.8 2-2.8H18a3 3 0 0 0 3-3.2C20.7 7 16.8 3 12 3zM7.5 11.5h.01M10.5 7.5h.01M15 8h.01',
  gear: 'M4 7h9M17 7h3M4 17h3M11 17h9M15 4.5v5M9 14.5v5',
  chart: 'M4 20h16M7 16v-5M12 16V6M17 16v-8',
  target: 'M12 3a9 9 0 1 0 0 18 9 9 0 0 0 0-18zM12 8a4 4 0 1 0 0 8 4 4 0 0 0 0-8zM12 12h.01',
  book: 'M5 4h10a4 4 0 0 1 4 4v12H9a4 4 0 0 1-4-4zM5 16a4 4 0 0 1 4-4h10',
  phone: 'M7 3h10v18H7zM11 18h2',
  home: 'M4 11l8-7 8 7M6 10v10h12V10',
  trash: 'M4 7h16M9 7V4h6v3M6 7l1 13h10l1-13',
  share: 'M12 15V4M8 7.5L12 3.5l4 4M6 12v8h12v-8',
  download: 'M12 4v11M8 11.5l4 4 4-4M5 20h14',
  plus: 'M12 5v14M5 12h14',
  minus: 'M5 12h14',
  full: 'M4 9V4h5M20 9V4h-5M4 15v5h5M20 15v5h-5',
  check: 'M5 12.5l4.5 4.5L19 7.5',
  warn: 'M12 4l9 16H3zM12 10v4M12 17h.01',
  sand: 'M7 3h10M7 21h10M8 3c0 5 8 6 8 9s-8 4-8 9M16 3c0 5-8 6-8 9s8 4 8 9',
  close: 'M6 6l12 12M18 6L6 18',
} as const

export type IconName = keyof typeof PATHS

export function Icon({ name, size = 22, fill = false }: { name: IconName; size?: number; fill?: boolean }) {
  const solid = fill || name === 'play' || name === 'pause'
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" aria-hidden="true" className="shrink-0"
      fill={solid ? 'currentColor' : 'none'} stroke="currentColor" strokeWidth={name === 'play' || name === 'pause' ? 0 : 1.9}
      strokeLinecap="round" strokeLinejoin="round">
      <path d={PATHS[name]} />
    </svg>
  )
}

/** Roi d'échecs : plein pour les Noirs, évidé pour les Blancs. */
export function King({ side, size = 24 }: { side: 'white' | 'black'; size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" aria-hidden="true" className="shrink-0">
      <path d="M12 1.5v6M9.6 3.8h4.8" stroke={side === 'white' ? '#15171c' : '#fff'} strokeWidth="4" />
      <path d="M12 1.5v6M9.6 3.8h4.8" stroke={side === 'white' ? '#fff' : '#15171c'} strokeWidth="1.8" />
      <path d="M12 8.5c-1.3-2.6-7.5-2.6-7.5 1.6 0 2.9 3 4.4 3.3 6.9h8.4c.3-2.5 3.3-4 3.3-6.9 0-4.2-6.2-4.2-7.5-1.6zM7 19h10v2.5H7z"
        fill={side === 'white' ? '#fff' : '#15171c'} stroke={side === 'white' ? '#15171c' : '#fff'} strokeWidth="1.3" strokeLinejoin="round" paintOrder="stroke" />
    </svg>
  )
}
