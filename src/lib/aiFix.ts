/**
 * AI resume fixer: the prompt we send and the safe merge of what comes back.
 *
 * The model may only rewrite text (summary, bullets, skills, achievements).
 * Names, companies, dates, education and contact details are never taken from
 * its answer, so it cannot invent an employer or change a date. Pure
 * functions, no browser APIs, unit tested.
 */
import type { AtsReport } from './ats.ts'
import type { Resume } from './types.ts'

export interface AiFixAnswer {
  summary?: unknown
  experience?: unknown
  projects?: unknown
  skills?: unknown
  achievements?: unknown
  changes?: unknown
}

export const SYSTEM_PROMPT = `You are an expert resume writer who optimises resumes for Applicant Tracking Systems (ATS).
You receive a resume as JSON, an optional job description and a list of ATS problems.
Rewrite the resume text to fix those problems. Rules:
- Never invent employers, job titles, dates, degrees, certifications, metrics or skills the person does not show. Only rephrase and strengthen what is there.
- NEVER output placeholders such as [X], [N], XX or "X%". Keep every number that is already in the resume. Where there is no number, write a concrete qualitative result instead (scope, users, modules, outcome). Do not make numbers up.
- If the resume already contains placeholders like [X], rewrite that phrase without the placeholder.
- Always write numbers as digits, never as words: "15+ components", "30%", "50,000 users", "from 62 to 91". ATS software looks for digits.
- Every bullet starts with a strong past-tense action verb (Built, Led, Improved, Designed...), 8-32 words, no "I", "me", "my", no weak phrases like "responsible for" or "worked on".
- Work the job description's missing keywords into bullets, the summary or skills ONLY where the existing resume shows the person has that skill.
- Summary: 2-4 lines, 25-70 words: role, years of experience, top skills, one strength.
- Keep the same number of experience and project entries and their ids. Keep roughly the same number of bullets.
Reply with ONLY a JSON object of this shape:
{"summary": string, "experience": [{"id": string, "bullets": string[]}], "projects": [{"id": string, "bullets": string[]}], "skills": [{"category": string, "items": string[]}], "achievements": string[], "changes": string[]}
"changes" is 3-8 short sentences telling the person what you improved.`

/** The part of the resume the model sees: text only, no contact details or design. */
export function promptPayload(r: Resume, jd: string, report: AtsReport): string {
  const resume = {
    title: r.basics.title,
    summary: r.summary,
    experience: r.experience.map((e) => ({ id: e.id, role: e.role, company: e.company, start: e.start, end: e.end, bullets: splitLines(e.bullets) })),
    projects: r.projects.map((p) => ({ id: p.id, name: p.name, tech: p.tech, bullets: splitLines(p.bullets) })),
    skills: r.skills.map((s) => ({ category: s.category, items: s.items.split(',').map((x) => x.trim()).filter(Boolean) })),
    education: r.education.map((e) => ({ degree: e.degree, school: e.school })),
    certifications: r.certifications.map((c) => c.name),
    achievements: splitLines(r.achievements),
  }
  const problems = report.categories.flatMap((c) => c.tips.filter((t) => t.level !== 'good').map((t) => `${c.label}: ${t.text}`))
  return [
    `RESUME:\n${JSON.stringify(resume)}`,
    jd.trim() ? `JOB DESCRIPTION:\n${jd.trim().slice(0, 6000)}` : 'JOB DESCRIPTION: (none given, optimise for general ATS readiness)',
    report.missing.length ? `MISSING JOB KEYWORDS: ${report.missing.join(', ')}` : '',
    `ATS PROBLEMS (current score ${report.score}/100):\n${problems.length ? problems.map((p) => `- ${p}`).join('\n') : '- none major, polish wording'}`,
  ].filter(Boolean).join('\n\n')
}

function splitLines(s: string): string[] {
  return s.split('\n').map((l) => l.replace(/^[\s•\-*·▪●]+/, '').trim()).filter(Boolean)
}

const str = (v: unknown): string | null => (typeof v === 'string' && v.trim() ? v.trim() : null)
const strList = (v: unknown): string[] | null => {
  if (typeof v === 'string') return splitLines(v)
  if (!Array.isArray(v)) return null
  const out = v.map((x) => (typeof x === 'string' ? x.replace(/^[\s•\-*·▪●]+/, '').trim() : '')).filter(Boolean)
  return out.length ? out : null
}

/** Merge the model's answer into a copy of the resume. Bad or missing parts are ignored. */
export function applyAiFix(r: Resume, answer: AiFixAnswer, uid: () => string): { resume: Resume; changes: string[] } {
  const next = structuredClone(r)

  const summary = str(answer.summary)
  if (summary) next.summary = summary

  const byId = (list: unknown) =>
    new Map(
      (Array.isArray(list) ? list : [])
        .filter((x): x is { id: unknown; bullets: unknown } => !!x && typeof x === 'object')
        .map((x) => [String(x.id), strList(x.bullets)] as const),
    )
  const exp = byId(answer.experience)
  for (const e of next.experience) {
    const b = exp.get(e.id)
    if (b) e.bullets = b.join('\n')
  }
  const proj = byId(answer.projects)
  for (const p of next.projects) {
    const b = proj.get(p.id)
    if (b) p.bullets = b.join('\n')
  }

  if (Array.isArray(answer.skills)) {
    const groups = answer.skills
      .filter((g): g is { category: unknown; items: unknown } => !!g && typeof g === 'object')
      .map((g) => {
        const items = Array.isArray(g.items) ? g.items.filter((x): x is string => typeof x === 'string' && !!x.trim()).map((x) => x.trim()) : typeof g.items === 'string' ? g.items.split(',').map((x) => x.trim()).filter(Boolean) : []
        return { category: str(g.category) ?? 'Skills', items }
      })
      .filter((g) => g.items.length)
    if (groups.length) {
      next.skills = groups.map((g) => ({
        id: r.skills.find((s) => s.category.toLowerCase() === g.category.toLowerCase())?.id ?? uid(),
        category: g.category,
        items: [...new Set(g.items)].join(', '),
      }))
    }
  }

  const ach = strList(answer.achievements)
  if (ach && r.achievements.trim()) next.achievements = ach.join('\n')

  const changes = strList(answer.changes) ?? []
  return { resume: next, changes }
}

/* ---------- chat: the user asks for one change at a time ---------- */

export const CHAT_SYSTEM_PROMPT = `You are an expert resume writer chatting with a job seeker inside a resume builder. You help them raise their ATS score.
Each message gives you their current resume as JSON, the job description (if any), the ATS problems, and their request.
Do exactly what they ask, and only that. Rules:
- Never invent employers, job titles, dates, degrees, certifications, metrics or skills they do not show. If they ask you to add a skill or number, use what they tell you in the chat.
- Never output placeholders such as [X], [N], XX or "X%". If a number is needed and unknown, ask them for it instead of changing anything.
- Always write numbers as digits, never as words ("30%", "15+", "50,000 users").
- Bullets start with a strong action verb, 8-32 words, no "I", "me", "my", no weak phrases like "responsible for" or "worked on".
- If the request is a question or advice ("why is my score low?", "what should I fix first?"), answer it and do not change the resume.
- You can only change: summary, experience bullets, project bullets, skills and achievements. If they ask to change a name, company, date, education or contact details, tell them to edit it in the Content tab.
Reply with ONLY a JSON object:
{"reply": string, "update": {"summary"?: string, "experience"?: [{"id": string, "bullets": string[]}], "projects"?: [{"id": string, "bullets": string[]}], "skills"?: [{"category": string, "items": string[]}], "achievements"?: string[]}}
- "reply": 1-4 short, friendly sentences: what you changed and why it helps ATS, or your answer. Plain text, no markdown.
- "update": include ONLY the parts you changed. For an experience or project, give ALL of its bullets (the full new list). For skills, give the FULL new skills list (every group). Use {} if nothing changes.`

export interface ChatTurn {
  role: 'user' | 'ai'
  text: string
}

/** The user message for one chat turn: fresh resume context + recent history + the request. */
export function chatPayload(r: Resume, jd: string, report: AtsReport, history: ChatTurn[], request: string): string {
  const recent = history.slice(-8).map((t) => `${t.role === 'user' ? 'User' : 'You'}: ${t.text}`).join('\n')
  return [promptPayload(r, jd, report), recent ? `EARLIER IN THIS CHAT:\n${recent}` : '', `REQUEST:\n${request.trim()}`].filter(Boolean).join('\n\n')
}

/** Parse a chat reply. Returns the text and the resume with any update applied (null if nothing changed). */
export function applyChatAnswer(r: Resume, raw: unknown, uid: () => string): { reply: string; resume: Resume | null } {
  const obj = raw && typeof raw === 'object' ? (raw as { reply?: unknown; update?: unknown }) : {}
  const reply = str(obj.reply) ?? 'Done.'
  const update = obj.update && typeof obj.update === 'object' ? (obj.update as AiFixAnswer) : {}
  const { resume } = applyAiFix(r, { ...update, changes: undefined }, uid)
  return { reply, resume: JSON.stringify(resume) === JSON.stringify(r) ? null : resume }
}
