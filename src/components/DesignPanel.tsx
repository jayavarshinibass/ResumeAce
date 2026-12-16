import { TEMPLATES } from '../lib/pdf'
import { SECTION_TITLES, type Resume } from '../lib/types'
import { moveIn } from './fields'
import { Icon } from './icons'

const ACCENTS = ['#1f4e8c', '#2348a8', '#0f766e', '#15803d', '#7c2d12', '#b45309', '#6d28d9', '#be123c', '#0e7490', '#1f2937']

export default function DesignPanel({ r, update }: { r: Resume; update: (fn: (r: Resume) => void) => void }) {
  const s = r.settings
  return (
    <div className="design">
      <h3>Accent colour</h3>
      <div className="swatches">
        {ACCENTS.map((c) => (
          <button key={c} className={`sw ${s.accent === c ? 'on' : ''}`} style={{ background: c }} onClick={() => update((d) => void (d.settings.accent = c))} aria-label={`Accent ${c}`} />
        ))}
      </div>
      {s.template === 'classic' || s.template === 'academic' ? <p className="muted small">{TEMPLATES[s.template].name} keeps black headings for a traditional look; pick another template to see the accent.</p> : null}

      <h3>Font size</h3>
      <div className="row">
        <input
          type="range" min={9.5} max={11.5} step={0.5} value={s.fontSize}
          onChange={(e) => update((d) => void (d.settings.fontSize = Number(e.target.value)))}
          aria-label="Font size"
        />
        <span className="val">{s.fontSize} pt</span>
      </div>
      <p className="muted small">10–11 pt is easiest to read. Go smaller only to fit one page.</p>

      <h3>Section order</h3>
      <ul className="order">
        {s.order.map((k, i) => (
          <li key={k}>
            <span className="order-num">{i + 1}</span>
            <span>{SECTION_TITLES[k]}</span>
            <button className="icon" disabled={i === 0} onClick={() => update((d) => moveIn(d.settings.order, i, -1))} aria-label="Move up"><Icon name="up" size={15} /></button>
            <button className="icon" disabled={i === s.order.length - 1} onClick={() => update((d) => moveIn(d.settings.order, i, 1))} aria-label="Move down"><Icon name="down" size={15} /></button>
          </li>
        ))}
      </ul>
      <p className="muted small">Freshers: put Education and Projects above Experience. Empty sections are hidden automatically.</p>
    </div>
  )
}
