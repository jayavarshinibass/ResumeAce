import { useState } from 'react'
import type { AtsReport } from '../lib/ats'
import { getGroqKey, hasBuiltInKey, hasSavedKey, setGroqKey } from '../lib/groq'
import { uid } from '../lib/sample'
import type { Resume } from '../lib/types'
import { Icon } from './icons'
import { Confetti, CountUp } from './motion'

export function scoreColor(s: number) {
  return s >= 85 ? 'var(--good)' : s >= 65 ? 'var(--warn)' : 'var(--bad)'
}

export function ScoreRing({ score, size = 120 }: { score: number; size?: number }) {
  const r = 52
  const c = 2 * Math.PI * r
  return (
    <svg width={size} height={size} viewBox="0 0 120 120" role="img" aria-label={`ATS score ${score} out of 100`} className={`ring ${score >= 90 ? 'excellent' : ''}`}>
      <circle cx="60" cy="60" r={r} fill="none" stroke="var(--line)" strokeWidth="10" />
      <circle
        className="ring-arc" cx="60" cy="60" r={r} fill="none" stroke={scoreColor(score)} strokeWidth="10" strokeLinecap="round"
        strokeDasharray={c} strokeDashoffset={c * (1 - score / 100)} transform="rotate(-90 60 60)"
        style={{ ['--c' as string]: c }}
      />
      <text x="60" y="64" textAnchor="middle" fontSize="32" fontWeight="800" fill="var(--ink)"><CountUp value={score} start={0} ms={900} /></text>
      <text x="60" y="84" textAnchor="middle" fontSize="11" fill="var(--muted)">out of 100</text>
    </svg>
  )
}

const ICON = { good: '✓', warn: '!', bad: '✕' }

export default function AtsPanel(props: {
  report: AtsReport
  jd: string
  setJd: (v: string) => void
  update: (fn: (r: Resume) => void) => void
  loadSampleJd: () => void
  onAiFix: () => void
  aiBusy: boolean
  aiChanges: string[]
  canUndoAi: boolean
  onUndoAi: () => void
  burst: number
  onScan: () => void
}) {
  const { report } = props
  const [hasKey, setHasKey] = useState(() => !!getGroqKey())
  const [editKey, setEditKey] = useState(false)
  const [keyDraft, setKeyDraft] = useState('')

  function saveKey() {
    setGroqKey(keyDraft)
    setKeyDraft('')
    setEditKey(false)
    setHasKey(!!getGroqKey())
  }
  const verdict =
    report.score >= 90 ? 'Excellent. Ready to apply.' : report.score >= 80 ? 'Strong. A few fixes will push it past 90.' : report.score >= 65 ? 'Good start. Fix the red and orange items below.' : 'Needs work. Start with the red items.'

  function addSkill(term: string) {
    props.update((d) => {
      let g = d.skills.find((s) => s.category === 'Additional Skills')
      if (!g) {
        g = { id: uid(), category: 'Additional Skills', items: '' }
        d.skills.push(g)
      }
      const name = term.replace(/\b\w/g, (c) => c.toUpperCase())
      g.items = g.items.trim() ? `${g.items}, ${name}` : name
    })
  }

  return (
    <div className="ats">
      <div className="score-card">
        <span className="ring-wrap">
          <ScoreRing score={report.score} />
          {props.burst > 0 && <Confetti key={props.burst} count={30} />}
        </span>
        <div>
          <h2>{report.hasJd ? 'ATS match score' : 'ATS readiness score'}</h2>
          <p>{verdict}</p>
          <p className="muted small">
            {report.stats.words} words · {report.stats.bullets} bullets · {report.stats.withNumber} with numbers
          </p>
        </div>
      </div>

      <label className="field wide jd">
        <span>Paste the job description to check keyword match</span>
        <textarea
          rows={6}
          value={props.jd}
          onChange={(e) => props.setJd(e.target.value)}
          placeholder="Copy the full job post from Naukri, LinkedIn, Indeed or the company site and paste it here…"
        />
        <span className="row">
          {!props.jd && (
            <button className="link" onClick={props.loadSampleJd}>Try a sample job description</button>
          )}
          {props.jd && <button className="link" onClick={() => props.setJd('')}>Clear</button>}
        </span>
      </label>

      <div className={`ai-fix ${props.aiBusy ? 'aura' : ''}`}>
        <div className="ai-head">
          <span className="ai-badge"><Icon name="sparkle" size={18} /></span>
          <div>
            <h3>Fix with AI</h3>
            <p className="muted small">
              Groq AI rewrites your summary, bullets and skills to fix the items below{report.hasJd ? ' and match this job' : ''}. Your names, companies and dates stay as they are.
            </p>
          </div>
        </div>

        {hasKey && !editKey ? (
          <div className="row ai-actions">
            <button className={`btn primary magic ${props.aiBusy ? 'busy' : ''}`} onClick={props.onAiFix} disabled={props.aiBusy}>
              {props.aiBusy ? <span className="spinner" /> : <Icon name="sparkle" />}
              {props.aiBusy ? 'Fixing…' : 'Fix my resume with AI'}
            </button>
            {props.canUndoAi && !props.aiBusy && (
              <button className="btn" onClick={props.onUndoAi}><Icon name="undo" />Undo AI fix</button>
            )}
            {!hasBuiltInKey && <button className="link" onClick={() => setEditKey(true)}>Change API key</button>}
          </div>
        ) : (
          <form className="ai-key" onSubmit={(e) => { e.preventDefault(); saveKey() }}>
            <input
              type="password"
              autoComplete="off"
              value={keyDraft}
              onChange={(e) => setKeyDraft(e.target.value)}
              placeholder="Paste your Groq API key (gsk_…)"
              aria-label="Groq API key"
            />
            <button className="btn primary" type="submit" disabled={!keyDraft.trim()}>Save key</button>
            {hasSavedKey() && <button className="link" type="button" onClick={() => { setGroqKey(''); setEditKey(false); setHasKey(!!getGroqKey()) }}>Remove saved key</button>}
            {hasKey && <button className="link" type="button" onClick={() => setEditKey(false)}>Cancel</button>}
            <span className="muted small">
              Get a free key at console.groq.com/keys. It is stored only on this device.
            </span>
          </form>
        )}

        {props.aiChanges.length > 0 && (
          <div className="ai-changes">
            <strong>What the AI changed</strong>
            <ul className="tips">
              {props.aiChanges.map((c, i) => <li key={i} className="good"><span className="ti">✓</span>{c}</li>)}
            </ul>
            <p className="muted small">Check every line in the Content tab. Replace any <b>[X]</b> placeholder with your real number.</p>
          </div>
        )}
      </div>

      {report.hasJd && (
        <div className="kw">
          <h3>Keywords from this job</h3>
          <div className="chips">
            {report.matched.map((k, i) => (
              <span key={k} className="chip ok" style={{ ['--i' as string]: i }}>✓ {k}</span>
            ))}
            {report.missing.map((k, i) => (
              <button key={k} className="chip miss" style={{ ['--i' as string]: report.matched.length + i }} onClick={() => addSkill(k)} title="Add to skills">
                + {k}
              </button>
            ))}
          </div>
          {report.matched.length > 0 && (
            <button className="link scan-link" onClick={props.onScan}><Icon name="target" size={15} />Show matches on my resume</button>
          )}
          {report.missing.length > 0 && (
            <p className="muted small">
              Tap a missing keyword to add it to your skills, <b>only if you really have that skill</b>. Better still, mention it inside an experience bullet.
            </p>
          )}
        </div>
      )}

      <div className="cats">
        {report.categories.map((c) => (
          <div key={c.id} className="cat">
            <div className="cat-head">
              <strong>{c.label}</strong>
              <span>{c.score}/{c.max}</span>
            </div>
            <div className="bar"><i style={{ ['--p' as string]: c.score / c.max, background: scoreColor((c.score / c.max) * 100) }} /></div>
            <ul className="tips">
              {c.tips.map((t, i) => (
                <li key={i} className={t.level}><span className="ti">{ICON[t.level]}</span>{t.text}</li>
              ))}
            </ul>
          </div>
        ))}
        <div className="cat">
          <div className="cat-head"><strong>Format & parsing</strong><span>✓</span></div>
          <ul className="tips">
            <li className="good"><span className="ti">✓</span>Single column, standard section headings, real selectable text. All templates here are built to be read by ATS software.</li>
          </ul>
        </div>
      </div>
      <p className="muted small note">
        Every company's ATS ranks a little differently, so no tool can promise an exact score. This checker scores the things they all look for.
      </p>
    </div>
  )
}
