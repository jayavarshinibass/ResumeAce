import { useCallback, useEffect, useRef, useState } from 'react'
import { scoreColor } from './AtsPanel'
import { Icon } from './icons'

export interface ChatMessage {
  role: 'user' | 'ai'
  text: string
  /** ATS score before → after, when this reply changed the resume */
  score?: [number, number]
  error?: boolean
}

/** Reveals an AI reply word by word, like it is being typed (about 1s whatever the length). */
function Typewriter({ text, onTick }: { text: string; onTick: () => void }) {
  const words = text.split(/(\s+)/)
  const reduced = typeof matchMedia !== 'undefined' && matchMedia('(prefers-reduced-motion: reduce)').matches
  const [n, setN] = useState(reduced ? words.length : 0)
  useEffect(() => {
    if (n >= words.length) return
    const per = Math.max(1, Math.ceil(words.length / 45))
    const t = setTimeout(() => { setN((x) => Math.min(words.length, x + per)); onTick() }, 22)
    return () => clearTimeout(t)
  }, [n, words.length, onTick])
  const typing = n < words.length
  return <p aria-label={text}>{words.slice(0, n).join('')}{typing && <span className="caret" aria-hidden="true" />}</p>
}

const SUGGESTIONS = [
  'Make my summary stronger for ATS',
  'Add numbers and results to my bullets',
  'Which keywords am I missing?',
  'Shorten bullets that are too long',
  'What should I fix first?',
]

/** Floating AI assistant: a round button in the bottom-right that opens a chat panel. */
export default function AiChat(props: {
  messages: ChatMessage[]
  busy: boolean
  canUndo: boolean
  score: number
  hasKey: boolean
  onSend: (text: string) => void
  onUndo: () => void
  onClear: () => void
  onSetupKey: () => void
}) {
  const [open, setOpen] = useState(false)
  const [text, setText] = useState('')
  const [seen, setSeen] = useState(props.messages.length)
  const [typedFrom] = useState(props.messages.length) // replies from before this mount show instantly
  const scrollDown = useCallback(() => { const el = listRef.current; if (el) el.scrollTop = el.scrollHeight }, [])
  const listRef = useRef<HTMLDivElement>(null)
  const inputRef = useRef<HTMLTextAreaElement>(null)
  const fabRef = useRef<HTMLButtonElement>(null)
  const lastChange = props.messages.findLastIndex((m) => m.score)
  const unread = !open && props.messages.length > seen && props.messages.at(-1)?.role === 'ai'

  // keep the newest message in view
  useEffect(() => {
    const el = listRef.current
    if (el) el.scrollTop = el.scrollHeight
  }, [props.messages.length, props.busy, open])

  // focus the input on open; Escape closes and returns focus to the button
  useEffect(() => {
    if (!open) return
    const t = setTimeout(() => inputRef.current?.focus(), 60)
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') { setOpen(false); fabRef.current?.focus() }
    }
    document.addEventListener('keydown', onKey)
    return () => { clearTimeout(t); document.removeEventListener('keydown', onKey) }
  }, [open])

  function toggle() {
    setOpen((o) => !o)
    setSeen(props.messages.length)
  }

  function send(t = text) {
    if (!t.trim() || props.busy) return
    props.onSend(t.trim())
    setText('')
    setSeen(props.messages.length + 2)
  }

  return (
    <>
      <section className={`chat-panel ${open ? 'open' : ''} ${props.busy ? 'aura' : ''}`} role="dialog" aria-label="AI resume assistant" aria-hidden={!open} inert={!open}>
        <header className="chat-top">
          <span className="chat-avatar"><Icon name="sparkle" size={18} /></span>
          <div className="chat-title">
            <strong>AI resume assistant</strong>
            <span>Powered by Groq</span>
          </div>
          <span className="chat-score" style={{ ['--score' as string]: scoreColor(props.score) }} title="Current ATS score">{props.score}</span>
          {props.messages.length > 0 && !props.busy && (
            <button className="btn ghost icon-btn" onClick={props.onClear} aria-label="Clear chat" title="Clear chat"><Icon name="trash" size={17} /></button>
          )}
          <button className="btn ghost icon-btn" onClick={toggle} aria-label="Close chat"><Icon name="x" size={18} /></button>
        </header>

        <div className="chat-body" ref={listRef} aria-live="polite">
          {!props.hasKey ? (
            <div className="chat-empty">
              <p>The AI assistant needs a Groq API key.</p>
              <button className="btn primary" onClick={() => { setOpen(false); props.onSetupKey() }}>Add key in ATS check</button>
            </div>
          ) : props.messages.length === 0 ? (
            <div className="chat-empty">
              <span className="chat-hello"><Icon name="sparkle" size={26} /></span>
              <p><b>Hi! Tell me what to change.</b><br />I'll edit just that part of your resume and show your new ATS score.</p>
              <div className="chat-suggest">
                {SUGGESTIONS.map((s, i) => (
                  <button key={s} className="chip suggest" style={{ ['--d' as string]: `${i * 40}ms` }} onClick={() => send(s)}>{s}</button>
                ))}
              </div>
            </div>
          ) : (
            props.messages.map((m, i) => (
              <div key={i} className={`msg ${m.role} ${m.error ? 'err' : ''}`}>
                {m.role === 'ai' && !m.error && i >= typedFrom ? <Typewriter text={m.text} onTick={scrollDown} /> : <p>{m.text}</p>}
                {m.score && (
                  <div className="msg-meta">
                    <span className={m.score[1] >= m.score[0] ? 'up' : 'down'}>ATS {m.score[0]} → {m.score[1]}</span>
                    {i === lastChange && props.canUndo && (
                      <button className="link" onClick={props.onUndo}><Icon name="undo" size={14} />Undo</button>
                    )}
                  </div>
                )}
              </div>
            ))
          )}
          {props.busy && <div className="msg ai typing" aria-label="AI is typing"><span /><span /><span /></div>}
        </div>

        {props.hasKey && (
          <form className="chat-input" onSubmit={(e) => { e.preventDefault(); send() }}>
            <textarea
              ref={inputRef}
              rows={1}
              value={text}
              onChange={(e) => setText(e.target.value)}
              onKeyDown={(e) => { if (e.key === 'Enter' && !e.shiftKey) { e.preventDefault(); send() } }}
              placeholder='e.g. "Add Docker to my skills"'
              aria-label="Message to AI"
            />
            <button className="chat-send" type="submit" disabled={!text.trim() || props.busy} aria-label="Send">
              {props.busy ? <span className="spinner" /> : <Icon name="send" size={18} />}
            </button>
          </form>
        )}
      </section>

      <button
        ref={fabRef}
        className={`chat-fab ${open ? 'open' : ''} ${props.busy ? 'busy' : ''}`}
        onClick={toggle}
        aria-label={open ? 'Close AI assistant' : 'Open AI assistant'}
        aria-expanded={open}
        title="AI resume assistant"
      >
        <span className="fab-icon fab-spark"><Icon name="sparkle" size={24} /></span>
        <span className="fab-icon fab-x"><Icon name="x" size={22} /></span>
        {unread && <span className="fab-dot" aria-label="New reply" />}
      </button>
    </>
  )
}
