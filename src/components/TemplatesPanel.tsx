import { TEMPLATES } from '../lib/pdf'
import type { Resume, TemplateId } from '../lib/types'
import { Icon } from './icons'
import { tilt } from './motion'
import { morphTemplate } from '../lib/fx'
import { Paper } from './Preview'

/** Template gallery: every card is the user's own resume rendered in that template. */
export default function TemplatesPanel(props: { r: Resume; update: (fn: (r: Resume) => void) => void; onCustomize: () => void }) {
  const { r, update } = props
  const ids = Object.keys(TEMPLATES) as TemplateId[]
  const cur = TEMPLATES[r.settings.template] ?? TEMPLATES.classic
  return (
    <div className="templates">
      <div className="tpl-hero">
        <div>
          <h2>Choose a template</h2>
          <p className="muted small">{ids.length} designs, all single-column and ATS-safe. Each card shows your own resume.</p>
        </div>
        <div className="tpl-current">
          <span className="muted small">Selected</span>
          <strong key={r.settings.template}>{cur.name}</strong>
          <button className="link" onClick={props.onCustomize}>Colours &amp; fonts <Icon name="chevron" size={14} className="i link-chev" /></button>
        </div>
      </div>
      <div className="tpls">
        {ids.map((id) => (
          <button
            key={id}
            className={`tpl ${r.settings.template === id ? 'on' : ''}`}
            onClick={(e) => { if (r.settings.template !== id) morphTemplate(e.currentTarget, () => update((d) => void (d.settings.template = id))) }}
            aria-pressed={r.settings.template === id}
            {...tilt}
          >
            <span className="tpl-check"><Icon name="check" size={14} /></span>
            <span className="tpl-mini" aria-hidden="true">
              <Paper r={r} template={id} />
            </span>
            <span className="tpl-info">
              <strong>{TEMPLATES[id].name}</strong>
              <span className="muted small">{TEMPLATES[id].desc}</span>
            </span>
          </button>
        ))}
      </div>
    </div>
  )
}
