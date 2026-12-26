const PATHS = {
  transfer: 'M4 8h15M15 4l4 4-4 4M20 16H5M9 12l-4 4 4 4',
  giving: 'M12 20S4 15 4 9.2A4.2 4.2 0 0 1 12 7a4.2 4.2 0 0 1 8 2.2C20 15 12 20 12 20z',
  transport: 'M5 17V6.5A2.5 2.5 0 0 1 7.5 4h9A2.5 2.5 0 0 1 19 6.5V17zM5 11h14M8 17v2.5M16 17v2.5',
  download: 'M12 4v11M7 11l5 5 5-5M5 20h14',
  search: 'M11 4a7 7 0 1 0 0 14 7 7 0 0 0 0-14zM20 20l-4-4',
  chevron: 'M6 9l6 6 6-6',
  again: 'M3 12a9 9 0 1 0 3-6.7M3 3v6h6',
  spin: 'M21 12a9 9 0 1 1-6.22-8.56',
  done: 'M12 3a9 9 0 1 0 0 18 9 9 0 0 0 0-18zm-3.5 9.5 2.5 2.5 4.5-5',
}

export type IconName = keyof typeof PATHS

export function Icon({ name, size, stroke = 2, className }: { name: IconName; size: number; stroke?: number; className?: string }) {
  return (
    <svg className={className} width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={stroke} strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d={PATHS[name]} />
    </svg>
  )
}

/** A phone with a padlock on it, in three parts so the outline can draw and the shackle can shut. */
export function Lock() {
  return (
    <svg data-move="" width={56} height={56} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={1.3} strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path pathLength={1} d="M8.6 2.5h6.8A2.6 2.6 0 0 1 18 5.1v13.8a2.6 2.6 0 0 1-2.6 2.6H8.6A2.6 2.6 0 0 1 6 18.9V5.1a2.6 2.6 0 0 1 2.6-2.6z" />
      <path d="M9.8 12.2v-1.4a2.2 2.2 0 0 1 4.4 0v1.4" />
      <path d="M10 12.2h4a1 1 0 0 1 1 1v2.4a1 1 0 0 1-1 1h-4a1 1 0 0 1-1-1v-2.4a1 1 0 0 1 1-1z" />
    </svg>
  )
}

export function Mark({ size }: { size: number }) {
  return (
    <svg className="mark" width={size} height={size} viewBox="184 170 656 640" aria-hidden="true">
      <rect x="297" y="189" width="430" height="205" rx="61" />
      <rect x="246" y="276" width="532" height="205" rx="77" />
      <rect x="184" y="379" width="655" height="410" rx="92" />
      <rect x="287" y="614" width="451" height="72" rx="36" />
      <rect x="287" y="614" width="297" height="72" rx="36" />
    </svg>
  )
}

export function Brand({ id, size, className }: { id: string; size: number; className?: string }) {
  return <img className={className} src={`/img/brands/${id}.webp`} alt="" width={size} height={size} />
}
