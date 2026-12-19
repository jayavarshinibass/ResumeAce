/**
 * ATS readiness scoring.
 *
 * There is no single "official" ATS score: every ATS (Workday, Taleo,
 * Greenhouse, Naukri RMS...) parses and ranks differently. This engine scores
 * the things all of them reward: matching the job's keywords, standard
 * sections, parseable contact details, strong measurable bullets and a sensible
 * length. Pure functions, no browser APIs, unit tested.
 */
import type { Resume } from './types'

/* ---------- vocab ---------- */

export const SKILLS = [
  // languages
  'javascript', 'typescript', 'python', 'java', 'c++', 'c#', 'golang', 'rust', 'kotlin', 'swift', 'php', 'ruby', 'scala', 'dart', 'sql', 'html', 'css', 'sass', 'bash',
  // frontend
  'react', 'react native', 'redux', 'next.js', 'angular', 'vue', 'svelte', 'tailwind', 'bootstrap', 'jquery', 'webpack', 'vite', 'flutter', 'responsive design', 'accessibility', 'wcag', 'ui/ux', 'figma',
  // backend
  'node.js', 'express', 'django', 'flask', 'fastapi', 'spring', 'spring boot', '.net', 'asp.net', 'laravel', 'graphql', 'rest apis', 'microservices', 'grpc', 'websockets',
  // data
  'mysql', 'postgresql', 'mongodb', 'redis', 'oracle', 'sql server', 'elasticsearch', 'firebase', 'dynamodb', 'kafka', 'spark', 'hadoop', 'pandas', 'numpy', 'power bi', 'tableau', 'excel', 'etl', 'data analysis', 'machine learning', 'deep learning', 'nlp', 'tensorflow', 'pytorch', 'scikit-learn', 'llm', 'generative ai',
  // cloud/devops
  'aws', 'azure', 'gcp', 'docker', 'kubernetes', 'terraform', 'jenkins', 'ci/cd', 'github actions', 'linux', 'nginx', 'serverless', 'lambda', 'devops', 'monitoring',
  // testing/process
  'jest', 'cypress', 'selenium', 'playwright', 'junit', 'unit testing', 'integration testing', 'test automation', 'tdd', 'agile', 'scrum', 'kanban', 'jira', 'git', 'github', 'code review', 'debugging', 'performance optimization', 'system design', 'oop', 'data structures', 'algorithms', 'security', 'oauth', 'jwt',
  // business / general
  'project management', 'stakeholder management', 'communication', 'leadership', 'problem solving', 'sales', 'marketing', 'seo', 'digital marketing', 'content writing', 'customer service', 'crm', 'salesforce', 'sap', 'tally', 'gst', 'accounting', 'financial analysis', 'recruitment', 'payroll', 'operations', 'supply chain', 'autocad', 'solidworks', 'embedded systems', 'iot', 'android', 'ios', 'mobile development', 'web development', 'frontend', 'backend', 'full stack',
]

const ALIASES: Record<string, string> = {
  'nodejs': 'node.js', 'node js': 'node.js', 'reactjs': 'react', 'react.js': 'react', 'nextjs': 'next.js',
  'vuejs': 'vue', 'vue.js': 'vue', 'angularjs': 'angular', 'k8s': 'kubernetes', 'postgres': 'postgresql',
  'restful': 'rest apis', 'rest api': 'rest apis', 'restful apis': 'rest apis', 'ci cd': 'ci/cd', 'cicd': 'ci/cd',
  'go lang': 'golang', 'microsoft excel': 'excel', 'ms excel': 'excel', 'ml': 'machine learning', 'ai/ml': 'machine learning', 'js': 'javascript', 'ts': 'typescript',
}

export const ACTION_VERBS = new Set(
  `achieved accelerated added analyzed architected automated boosted built championed coached collaborated completed conducted configured consolidated created cut debugged decreased delivered deployed designed developed directed drove eliminated enabled engineered enhanced established executed expanded facilitated generated grew guided handled identified implemented improved increased initiated integrated introduced launched led maintained managed mentored migrated modernized monitored negotiated optimized orchestrated organized owned partnered piloted planned presented prioritized produced published raised rebuilt redesigned reduced refactored resolved restructured revamped saved scaled secured shipped simplified spearheaded standardized streamlined strengthened supported tested trained transformed tripled troubleshot unified upgraded validated won wrote doubled earned exceeded fixed authored audited coordinated defined drafted evaluated forecasted founded hired influenced instituted investigated leveraged lowered mapped measured modeled converted crafted customized documented recruited researched reviewed scheduled served solved structured surpassed translated`.split(/\s+/),
)

// present-tense forms of irregular verbs, for current roles ("Lead", "Build")
const IRREGULAR: Record<string, string> = {
  build: 'built', lead: 'led', write: 'wrote', drive: 'drove', win: 'won', cut: 'cut', grow: 'grew', make: 'built',
  run: 'managed', teach: 'trained', hold: 'owned', set: 'established', give: 'presented', take: 'owned', sell: 'negotiated',
}

/** True for an action verb in past tense ("Built") or present tense / 3rd person ("Build", "Builds", "Develop"). */
export function isActionVerb(word: string): boolean {
  const w = word.toLowerCase()
  if (!w) return false
  if (ACTION_VERBS.has(w)) return true
  const bases = [w]
  if (w.endsWith('ies')) bases.push(w.slice(0, -3) + 'y')
  else if (w.endsWith('es')) bases.push(w.slice(0, -2), w.slice(0, -1))
  else if (w.endsWith('s')) bases.push(w.slice(0, -1))
  return bases.some((b) =>
    (IRREGULAR[b] && ACTION_VERBS.has(IRREGULAR[b])) ||
    ACTION_VERBS.has(b + 'ed') || ACTION_VERBS.has(b + 'd') ||
    (b.endsWith('y') && ACTION_VERBS.has(b.slice(0, -1) + 'ied')) ||
    ACTION_VERBS.has(b + b.slice(-1) + 'ed'),
  )
}

/** Placeholders like [X], [X]%, [N] left behind for the user to fill in. */
export const PLACEHOLDER_RE = /\[(?:x|n|#|\d*x|number|value)\]/i

export const WEAK_PHRASES = [
  'responsible for', 'worked on', 'helped with', 'helped in', 'assisted in', 'involved in', 'duties included',
  'tasks included', 'various', 'etc', 'hard working', 'hardworking', 'team player', 'go-getter', 'think outside the box',
]

const STOP = new Set(
  `a an the and or but if of to in on for with at by from as is are was were be been being this that these those it its we you your our they their he she his her them us i me my will would should can could may might must shall do does did done have has had having not no nor so than too very just also into about over under within across per via etc
  looking seeking candidate candidates role position job team teams work working experience experienced years year strong good excellent ability able skills skill knowledge understanding required requirements responsibilities responsible preferred plus nice have must including include includes using use used new well other others etc based join company opportunity apply ideal minimum least day days help make build building related relevant similar such like who what which where when how why one two three four five six all any each more most within environment`.split(/\s+/),
)

/* ---------- text helpers ---------- */

export function normalize(text: string): string {
  let t = ` ${text.toLowerCase().replace(/[‘’]/g, "'").replace(/[–—]/g, '-')} `
  for (const [from, to] of Object.entries(ALIASES)) {
    t = t.replace(new RegExp(`(?<![a-z0-9+#.])${escapeRe(from)}(?![a-z0-9+#])`, 'g'), to)
  }
  return t
}

function escapeRe(s: string) {
  return s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')
}

/** Whole-word match that also accepts a plural ("code review" ~ "code reviews"). */
function termRe(term: string, flags = '') {
  return new RegExp(`(?<![a-z0-9+#.])${escapeRe(term)}(?:s|es)?(?![a-z0-9+#]|\\.[a-z0-9])`, flags)
}

export function containsTerm(normText: string, term: string): boolean {
  return termRe(term).test(normText)
}

export function lines(s: string): string[] {
  return s
    .split('\n')
    .map((l) => l.replace(/^[\s•\-*·▪●]+/, '').trim())
    .filter(Boolean)
}

export function resumeText(r: Resume): string {
  const b = r.basics
  return [
    b.name, b.title, b.location,
    r.summary,
    ...r.experience.flatMap((e) => [e.role, e.company, e.location, e.bullets]),
    ...r.projects.flatMap((p) => [p.name, p.tech, p.bullets]),
    ...r.skills.flatMap((s) => [s.category, s.items]),
    ...r.education.flatMap((e) => [e.degree, e.school, e.score]),
    ...r.certifications.flatMap((c) => [c.name, c.issuer]),
    r.achievements,
  ].join('\n')
}

export function wordCount(s: string) {
  return (s.match(/[A-Za-z0-9][A-Za-z0-9+#.'/-]*/g) || []).length
}

/* ---------- keywords ---------- */

export interface Keyword {
  term: string
  count: number
  isSkill: boolean
}

/** Pull the important keywords out of a job description. */
export function extractKeywords(jd: string, max = 30): Keyword[] {
  const norm = normalize(jd)
  const out = new Map<string, Keyword>()

  // 1. known skills. Longest first; each match is blanked out so that
  //    "react native" is not also counted as "react".
  const skills = [...new Set(SKILLS.map((s) => ALIASES[s] ?? s))].sort((a, b) => b.length - a.length)
  let work = norm
  for (const s of skills) {
    const re = termRe(s, 'g')
    const count = (work.match(re) || []).length
    if (count) {
      out.set(s, { term: s, count, isSkill: true })
      work = work.replace(re, ' ')
    }
  }

  // 2. other repeated words / two-word phrases
  const tokens = norm.match(/[a-z][a-z0-9+#./-]*[a-z0-9+#]|[a-z]/g) || []
  const freq = new Map<string, number>()
  tokens.forEach((t, i) => {
    if (t.length < 3 || STOP.has(t) || /^\d/.test(t)) return
    freq.set(t, (freq.get(t) || 0) + 1)
    const next = tokens[i + 1]
    if (next && next.length >= 3 && !STOP.has(next)) {
      const bi = `${t} ${next}`
      freq.set(bi, (freq.get(bi) || 0) + 1)
    }
  })
  const extra = [...freq.entries()]
    .filter(([term, n]) => n >= 2 && ![...out.keys()].some((k) => k.includes(term) || term.includes(k)))
    .sort((a, b) => b[1] - a[1] || b[0].length - a[0].length)
  for (const [term, n] of extra) {
    // drop single words already covered by a chosen bigram
    if (!term.includes(' ') && extra.some(([t2, n2]) => t2.includes(' ') && t2.split(' ').includes(term) && n2 >= n && out.has(t2))) continue
    out.set(term, { term, count: n, isSkill: false })
  }

  return [...out.values()]
    .sort((a, b) => Number(b.isSkill) - Number(a.isSkill) || b.count - a.count)
    .slice(0, max)
}

/* ---------- scoring ---------- */

export type TipLevel = 'good' | 'warn' | 'bad'
export interface Tip {
  level: TipLevel
  text: string
}
export interface Category {
  id: string
  label: string
  score: number
  max: number
  tips: Tip[]
}
export interface AtsReport {
  score: number
  hasJd: boolean
  categories: Category[]
  matched: string[]
  missing: string[]
  stats: { words: number; bullets: number; withVerb: number; withNumber: number }
}

const short = (s: string, n = 48) => (s.length > n ? s.slice(0, n - 1) + '…' : s)
const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/
const PHONE_RE = /^\+?[\d\s()-]{8,18}$/

export function firstWord(line: string) {
  return (line.trim().split(/\s+/)[0] || '').toLowerCase().replace(/[^a-z]/g, '')
}

export function scoreResume(r: Resume, jd = ''): AtsReport {
  const cats: Category[] = []
  const text = resumeText(r)
  const norm = normalize(text)

  /* 1. keyword match (40) */
  const hasJd = jd.trim().length > 40
  let matched: string[] = []
  let missing: string[] = []
  if (hasJd) {
    const kws = extractKeywords(jd)
    // skills count double: they are what recruiters filter on
    let got = 0
    let total = 0
    for (const k of kws) {
      const w = k.isSkill ? 2 : 1
      total += w
      if (containsTerm(norm, k.term)) {
        got += w
        matched.push(k.term)
      } else missing.push(k.term)
    }
    const ratio = total ? got / total : 0
    // 85%+ weighted match is treated as full marks
    const s = Math.round(Math.min(1, ratio / 0.85) * 40)
    const tips: Tip[] = []
    if (missing.length) tips.push({ level: ratio < 0.6 ? 'bad' : 'warn', text: `Add missing keywords where they are true for you: ${missing.slice(0, 8).join(', ')}${missing.length > 8 ? '…' : ''}` })
    else tips.push({ level: 'good', text: 'Your resume covers all the main keywords in this job description.' })
    tips.push({ level: 'good', text: `Matched ${matched.length} of ${kws.length} keywords (${Math.round(ratio * 100)}% weighted).` })
    cats.push({ id: 'keywords', label: 'Job keyword match', score: s, max: 40, tips })
  }

  /* 2. impact of bullets (20) */
  const bullets = [...r.experience.flatMap((e) => lines(e.bullets)), ...r.projects.flatMap((p) => lines(p.bullets))]
  const withVerb = bullets.filter((b) => isActionVerb(firstWord(b)))
  const withNum = bullets.filter((b) => /\d|%|₹|\$/.test(b.replace(new RegExp(PLACEHOLDER_RE.source, 'gi'), '')))
  {
    const tips: Tip[] = []
    let s = 0
    if (bullets.length === 0) {
      tips.push({ level: 'bad', text: 'Add bullet points under your experience or projects (3–5 per role).' })
    } else {
      const vr = withVerb.length / bullets.length
      const nr = withNum.length / bullets.length
      s = Math.round(Math.min(1, vr / 0.9) * 10 + Math.min(1, nr / 0.6) * 10)
      const noVerb = bullets.filter((b) => !isActionVerb(firstWord(b)))
      if (noVerb.length) tips.push({ level: vr < 0.6 ? 'bad' : 'warn', text: `Start these with an action verb (Built, Improved, Led…): "${short(noVerb[0])}"${noVerb.length > 1 ? ` and ${noVerb.length - 1} more` : ''}` })
      else tips.push({ level: 'good', text: 'Every bullet starts with a strong action verb.' })
      if (nr < 0.6) tips.push({ level: nr < 0.3 ? 'bad' : 'warn', text: `Only ${withNum.length} of ${bullets.length} bullets have numbers. Add results: %, time saved, users, ₹, team size.` })
      else tips.push({ level: 'good', text: `${withNum.length} of ${bullets.length} bullets show measurable results.` })
    }
    cats.push({ id: 'impact', label: 'Impact & achievements', score: s, max: 20, tips })
  }

  /* 3. sections (15) */
  {
    const tips: Tip[] = []
    let s = 0
    const sumWords = wordCount(r.summary)
    if (sumWords >= 25) s += 3
    else tips.push({ level: sumWords ? 'warn' : 'bad', text: 'Write a 2–4 line summary with your role, years of experience and top skills.' })
    if (r.experience.length || r.projects.length) s += 4
    else tips.push({ level: 'bad', text: 'Add work experience, internships or projects.' })
    if (r.education.length) s += 3
    else tips.push({ level: 'bad', text: 'Add your education.' })
    const skillCount = r.skills.flatMap((g) => g.items.split(',')).filter((x) => x.trim()).length
    if (skillCount >= 6) s += 3
    else tips.push({ level: 'warn', text: `List at least 6 skills (you have ${skillCount}). ATS filters often search the skills section.` })
    const undated = r.experience.filter((e) => !e.start.trim() || !e.end.trim())
    if (!undated.length) s += 2
    else tips.push({ level: 'warn', text: `Add start and end dates for "${short(undated[0].role || undated[0].company || 'a role', 30)}". ATS uses dates to calculate experience.` })
    if (!tips.length) tips.push({ level: 'good', text: 'All standard sections are present with clear headings.' })
    cats.push({ id: 'sections', label: 'Sections & structure', score: s, max: 15, tips })
  }

  /* 4. contact (10) */
  {
    const b = r.basics
    const tips: Tip[] = []
    let s = 0
    if (b.name.trim()) s += 2
    else tips.push({ level: 'bad', text: 'Add your full name.' })
    if (EMAIL_RE.test(b.email.trim())) s += 3
    else tips.push({ level: 'bad', text: 'Add a valid, professional email address.' })
    if (PHONE_RE.test(b.phone.trim())) s += 2
    else tips.push({ level: 'bad', text: 'Add a phone number with country code, e.g. +91 98765 43210.' })
    if (b.location.trim()) s += 1
    else tips.push({ level: 'warn', text: 'Add your city. Many recruiters filter by location.' })
    if (/linkedin\.com\//i.test(b.linkedin)) s += 2
    else tips.push({ level: 'warn', text: 'Add your LinkedIn profile URL.' })
    if (!tips.length) tips.push({ level: 'good', text: 'Contact details are complete and easy to parse.' })
    cats.push({ id: 'contact', label: 'Contact details', score: s, max: 10, tips })
  }

  /* 5. length & readability (10) */
  const words = wordCount(text)
  {
    const tips: Tip[] = []
    let s = 0
    if (words >= 350 && words <= 850) s += 6
    else if (words >= 250 && words <= 1100) {
      s += 3
      tips.push({ level: 'warn', text: words < 350 ? `Resume is short (${words} words). Aim for 350–850 words.` : `Resume is long (${words} words). Aim for 350–850 words, 1–2 pages.` })
    } else tips.push({ level: 'bad', text: words < 250 ? `Too little content (${words} words). Add details to experience and projects.` : `Too long (${words} words). Cut older or less relevant points.` })
    const goodLen = bullets.filter((x) => {
      const n = wordCount(x)
      return n >= 8 && n <= 32
    })
    if (bullets.length && goodLen.length / bullets.length >= 0.8) s += 4
    else if (bullets.length) {
      s += 2
      const bad = bullets.find((x) => wordCount(x) < 8 || wordCount(x) > 32)!
      tips.push({ level: 'warn', text: `Keep each bullet to 1–2 lines (8–32 words): "${short(bad)}"` })
    }
    if (!tips.length) tips.push({ level: 'good', text: `Good length (${words} words) and easy-to-scan bullets.` })
    cats.push({ id: 'length', label: 'Length & readability', score: s, max: 10, tips })
  }

  /* 6. language (5) */
  {
    const tips: Tip[] = []
    let s = 5
    const low = ` ${text.toLowerCase()} `
    const weak = WEAK_PHRASES.filter((p) => containsTerm(low, p))
    if (weak.length) {
      s -= Math.min(3, weak.length)
      tips.push({ level: 'warn', text: `Replace weak phrases: ${weak.map((w) => `"${w}"`).join(', ')}. Say what you did and the result.` })
    }
    if (/(^|\s)(i|my|me)(\s|$)/i.test(` ${r.summary} ${bullets.join(' ')} `)) {
      s -= 1
      tips.push({ level: 'warn', text: 'Avoid "I", "me", "my". Resumes are written without personal pronouns.' })
    }
    const holes = text.split('\n').filter((l) => PLACEHOLDER_RE.test(l))
    if (holes.length) {
      s -= 2
      tips.push({ level: 'bad', text: `Replace the [X] placeholders with your real numbers, or remove them (${holes.length} left): "${short(holes[0].replace(/^[\s•\-*·▪●]+/, ''))}"` })
    }
    if (/[\u{1F300}-\u{1FAFF}\u{2600}-\u{27BF}]/u.test(text)) {
      s -= 1
      tips.push({ level: 'warn', text: 'Remove emojis and symbols. Some ATS cannot read them.' })
    }
    if (!tips.length) tips.push({ level: 'good', text: 'Clear, professional language with no weak phrases.' })
    cats.push({ id: 'language', label: 'Language', score: Math.max(0, s), max: 5, tips })
  }

  const got = cats.reduce((a, c) => a + c.score, 0)
  const max = cats.reduce((a, c) => a + c.max, 0)
  return {
    score: Math.round((got / max) * 100),
    hasJd,
    categories: cats,
    matched,
    missing,
    stats: { words, bullets: bullets.length, withVerb: withVerb.length, withNumber: withNum.length },
  }
}
