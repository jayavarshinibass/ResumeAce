import { useEffect, useMemo, useRef, useState } from 'react'
import { App as CapApp } from '@capacitor/app'
import { Capacitor } from '@capacitor/core'
import Editor from './components/Editor'
import AtsPanel, { scoreColor } from './components/AtsPanel'
import DesignPanel from './components/DesignPanel'
import TemplatesPanel from './components/TemplatesPanel'
import Preview from './components/Preview'
import { Icon, Logo, type IconName } from './components/icons'
import { Confetti, CountUp, HoldButton } from './components/motion'
import { scoreResume } from './lib/ats'
import { extractText, ImportError } from './lib/extract'
import { parseResumeText } from './lib/parseResume'
import { loadState, safeName, saveFile, saveState } from './lib/files'
import { buildPdf, plainText } from './lib/pdf'
import { aiChat, aiFixResume, getGroqKey } from './lib/groq'
import { atsScan, flyToButton, installSpotlight, slideTabs } from './lib/fx'
import AiChat, { type ChatMessage } from './components/AiChat'
import BackgroundScene from './components/BackgroundScene'
import { emptyResume, SAMPLE_JD, sampleResume } from './lib/sample'
import type { Resume } from './lib/types'

type Tab = 'edit' | 'templates' | 'ats' | 'design' | 'preview'
interface State {
  resume: Resume
  jd: string
}

export default function App() {
  const [state, setState] = useState<State>(() => loadState<State>(() => ({ resume: sampleResume(), jd: '' })))
  const [tab, setTab] = useState<Tab>('edit')
  const [pages, setPages] = useState(1)
  const [busy, setBusy] = useState('')
  const [toast, setToast] = useState('')
  const [toastOut, setToastOut] = useState(false)
  const [done, setDone] = useState(false)
  const [intro, setIntro] = useState(true)
  const [menu, setMenu] = useState(false)
  const fileRef = useRef<HTMLInputElement>(null)
  const resumeRef = useRef<HTMLInputElement>(null)
  const [undo, setUndo] = useState<{ resume: Resume; label: string } | null>(null)
  const [aiChanges, setAiChanges] = useState<string[]>([])
  const [chat, setChat] = useState<ChatMessage[]>([])
  const [chatBusy, setChatBusy] = useState(false)
  const [burst, setBurst] = useState(0) // confetti key: bumps when the score jumps
  const [glow, setGlow] = useState(0) // preview "magic applied" flash after an AI change
  const prevScore = useRef<number | null>(null)
  const menuRef = useRef<HTMLDivElement>(null)
  const r = state.resume

  const update = (fn: (r: Resume) => void) =>
    setState((s) => {
      const next = structuredClone(s.resume)
      fn(next)
      return { ...s, resume: next }
    })
  const setJd = (jd: string) => setState((s) => ({ ...s, jd }))

  const report = useMemo(() => scoreResume(r, state.jd), [r, state.jd])

  // celebrate real wins: a jump of 3+ points, or crossing 90
  // (only when the resume improved, not when the job description was pasted or cleared)
  const prevJd = useRef(state.jd)
  useEffect(() => {
    const prev = prevScore.current
    const jdChanged = prevJd.current !== state.jd
    prevScore.current = report.score
    prevJd.current = state.jd
    if (prev === null || intro || jdChanged) return
    if (report.score - prev >= 3 || (prev < 90 && report.score >= 90)) setBurst((b) => b + 1)
  }, [report.score, state.jd, intro])

  useEffect(() => {
    if (!glow) return
    const t = setTimeout(() => setGlow(0), 1600)
    return () => clearTimeout(t)
  }, [glow])

  useEffect(() => installSpotlight(), [])

  // ATS scanner: when a job description is pasted (or the ATS tab opens with one), sweep the preview
  const prevHasJd = useRef(report.hasJd)
  useEffect(() => {
    const pasted = report.hasJd && !prevHasJd.current
    prevHasJd.current = report.hasJd
    if (tab === 'ats' && report.hasJd && (pasted || !intro)) {
      const t = setTimeout(() => atsScan(report.matched), pasted ? 350 : 600)
      return () => clearTimeout(t)
    }
  }, [report.hasJd, tab])

  // autosave + page count (debounced)
  useEffect(() => {
    const t = setTimeout(() => {
      saveState(state)
      buildPdf(state.resume).then((p) => setPages(p.pages)).catch(() => {})
    }, 400)
    return () => clearTimeout(t)
  }, [state])

  useEffect(() => {
    if (!toast) return
    setToastOut(false)
    const out = setTimeout(() => setToastOut(true), 2600) // play the exit, then unmount
    const gone = setTimeout(() => setToast(''), 2600 + 220)
    return () => { clearTimeout(out); clearTimeout(gone) }
  }, [toast])

  // one-time entrance on first load only (rare moment = room for a little delight)
  useEffect(() => {
    const t = setTimeout(() => setIntro(false), 1200)
    return () => clearTimeout(t)
  }, [])

  // Download button briefly turns into a green "Downloaded" state
  useEffect(() => {
    if (!done) return
    const t = setTimeout(() => setDone(false), 1800)
    return () => clearTimeout(t)
  }, [done])

  // close the More menu on outside click / Escape
  useEffect(() => {
    if (!menu) return
    const onDown = (e: PointerEvent) => { if (!menuRef.current?.contains(e.target as Node)) setMenu(false) }
    const onKey = (e: KeyboardEvent) => { if (e.key === 'Escape') setMenu(false) }
    document.addEventListener('pointerdown', onDown)
    document.addEventListener('keydown', onKey)
    return () => { document.removeEventListener('pointerdown', onDown); document.removeEventListener('keydown', onKey) }
  }, [menu])

  // Android back button: go back to the editor, or exit
  useEffect(() => {
    if (!Capacitor.isNativePlatform()) return
    const sub = CapApp.addListener('backButton', () => {
      setTab((cur) => {
        if (cur === 'edit') CapApp.exitApp()
        return 'edit'
      })
    })
    return () => void sub.then((s) => s.remove())
  }, [])

  const fileBase = safeName(`${r.basics.name || 'My'} Resume`)

  async function run(label: string, fn: () => Promise<void>) {
    setBusy(label)
    try {
      await fn()
    } catch (e) {
      setToast(e instanceof Error ? e.message : 'Something went wrong')
    } finally {
      setBusy('')
    }
  }

  const downloadPdf = () =>
    run('Creating PDF…', async () => {
      flyToButton(document.querySelector<HTMLElement>('.btn.dl'))
      const { bytes } = await buildPdf(r)
      await saveFile(bytes, `${fileBase}.pdf`, 'application/pdf')
      setDone(true)
      setToast('PDF ready')
    })

  async function copyText() {
    try {
      await navigator.clipboard.writeText(plainText(r))
      setToast('Plain-text resume copied. Paste it into job portal forms.')
    } catch {
      await saveFile(plainText(r), `${fileBase}.txt`, 'text/plain')
    }
  }

  function importJson(file: File) {
    file.text().then((txt) => {
      try {
        const data = JSON.parse(txt)
        const resume: Resume = { ...emptyResume(), ...(data.resume ?? data) }
        if (!resume.basics || !Array.isArray(resume.experience)) throw new Error()
        resume.settings = { ...emptyResume().settings, ...resume.settings }
        setState((s) => ({ ...s, resume }))
        setToast('Resume imported')
      } catch {
        setToast('That file is not a ResumeAce backup.')
      }
    })
  }

  /** Read an existing PDF / Word resume and fill the editor with it. */
  const importResume = (file: File) =>
    run('Reading resume…', async () => {
      let text: string
      try {
        text = await extractText(file)
      } catch (e) {
        throw e instanceof ImportError ? e : new Error('Could not read that file. Try a PDF or .docx export of your resume.')
      }
      const { resume, found } = parseResumeText(text)
      // keep the user's chosen design; take the section order from their file
      resume.settings = { ...r.settings, order: resume.settings.order }
      setUndo({ resume: r, label: 'import' })
      setState((s) => ({ ...s, resume }))
      setTab('edit')
      setToast(
        found.length
          ? `Imported ${found.length} sections. Check each one, then open ATS check.`
          : 'Only contact details found. Please fill in the other sections.',
      )
    })

  function undoLast() {
    if (!undo) return
    setState((s) => ({ ...s, resume: undo.resume }))
    setUndo(null)
    setAiChanges([])
    setToast(`${undo.label[0].toUpperCase()}${undo.label.slice(1)} undone`)
  }

  /** Ask Groq to rewrite the resume text so it fixes the ATS problems. */
  const aiFix = () =>
    run('Fixing with AI…', async () => {
      const before = r
      const { resume, changes } = await aiFixResume(before, state.jd, report)
      const after = scoreResume(resume, state.jd).score
      // never make things worse: if the rewrite scores lower, keep the user's version
      if (after < report.score) {
        setToast(`The AI version scored lower (${after} vs ${report.score}), so your resume was kept as it is. Try again.`)
        return
      }
      setUndo({ resume: before, label: 'AI fix' })
      setState((s) => ({ ...s, resume }))
      setAiChanges(changes)
      setGlow((g) => g + 1)
      setToast(`AI fix applied: ATS score ${report.score} → ${after}. Review the changes.`)
    })

  /** Chat: the user asks for one change; apply it (undoable) and show the new score. */
  async function sendChat(text: string) {
    const history = chat.filter((m) => !m.error).map((m) => ({ role: m.role, text: m.text }))
    setChat((c) => [...c, { role: 'user', text }])
    setChatBusy(true)
    try {
      const before = r
      const { reply, resume } = await aiChat(before, state.jd, report, history, text)
      if (resume) {
        setUndo({ resume: before, label: 'AI chat change' })
        setState((s) => ({ ...s, resume }))
        setGlow((g) => g + 1)
        setChat((c) => [...c, { role: 'ai', text: reply, score: [report.score, scoreResume(resume, state.jd).score] }])
      } else {
        setChat((c) => [...c, { role: 'ai', text: reply }])
      }
    } catch (e) {
      setChat((c) => [...c, { role: 'ai', text: e instanceof Error ? e.message : 'Something went wrong', error: true }])
    } finally {
      setChatBusy(false)
    }
  }

  const menuItems: [IconName, string, () => void][] = [
    ['upload', 'Import resume (PDF / Word)', () => resumeRef.current?.click()],
    ...(undo ? [['undo', `Undo ${undo.label}`, undoLast] as [IconName, string, () => void]] : []),
    ['copy', 'Copy as plain text', copyText],
    ['save', 'Download backup (.json)', () => run('Saving…', () => saveFile(JSON.stringify(state, null, 2), `${fileBase}.json`, 'application/json'))],
    ['upload', 'Import backup (.json)', () => fileRef.current?.click()],
    ['sparkle', 'Load example resume', () => { setState((s) => ({ ...s, resume: sampleResume() })); setToast('Example loaded') }],
  ]

  const panel = (t: Tab) => {
    if (t === 'ats') return <AtsPanel report={report} jd={state.jd} setJd={setJd} update={update} loadSampleJd={() => setJd(SAMPLE_JD)} onAiFix={aiFix} aiBusy={busy === 'Fixing with AI…'} aiChanges={aiChanges} canUndoAi={undo?.label === 'AI fix'} onUndoAi={undoLast} burst={burst} onScan={() => atsScan(report.matched)} />
    if (t === 'design') return <DesignPanel r={r} update={update} />
    if (t === 'templates') return <TemplatesPanel r={r} update={update} onCustomize={() => setTab('design')} />
    if (t === 'preview') return <Preview r={r} pages={pages} />
    return <Editor r={r} update={update} onImport={() => resumeRef.current?.click()} />
  }

  const TABS: [Tab, string, IconName][] = [
    ['edit', 'Content', 'edit'],
    ['templates', 'Templates', 'layout'],
    ['ats', 'ATS check', 'target'],
    ['design', 'Design', 'palette'],
    ['preview', 'Preview', 'file'],
  ]
  const active = tab === 'preview' ? 'edit' : tab
  /** Switch tabs with a direction-aware slide (left tab → slides from the left). */
  const goTab = (t: Tab) => {
    const idx = (x: Tab) => TABS.findIndex(([k]) => k === x)
    slideTabs(idx(tab), idx(t), () => setTab(t))
  }

  return (
    <div className={`app ${intro ? 'intro' : ''}`}>
      <BackgroundScene />
      <header className="top">
        <div className="brand">
          <Logo />
          <div className="brand-text">
            <span className="brand-name">ResumeAce</span>
            <span className="brand-sub">ATS resume builder</span>
          </div>
        </div>

        <span className="saved" title="Autosaved in this browser"><Icon name="cloud" size={16} />Saved</span>

        <div className="top-actions">
          <button
            className="score-pill"
            style={{ ['--score' as string]: scoreColor(report.score) }}
            onClick={() => goTab('ats')}
            title="Open ATS check"
          >
            <span className="score-dot" key={report.score} />
            <b><CountUp value={report.score} /></b>
            <span>ATS score</span>
            {burst > 0 && <Confetti key={burst} />}
          </button>
          <div className="menu-wrap" ref={menuRef}>
            <button className="btn ghost icon-btn" onClick={() => setMenu((m) => !m)} aria-expanded={menu} aria-haspopup="menu" aria-label="More actions">
              <Icon name="more" />
            </button>
            {menu && (
              <div className="menu" role="menu" onClick={() => setMenu(false)}>
                {menuItems.map(([icon, label, fn]) => (
                  <button key={label} role="menuitem" onClick={fn}><Icon name={icon} />{label}</button>
                ))}
                <hr />
                <HoldButton
                  className="danger"
                  onConfirm={() => { setState((s) => ({ ...s, resume: emptyResume() })); setMenu(false); setTab('edit'); setToast('Started a blank resume') }}
                >
                  <Icon name="trash" />
                  <span className="hold-text">Hold to start a blank resume</span>
                </HoldButton>
              </div>
            )}
          </div>
          <button className={`btn primary dl ${done ? 'done' : ''}`} onClick={downloadPdf} disabled={!!busy} aria-live="polite">
            <span className="dl-swap" key={busy ? 'busy' : done ? 'done' : 'idle'}>
              {busy ? <span className="spinner" /> : <Icon name={done ? 'check' : 'download'} />}
              <span className="btn-label">{busy || (done ? 'Downloaded' : 'Download PDF')}</span>
            </span>
          </button>
        </div>
      </header>
      <input ref={fileRef} type="file" accept="application/json,.json" hidden onChange={(e) => { const f = e.target.files?.[0]; e.target.value = ''; if (f) importJson(f) }} />
      <input
        ref={resumeRef}
        type="file"
        accept=".pdf,.docx,application/pdf,application/vnd.openxmlformats-officedocument.wordprocessingml.document"
        hidden
        onChange={(e) => { const f = e.target.files?.[0]; e.target.value = ''; if (f) importResume(f) }}
      />

      <main className={`layout tab-${tab}`}>
        <div className="left">
          <nav className="tabs desktop-tabs" role="tablist" style={{ ['--i' as string]: TABS.findIndex(([t]) => t === active), ['--n' as string]: TABS.length - 1 }}>
            <span className="tab-ind" aria-hidden="true" />
            {TABS.slice(0, -1).map(([t, label, icon]) => (
              <button key={t} role="tab" aria-selected={active === t} className={active === t ? 'on' : ''} onClick={() => goTab(t)}>
                <Icon name={icon} size={16} />
                {label}
                {t === 'ats' && <span className="tab-badge" style={{ ['--score' as string]: scoreColor(report.score) }}>{report.score}</span>}
              </button>
            ))}
          </nav>
          <div className="panel" key={active}>{panel(active)}</div>
        </div>
        <aside className={`right ${busy === 'Fixing with AI…' || chatBusy ? 'ai-working' : ''} ${glow ? 'ai-done' : ''}`} aria-label="Live preview">
          <Preview r={r} pages={pages} />
        </aside>
        {tab === 'preview' && <div className="mobile-preview">{panel('preview')}</div>}
      </main>

      <nav className="bottom-nav">
        {TABS.map(([t, label, icon]) => (
          <button key={t} className={tab === t ? 'on' : ''} onClick={() => goTab(t)} aria-current={tab === t ? 'page' : undefined}>
            <span className="bn-icon">
              <Icon name={icon} size={22} />
              {t === 'ats' && <span className="bn-score" style={{ ['--score' as string]: scoreColor(report.score) }}>{report.score}</span>}
            </span>
            {label}
          </button>
        ))}
      </nav>
      <AiChat
        messages={chat}
        busy={chatBusy}
        canUndo={undo?.label === 'AI chat change'}
        score={report.score}
        hasKey={!!getGroqKey()}
        onSend={sendChat}
        onUndo={undoLast}
        onClear={() => setChat([])}
        onSetupKey={() => setTab('ats')}
      />
      {toast && <div className={`toast ${toastOut ? 'out' : ''}`} role="status" key={toast}>{toast}</div>}
    </div>
  )
}
