import { memo, useEffect, useRef, useState, type CSSProperties, type ReactNode } from 'react'
import { lines } from '../lib/ats'
import { TEMPLATES } from '../lib/pdf'
import { SECTION_TITLES, type Resume, type SectionKey, type TemplateId } from '../lib/types'

const FONT_CSS = {
  helvetica: 'Helvetica, Arial, sans-serif',
  times: "'Times New Roman', Times, serif",
  courier: "'Courier New', Courier, monospace",
}

function Bul({ text }: { text: string }) {
  return <ul className="pv-bul">{lines(text).map((l, i) => <li key={i}>{l}</li>)}</ul>
}
function Row({ left, right }: { left: ReactNode; right?: string }) {
  return <div className="pv-row"><span>{left}</span>{right && <span className="pv-soft">{right}</span>}</div>
}
function H({ k }: { k: SectionKey }) {
  return <h4 className="pv-h"><span>{SECTION_TITLES[k]}</span></h4>
}

/**
 * The resume page in HTML. Mirrors the PDF layout for any template
 * (A4 at 1 CSS px per PDF point). `template` overrides the resume's own choice,
 * which is how the Design tab shows thumbnails of every template.
 */
export const Paper = memo(function Paper({ r, template, style }: { r: Resume; template?: TemplateId; style?: CSSProperties }) {
  const id = template ?? r.settings.template
  const t = TEMPLATES[id] ?? TEMPLATES.classic
  const b = r.basics
  const contact = [b.phone, b.email, b.location, b.linkedin, b.website].filter((s) => s.trim())
  const accent = r.settings.accent

  const sections: Record<SectionKey, ReactNode> = {
    summary: r.summary.trim() && (<section><H k="summary" /><p>{r.summary}</p></section>),
    skills: r.skills.some((s) => s.items.trim()) && (
      <section><H k="skills" />{r.skills.filter((s) => s.items.trim()).map((s) => (
        <p key={s.id}>{s.category && <b>{s.category}: </b>}{s.items.split(',').map((x) => x.trim()).filter(Boolean).join(', ')}</p>
      ))}</section>
    ),
    experience: r.experience.length > 0 && (
      <section><H k="experience" />{r.experience.map((e) => (
        <div key={e.id} className="pv-item">
          <Row left={<b>{e.role || 'Role'}</b>} right={[e.start, e.end].filter(Boolean).join(' - ')} />
          {(e.company || e.location) && <p className="pv-soft"><i>{[e.company, e.location].filter(Boolean).join(', ')}</i></p>}
          <Bul text={e.bullets} />
        </div>
      ))}</section>
    ),
    projects: r.projects.length > 0 && (
      <section><H k="projects" />{r.projects.map((p) => (
        <div key={p.id} className="pv-item">
          <Row left={<><b>{p.name || 'Project'}</b>{p.tech && <i> | {p.tech}</i>}</>} right={p.link} />
          <Bul text={p.bullets} />
        </div>
      ))}</section>
    ),
    education: r.education.length > 0 && (
      <section><H k="education" />{r.education.map((e) => (
        <div key={e.id} className="pv-item">
          <Row left={<b>{e.degree || 'Degree'}</b>} right={[e.start, e.end].filter(Boolean).join(' - ')} />
          <p className="pv-soft">{[e.school, e.location, e.score].filter(Boolean).join(', ')}</p>
        </div>
      ))}</section>
    ),
    certifications: r.certifications.length > 0 && (
      <section><H k="certifications" /><Bul text={r.certifications.map((c) => [c.name, c.issuer, c.year].filter(Boolean).join(' - ')).join('\n')} /></section>
    ),
    achievements: r.achievements.trim() && (<section><H k="achievements" /><Bul text={r.achievements} /></section>),
  }

  const cls = [
    'paper',
    `tpl-${id}`,
    `hdr-${t.header}`,
    `h-${t.heading}`,
    `bul-${t.bullet}`,
    t.caps && 'caps',
    t.stripe && 'stripe',
    t.topBar && 'topbar',
  ].filter(Boolean).join(' ')

  return (
    <div
      className={cls}
      style={{
        padding: t.margin,
        fontSize: r.settings.fontSize,
        fontFamily: FONT_CSS[t.body],
        ['--m' as string]: `${t.margin}px`,
        ['--head-font' as string]: FONT_CSS[t.head],
        ['--accent' as string]: accent,
        ['--head-color' as string]: t.accentHeadings ? accent : '#1a1a1f',
        ['--line-color' as string]: t.accentHeadings ? accent : '#4a4a55',
        ['--name-color' as string]: t.accentName ? accent : '#1a1a1f',
        ['--title-color' as string]: t.accentHeadings || t.accentName ? accent : '#4a4a55',
        ['--sq-color' as string]: t.accentHeadings || t.accentName ? accent : '#1a1a1f',
        ['--sep' as string]: JSON.stringify(t.sep),
        ['--gap' as string]: t.gap,
        ...style,
      }}
    >
      <header className="pv-head">
        <div className="pv-id">
          <h3 className="pv-name">{b.name || 'Your Name'}</h3>
          {b.title && <p className="pv-title">{b.title}</p>}
        </div>
        {contact.length > 0 && <p className="pv-contact">{contact.map((c, i) => <span key={i}>{c}</span>)}</p>}
      </header>
      {r.settings.order.map((k) => <div key={k}>{sections[k] || null}</div>)}
    </div>
  )
})

/** Live preview panel: the paper zoomed to fit its column. */
export default function Preview({ r, pages }: { r: Resume; pages: number }) {
  const wrapRef = useRef<HTMLDivElement>(null)
  const [zoom, setZoom] = useState(1)
  useEffect(() => {
    const el = wrapRef.current!
    const ro = new ResizeObserver(() => setZoom(Math.min(1.4, el.clientWidth / 595)))
    ro.observe(el)
    return () => ro.disconnect()
  }, [])

  return (
    <div className="preview-wrap" ref={wrapRef}>
      <div className="pv-meta">
        <span>A4 preview · {TEMPLATES[r.settings.template]?.name}</span>
        <span className={pages > 2 ? 'warn-text' : ''}>{pages} page{pages === 1 ? '' : 's'}{pages > 2 ? ' · try to keep it to 1–2' : ''}</span>
      </div>
      <Paper key={r.settings.template} r={r} style={{ zoom }} />
    </div>
  )
}
