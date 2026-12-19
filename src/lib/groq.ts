/**
 * Groq API client for "Fix with AI".
 *
 * The API key is never committed. It comes from, in order:
 *  1. a key the user pasted in the app (kept in this browser / device only)
 *  2. VITE_GROQ_API_KEY in a local, git-ignored .env.local file (for development)
 */
import type { AtsReport } from './ats.ts'
import { applyAiFix, promptPayload, SYSTEM_PROMPT, type AiFixAnswer } from './aiFix.ts'
import { uid } from './sample.ts'
import type { Resume } from './types.ts'

const KEY_STORE = 'resumeace.groqKey'
const MODEL = 'openai/gpt-oss-120b'

export function getGroqKey(): string {
  try {
    const saved = localStorage.getItem(KEY_STORE)
    if (saved) return saved
  } catch { /* storage blocked */ }
  return (import.meta.env.VITE_GROQ_API_KEY as string | undefined) ?? ''
}

export function setGroqKey(key: string) {
  try {
    if (key.trim()) localStorage.setItem(KEY_STORE, key.trim())
    else localStorage.removeItem(KEY_STORE)
  } catch { /* storage blocked */ }
}

export function hasSavedKey(): boolean {
  try { return !!localStorage.getItem(KEY_STORE) } catch { return false }
}

export async function aiFixResume(r: Resume, jd: string, report: AtsReport): Promise<{ resume: Resume; changes: string[] }> {
  const key = getGroqKey()
  if (!key) throw new Error('Add your Groq API key first.')

  let res: Response
  try {
    res = await fetch('https://api.groq.com/openai/v1/chat/completions', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${key}` },
      body: JSON.stringify({
        model: MODEL,
        temperature: 0.3,
        response_format: { type: 'json_object' },
        messages: [
          { role: 'system', content: SYSTEM_PROMPT },
          { role: 'user', content: promptPayload(r, jd, report) },
        ],
      }),
    })
  } catch {
    throw new Error('Could not reach Groq. Check your internet connection.')
  }

  if (res.status === 401) throw new Error('Groq rejected the API key. Check it and try again.')
  if (res.status === 429) throw new Error('Groq rate limit reached. Wait a minute and try again.')
  if (!res.ok) throw new Error(`Groq error (${res.status}). Try again in a moment.`)

  const data = await res.json()
  const content: string = data?.choices?.[0]?.message?.content ?? ''
  let answer: AiFixAnswer
  try {
    answer = JSON.parse(content)
  } catch {
    throw new Error('The AI reply could not be read. Try again.')
  }
  return applyAiFix(r, answer, uid)
}
