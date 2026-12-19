import type { SVGProps } from 'react'

/** Small stroke icon set (24px grid, 1.75 stroke). Colour follows `currentColor`. */
const PATHS = {
  edit: 'M4 20h4L19 9a2.8 2.8 0 0 0-4-4L4 16v4Z M13.5 6.5l4 4',
  target: 'M12 21a9 9 0 1 0 0-18 9 9 0 0 0 0 18Z M12 16a4 4 0 1 0 0-8 4 4 0 0 0 0 8Z M12 12h.01',
  palette: 'M12 21a9 9 0 1 1 9-9c0 2-1.5 3-3.5 3H16a2 2 0 0 0-1.5 3.3c.4.5.5 1.2.1 1.8-.6.6-1.6.9-2.6.9Z M7.5 11.5h.01 M10 7.5h.01 M15 7.5h.01',
  layout: 'M4 5a1 1 0 0 1 1-1h14a1 1 0 0 1 1 1v4H4V5Z M4 9v10a1 1 0 0 0 1 1h5V9 M10 20h9a1 1 0 0 0 1-1V9',
  file: 'M14 3H7a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2V8l-5-5Z M14 3v5h5 M9 13h6 M9 17h4',
  download: 'M12 4v11 M7 10l5 5 5-5 M5 20h14',
  more: 'M5 12h.01 M12 12h.01 M19 12h.01',
  copy: 'M9 9h10v10a2 2 0 0 1-2 2H11a2 2 0 0 1-2-2V9Z M5 15V5a2 2 0 0 1 2-2h8',
  save: 'M5 4h11l3 3v12a1 1 0 0 1-1 1H6a1 1 0 0 1-1-1V4Z M8 4v5h7V4 M8 20v-6h8v6',
  upload: 'M12 20V9 M7 14l5-5 5 5 M5 4h14',
  sparkle: 'M12 3l1.8 4.7L18.5 9.5l-4.7 1.8L12 16l-1.8-4.7L5.5 9.5l4.7-1.8L12 3Z M19 15l.8 2.2L22 18l-2.2.8L19 21l-.8-2.2L16 18l2.2-.8L19 15Z',
  trash: 'M4 7h16 M9 7V4h6v3 M6 7l1 13h10l1-13 M10 11v6 M14 11v6',
  up: 'M12 19V5 M6 11l6-6 6 6',
  down: 'M12 5v14 M6 13l6 6 6-6',
  x: 'M6 6l12 12 M18 6 6 18',
  plus: 'M12 5v14 M5 12h14',
  chevron: 'M6 9l6 6 6-6',
  check: 'M5 12.5l4.5 4.5L19 7.5',
  user: 'M12 12a4 4 0 1 0 0-8 4 4 0 0 0 0 8Z M4 21a8 8 0 0 1 16 0',
  text: 'M4 6h16 M4 12h16 M4 18h10',
  briefcase: 'M4 8h16v11a1 1 0 0 1-1 1H5a1 1 0 0 1-1-1V8Z M9 8V5a1 1 0 0 1 1-1h4a1 1 0 0 1 1 1v3 M4 13h16',
  code: 'M8 8l-4 4 4 4 M16 8l4 4-4 4 M13.5 5l-3 14',
  bolt: 'M13 3 5 14h6l-1 7 8-11h-6l1-7Z',
  cap: 'M2 9l10-5 10 5-10 5L2 9Z M6 11v5c0 1 2.7 3 6 3s6-2 6-3v-5',
  badge: 'M12 15a6 6 0 1 0 0-12 6 6 0 0 0 0 12Z M8.5 14 7 21l5-3 5 3-1.5-7',
  trophy: 'M8 4h8v5a4 4 0 0 1-8 0V4Z M8 6H4v1a3 3 0 0 0 4 3 M16 6h4v1a3 3 0 0 1-4 3 M12 13v4 M8 21h8 M9 17h6v4H9z',
  send: 'M5 12 20 4l-4 16-4-6.5L5 12Z M12 13.5 20 4',
  undo: 'M9 14 4 9l5-5 M4 9h10.5a5.5 5.5 0 0 1 0 11H11',
  cloud: 'M7 18a4 4 0 0 1-.6-8 6 6 0 0 1 11.6 1.5A3.3 3.3 0 0 1 17.5 18H7Z M9.5 13.5l2 2 3.5-3.5',
} as const

export type IconName = keyof typeof PATHS

export function Icon({ name, size = 18, ...rest }: { name: IconName; size?: number } & SVGProps<SVGSVGElement>) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth={1.75}
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
      className="i"
      {...rest}
    >
      {PATHS[name].split(' M').map((d, i) => (
        <path key={i} d={i ? `M${d}` : d} />
      ))}
    </svg>
  )
}

export function Logo({ size = 32 }: { size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 64 64" aria-hidden="true" className="logo">
      <rect width="64" height="64" rx="16" fill="var(--brand)" />
      <path d="M20 14h17l9 9v27H20z" fill="#fff" />
      <path d="M25 30h15M25 37h15M25 44h9" stroke="var(--brand)" strokeWidth="3.5" strokeLinecap="round" />
      <circle cx="46" cy="46" r="10" fill="var(--good)" stroke="var(--brand)" strokeWidth="2.5" />
      <path d="m41.5 46 3 3 6-6" stroke="#fff" strokeWidth="3" fill="none" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  )
}
