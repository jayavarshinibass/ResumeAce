import { useId, type ReactNode } from 'react'
import { firstWord, isActionVerb, lines, PLACEHOLDER_RE, wordCount } from '../lib/ats'
import { Icon } from './icons'

export function Field(props: {
  label: string
  value: string
  onChange: (v: string) => void
  placeholder?: string
  type?: string
  wide?: boolean
}) {
  const id = useId()
  return (
    <label className={`field ${props.wide ? 'wide' : ''}`} htmlFor={id}>
      <span>{props.label}</span>
      <input
        id={id}
        type={props.type ?? 'text'}
        value={props.value}
        placeholder={props.placeholder}
        onChange={(e) => props.onChange(e.target.value)}
      />
    </label>
  )
}

export function Area(props: {
  label: string
  value: string
  onChange: (v: string) => void
  placeholder?: string
  rows?: number
  hint?: ReactNode
}) {
  const id = useId()
  return (
    <label className="field wide" htmlFor={id}>
      <span>{props.label}</span>
      <textarea
        id={id}
        rows={props.rows ?? 4}
        value={props.value}
        placeholder={props.placeholder}
        onChange={(e) => props.onChange(e.target.value)}
      />
      {props.hint}
    </label>
  )
}

/** Live feedback under a bullet textarea: one line per bullet that needs work. */
export function BulletCoach({ text }: { text: string }) {
  const items = lines(text)
  if (!items.length)
    return <p className="coach muted">One bullet per line. Start with a verb, end with a result: "Reduced load time by 40%…"</p>
  const issues = items
    .map((l, i) => {
      const p: string[] = []
      if (!isActionVerb(firstWord(l))) p.push('start with an action verb')
      if (PLACEHOLDER_RE.test(l)) p.push('replace [X] with your real number')
      if (!/\d|%|₹|\$/.test(l)) p.push('add a number or result')
      const n = wordCount(l)
      if (n < 8) p.push('too short')
      if (n > 32) p.push('too long, split it')
      return p.length ? { i, p } : null
    })
    .filter(Boolean) as { i: number; p: string[] }[]
  if (!issues.length) return <p className="coach good"><Icon name="check" size={14} />All {items.length} bullets look strong.</p>
  return (
    <ul className="coach">
      {issues.slice(0, 4).map(({ i, p }) => (
        <li key={i}>
          <b>Line {i + 1}:</b> {p.join(' · ')}
        </li>
      ))}
      {issues.length > 4 && <li className="muted">+{issues.length - 4} more</li>}
    </ul>
  )
}

export const VERB_IDEAS = ['Built', 'Developed', 'Improved', 'Reduced', 'Increased', 'Led', 'Automated', 'Designed', 'Optimized', 'Launched', 'Delivered', 'Migrated']

/** Card for one item in a repeatable list (a job, a degree...). */
export function ItemCard(props: {
  title: string
  index: number
  count: number
  onMove: (dir: -1 | 1) => void
  onRemove: () => void
  children: ReactNode
}) {
  return (
    <div className="item">
      <div className="item-head">
        <span className="item-num">{props.index + 1}</span>
        <strong className="ellipsis">{props.title}</strong>
        <div className="item-actions">
          <button className="icon" disabled={props.index === 0} onClick={() => props.onMove(-1)} aria-label="Move up"><Icon name="up" size={15} /></button>
          <button className="icon" disabled={props.index === props.count - 1} onClick={() => props.onMove(1)} aria-label="Move down"><Icon name="down" size={15} /></button>
          <button className="icon danger" onClick={props.onRemove} aria-label="Remove"><Icon name="trash" size={15} /></button>
        </div>
      </div>
      <div className="grid">{props.children}</div>
    </div>
  )
}

export function moveIn<T>(arr: T[], i: number, dir: -1 | 1) {
  const j = i + dir
  if (j < 0 || j >= arr.length) return
  ;[arr[i], arr[j]] = [arr[j], arr[i]]
}
