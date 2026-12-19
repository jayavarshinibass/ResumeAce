import { useEffect, useRef, useState } from 'react'
import { Icon } from './icons'

export interface ChatMessage {
  role: 'user' | 'ai'
  text: string
  /** ATS score before → after, when this reply changed the resume */
  score?: [number, number]
  error?: boolean
}

const SUGGESTIONS = [
  'Make my summary stronger for ATS',
  'Add numbers and results to my bullets',
  'Which keywords am I missing?',
  'Shorten bullets that are too long',
  'What should I fix first?',
]

export default function AiChat(props: {
  messages: ChatMessage[]
  busy: boolean
  canUndo: boolean
  onSend: (text: string) => void
  onUndo: () => void
  onClear: () => void
}) {
  const [text, setText] = useState('')
  const listRef = useRef<HTMLDivElement>(null)
  const lastChange = props.messages.findLastIndex((m) => m.score)

  useEffect(() => {
    const el = listRef.current
    if (el) el.scrollTop = el.scrollHeight
  }, [props.messages.length, props.busy])

  function send(t = text) {
    if (!t.trim() || props.busy) return
    props.onSend(t.trim())
    setText('')
  }

  return (
    <div className="ai-chat">
      <div className="ai-head">
        <span className="ai-badge"><Icon name="edit" size={18} /></span>
        <div>
          <h3>Ask AI to change something</h3>
          <p className="muted small">Tell it what to fix in your own words. It changes only that and shows the new ATS score.</p>
        </div>
        {props.messages.length > 0 && !props.busy && (
          <button className="link chat-clear" onClick={props.onClear}>Clear chat</button>
        )}
      </div>

      {props.messages.length > 0 && (
        <div className="chat-list" ref={listRef} aria-live="polite">
          {props.messages.map((m, i) => (
            <div key={i} className={`msg ${m.role} ${m.error ? 'err' : ''}`}>
              <p>{m.text}</p>
              {m.score && (
                <div className="msg-meta">
                  <span className={m.score[1] >= m.score[0] ? 'up' : 'down'}>ATS {m.score[0]} → {m.score[1]}</span>
                  {i === lastChange && props.canUndo && (
                    <button className="link" onClick={props.onUndo}><Icon name="undo" size={14} />Undo</button>
                  )}
                </div>
              )}
            </div>
          ))}
          {props.busy && <div className="msg ai typing"><span /><span /><span /></div>}
        </div>
      )}

      {props.messages.length === 0 && (
        <div className="chips">
          {SUGGESTIONS.map((s) => (
            <button key={s} className="chip suggest" onClick={() => send(s)} disabled={props.busy}>{s}</button>
          ))}
        </div>
      )}

      <form className="chat-input" onSubmit={(e) => { e.preventDefault(); send() }}>
        <textarea
          rows={1}
          value={text}
          onChange={(e) => setText(e.target.value)}
          onKeyDown={(e) => { if (e.key === 'Enter' && !e.shiftKey) { e.preventDefault(); send() } }}
          placeholder='e.g. "Add Docker to my skills" or "Rewrite my 2nd bullet with 40% faster load time"'
          aria-label="Message to AI"
        />
        <button className="btn primary" type="submit" disabled={!text.trim() || props.busy} aria-label="Send">
          {props.busy ? <span className="spinner" /> : <Icon name="sparkle" />}
          <span className="btn-label">Send</span>
        </button>
      </form>
    </div>
  )
}
