/**
 * Best-effort conversion of plain resume text into ResumeAce's structured Resume.
 * Pure (no DOM), so it is unit tested. Layouts vary a lot, so the result is a starting
 * point the user reviews in the editor, not a guaranteed exact copy.
 */
import { DEFAULT_ORDER, type Certification, type Education, type Experience, type Project, type Resume, type SectionKey, type SkillGroup } from './types.ts'
import { emptyResume, uid } from './sample.ts'

type Bucket = SectionKey | 'ignore'

/* ---------- section headings ---------- */

const HEADINGS: [Bucket, RegExp][] = [
  ['summary', /^(professional |career |executive )?(summary|profile|objective|overview)$|^(about( me)?|career objective|profile summary|professional profile|personal statement)$/],
  ['experience', /^(professional |work |relevant |employment |industry )?(experience|history)$|^(work|employment|professional) (experience|history)$|^(internships?|internship experience|experience & internships|work experience & internships)$/],
  ['projects', /^((academic|personal|key|major|selected|notable) )?projects?( undertaken| experience)?$/],
  ['skills', /^((technical|key|core|professional|soft|it|computer) )?(skills?|competencies|expertise|proficiency)( (&|and) (tools|technologies|abilities|interests))?$|^(technologies|tech stack|tools( (&|and) technologies)?|areas of expertise|skill set|skillset|core competencies|languages)$/],
  ['education', /^(education(al)?( qualifications?| background| details)?|academic (qualifications?|background|details|profile)|qualifications?)$/],
  ['certifications', /^(certifications?|certificates?|licenses?( (&|and) certifications?)?|certifications? (&|and) (courses|training|licenses)|courses|training|online courses)$/],
  ['achievements', /^((key |notable )?achievements?|awards?( (&|and) (achievements?|honou?rs|recognition))?|honou?rs( (&|and) awards?)?|accomplishments|extra[- ]?curricular( activities)?|activities|leadership|volunteering|volunteer (experience|work)|publications|positions? of responsibility|co[- ]?curricular activities)$/],
  ['ignore', /^(hobbies|interests|hobbies (&|and) interests|personal (details|information|profile)|declaration|references?|strengths|contact( (details|information))?|languages known)$/],
]

function headingOf(line: string): Bucket | null {
  if (line.length > 48 || line.includes('\t')) return null
  const t = line
    .toLowerCase()
    .replace(/[:|•\-–—_=*#]+\s*$/, '')
    .replace(/^[\s•\-–—_=*#]+/, '')
    .replace(/\s+/g, ' ')
    .trim()
  for (const [b, re] of HEADINGS) if (re.test(t)) return b
  return null
}

/* ---------- small helpers ---------- */

const BULLET = /^\s*(?:[•●▪■◦○◆◇▸►➢➤✓✔∙·*»›\-–—]|||||\d{1,2}[.)])\s+/
const isBullet = (s: string) => BULLET.test(s)
const stripBullet = (s: string) => s.replace(BULLET, '').trim()

const EMAIL = /[\w.+-]+@[\w-]+(?:\.[\w-]+)+/
const PHONE = /(?:\+?\d{1,3}[\s.-]?)?(?:\(?\d{2,5}\)?[\s.-]?)\d{3,5}[\s.-]?\d{3,5}/
const LINKEDIN = /(?:https?:\/\/)?(?:[a-z]{2,3}\.)?linkedin\.com\/[^\s|,]+/i
const URL = /(?:https?:\/\/)?(?:www\.)?(?:github\.com|gitlab\.com|behance\.net|dribbble\.com|[a-z0-9-]+\.(?:dev|io|me|app|site|vercel\.app|netlify\.app|github\.io))(?:\/[^\s|,]*)?/i
const ANY_URL = /(?:https?:\/\/|www\.)[^\s|,]+|(?:github\.com|gitlab\.com)\/[^\s|,]+/i

const MON = '(?:jan(?:uary)?|feb(?:ruary)?|mar(?:ch)?|apr(?:il)?|may|june?|july?|aug(?:ust)?|sep(?:t(?:ember)?)?|oct(?:ober)?|nov(?:ember)?|dec(?:ember)?)\\.?'
const DATE = `(?:${MON}\\s*,?\\s*'?\\d{2,4}|\\d{1,2}[/.-]\\d{2,4}|(?:19|20)\\d{2})`
const END = `(?:${DATE}|present|current|now|till date|to date|ongoing|today)`
const RANGE = new RegExp(`(${DATE})\\s*(?:-|–|—|to|till|until)\\s*(${END})`, 'i')
const SINGLE = new RegExp(`(?:^|[\\s(|,])(${DATE}|present)(?=$|[\\s)|,])`, 'i')
const YEAR = /\b(?:19|20)\d{2}\b/

const cap = (s: string) => s.replace(/^(present|current|now|till date|to date|ongoing|today)$/i, 'Present')

/** Find a date range (or a single date) in a line; return it and the line without it. */
function takeDates(line: string): { start: string; end: string; rest: string } | null {
  const r = RANGE.exec(line)
  if (r) return { start: tidy(r[1]), end: cap(tidy(r[2])), rest: cut(line, r.index, r[0].length) }
  const s = SINGLE.exec(line)
  if (s) {
    const i = s.index + s[0].indexOf(s[1])
    return { start: '', end: cap(tidy(s[1])), rest: cut(line, i, s[1].length) }
  }
  return null
}
const tidy = (s: string) => s.replace(/\s+/g, ' ').replace(/\s*,\s*/, ' ').trim()
const cut = (s: string, i: number, n: number) => clean(s.slice(0, i) + '\t' + s.slice(i + n))

/** Remove leftover separators / empty brackets. */
function clean(s: string) {
  return s
    .replace(/\(\s*\)|\[\s*\]/g, '')
    .replace(/[ ]*([|\t])[ ]*/g, '$1')
    .replace(/^[\s|,–—\-:•\t]+|[\s|,–—\-:•\t]+$/g, '')
}

/** Split a header line into pieces on tabs, pipes, bullets, " - ", " at ", or commas between pieces. */
function pieces(line: string): string[] {
  return line
    .split(/\t+|\s*\|\s*|\s+\/\s+|\s+[•·●]\s+|\s+[–—-]\s+|\s+@\s+|\s+at\s+(?=[A-Z])/)
    .map((p) => clean(p))
    .filter(Boolean)
}

/** Join wrapped lines: a line continues the previous one unless it starts a new bullet / header. */
function joinWrapped(lines: string[]): string[] {
  const out: string[] = []
  for (const raw of lines) {
    const line = raw.trim()
    if (!line) continue
    const prev = out[out.length - 1]
    const continues =
      prev !== undefined &&
      !isBullet(line) &&
      !/[.!?:]$/.test(prev) &&
      (/^[a-z(&,]/.test(line) || (isBullet(prev) && line.length > 50 && !RANGE.test(line) && !line.includes('\t')))
    if (continues) {
      out[out.length - 1] = `${prev} ${line}`
    } else out.push(line)
  }
  return out
}

/* ---------- keyword classifiers ---------- */

const ROLE = /\b(engineer|developer|intern(ship)?|trainee|manager|analyst|designer|lead|consultant|associate|executive|specialist|architect|scientist|officer|administrator|director|coordinator|assistant|programmer|tester|technician|representative|head|founder|co-founder|president|member|volunteer|teacher|lecturer|professor|accountant|advisor|supervisor|operator|researcher|sde|qa)\b/i
const COMPANY = /\b(ltd|limited|inc|pvt|private|llc|llp|corp(oration)?|co\.|company|technologies|technology|tech|solutions|systems|services|software|labs?|group|consulting|consultancy|infotech|bank|enterprises|industries|global|studios?|ventures|digital|networks|hospital|foundation|agency)\b/i
const DEGREE = /\b(b\.?\s?e|b\.?\s?tech|m\.?\s?e|m\.?\s?tech|b\.?\s?sc|m\.?\s?sc|b\.?\s?com|m\.?\s?com|b\.?\s?a|m\.?\s?a|bba|mba|bca|mca|ph\.?\s?d|bachelor'?s?|master'?s?|diploma|hsc|sslc|ssc|cbse|icse|higher secondary|secondary|class (x|xii|10|12)|1[02]th|associate degree|doctorate|pgdm|b\.?\s?arch|mbbs|b\.?\s?pharm|ll\.?b)\b/i
const SCHOOL = /\b(university|college|institute|school|academy|iit|nit|iiit|bits|vidyalaya|polytechnic|campus)\b/i
const SCORE = /\b((c?gpa|cpi|sgpa)\s*[:-]?\s*\d+(\.\d+)?(\s*\/\s*\d+(\.\d+)?)?|\d+(\.\d+)?\s*(\/\s*10\b|%|percent|cgpa|gpa))/i
const LOCATION = /^(remote|hybrid|on-?site|[A-Z][a-zA-Z.]+(?:\s[A-Z][a-zA-Z.]+)?,\s*[A-Z][a-zA-Z.]+(?:\s[A-Z][a-zA-Z.]+)?)$/
const CITY = /^(chennai|bangalore|bengaluru|mumbai|pune|hyderabad|delhi|new delhi|noida|gurgaon|gurugram|kolkata|coimbatore|madurai|trichy|tiruchirappalli|salem|kochi|trivandrum|ahmedabad|jaipur|mysore|mysuru|vellore|tirunelveli|erode|london|singapore|dubai|new york|san francisco|seattle|toronto|sydney|remote)$/i
const isLocation = (p: string) => LOCATION.test(p) || CITY.test(p) || CITY.test(p.split(',')[0].trim())

const VERB = /^(built|led|won|made|ran|wrote|drove|grew|cut|set|took|gave|taught|got|did|met|sold|saved|kept|held|found|began|chose|brought|bought|spoke|helped|create|build|develop|design|implement|manage|lead|work|handle|maintain|support|collaborate|assist|ensure|conduct|perform|prepare|participate|coordinate|provide|use|write|test|deploy|automate|analy[sz]e|improve|reduce|increase|optimi[sz]e)s?\b|^[A-Za-z]+ed\b/i
const startsWithVerb = (s: string) => VERB.test(s)

/* ---------- entry grouping (experience / projects) ---------- */

interface Block {
  head: string[]
  bullets: string[]
}

/** Header lines followed by bullet lines; a non-bullet after bullets starts a new block. */
function blocks(lines: string[]): Block[] {
  const out: Block[] = []
  let cur: Block | null = null
  const anyBullets = lines.some(isBullet)
  for (let line of lines) {
    // "1. Project name" numbers entries; treat as a header, not a bullet
    const numbered = /^\d{1,2}[.)]\s+/.exec(line)
    if (numbered && !startsWithVerb(line.slice(numbered[0].length))) line = line.slice(numbered[0].length)
    const bullet = isBullet(line) && !numbered
    // Without bullet markers: dated / separated lines are headers; sentences starting with a verb are bullets.
    const looksHead = !bullet && (anyBullets || RANGE.test(line) || /[|\t]/.test(line) || (!startsWithVerb(line) && line.length <= 70 && !/[.]$/.test(line)))
    if (looksHead) {
      if (!cur || cur.bullets.length) out.push((cur = { head: [], bullets: [] }))
      cur.head.push(line)
    } else {
      if (!cur) out.push((cur = { head: [], bullets: [] }))
      cur.bullets.push(stripBullet(line))
    }
  }
  return out
}

function parseExperience(lines: string[]): Experience[] {
  return blocks(lines)
    .map(({ head, bullets }) => {
      const e: Experience = { id: uid(), role: '', company: '', location: '', start: '', end: '', bullets: bullets.join('\n') }
      const rest: string[] = []
      for (let line of head) {
        if (!e.end) {
          const d = takeDates(line)
          if (d) { e.start = d.start; e.end = d.end; line = d.rest }
        }
        rest.push(...pieces(line))
      }
      const left: string[] = []
      for (let p of rest) {
        const tail = /^(.+?),\s*([^,]+(?:,\s*[^,]+)?)$/.exec(p)
        if (tail && !e.location && isLocation(tail[2]) && !isLocation(p.split(',')[0])) { e.location = tail[2]; p = tail[1] }
        if (!e.company && COMPANY.test(p) && !ROLE.test(p)) e.company = p
        else if (!e.location && isLocation(p)) e.location = p
        else if (!e.role && ROLE.test(p)) e.role = p
        else left.push(p)
      }
      for (const p of left) {
        if (!e.role) e.role = p
        else if (!e.company) e.company = p
        else if (!e.location && p.length < 30) e.location = p
        else e.company += `, ${p}`
      }
      return e
    })
    .filter((e) => e.role || e.company || e.bullets)
}

function parseProjects(lines: string[]): Project[] {
  return blocks(lines)
    .map(({ head, bullets }) => {
      const p: Project = { id: uid(), name: '', tech: '', link: '', bullets: '' }
      const extra: string[] = []
      const body = [...bullets]
      for (let line of head) {
        const url = ANY_URL.exec(line) || URL.exec(line)
        if (url && !p.link) { p.link = url[0].replace(/^https?:\/\//, ''); line = clean(line.replace(url[0], '')) }
        const d = takeDates(line)
        if (d) line = d.rest
        const tech = /\b(?:tech(?:nologies|nology| stack)?|tools|built with|stack|skills)\s*(?:used)?\s*[:-]\s*(.+)$/i.exec(line)
        if (tech && !p.tech) { p.tech = clean(tech[1]); line = clean(line.slice(0, tech.index)) }
        const paren = /\(([^)]+,[^)]+)\)\s*$/.exec(line)
        if (paren && !p.tech) { p.tech = paren[1].trim(); line = clean(line.slice(0, paren.index)) }
        extra.push(...pieces(line))
      }
      for (const x of extra) {
        if (!p.name) p.name = x
        else if (!p.tech && x.includes(',')) p.tech = x
        else if (x.length > 60) body.unshift(x)
        else p.name += ` - ${x}`
      }
      // "Tech: ..." written as a bullet
      p.bullets = body
        .filter((b) => {
          const t = /^(?:tech(?:nologies|nology| stack)?|tools|built with|stack)\s*(?:used)?\s*[:-]\s*(.+)$/i.exec(b)
          if (t && !p.tech) return void (p.tech = t[1].trim()), false
          const u = /^(?:link|github|demo|live)\s*[:-]\s*(\S+)$/i.exec(b)
          if (u && !p.link) return void (p.link = u[1].replace(/^https?:\/\//, '')), false
          return true
        })
        .join('\n')
      return p
    })
    .filter((p) => p.name || p.bullets)
}

function parseEducation(lines: string[]): Education[] {
  const out: Education[] = []
  let cur: Education | null = null
  const fresh = () => (cur = { id: uid(), degree: '', school: '', location: '', start: '', end: '', score: '' })
  for (const raw of lines) {
    let line = stripBullet(raw)
    let score = ''
    const sc = SCORE.exec(line)
    if (sc) { score = sc[0].trim(); line = clean(line.replace(sc[0], '\t').replace(/\b(cgpa|gpa|percentage|marks|score|grade)\s*[:-]?\s*(?=\t|$)/i, '')) }
    const d = takeDates(line)
    if (d) line = d.rest
    const parts = pieces(line).flatMap((p) => {
      // "MBA, Christ University" -> degree + school
      const segs = p.split(/,\s*/)
      const i = segs.findIndex((x, j) => j > 0 && SCHOOL.test(x))
      return i > 0 ? [segs.slice(0, i).join(', '), segs.slice(i).join(', ')] : [p]
    })
    for (let p of parts) {
      const tail = /^(.+?),\s*([^,]+(?:,\s*[^,]+)?)$/.exec(p)
      if (tail && SCHOOL.test(tail[1]) && isLocation(tail[2])) {
        if (!cur) fresh()
        const c0 = cur as unknown as Education
        if (!c0.location) { c0.location = tail[2]; p = tail[1] }
      }
      const isDeg = DEGREE.test(p)
      const isSchool = SCHOOL.test(p) && !isDeg
      if (!cur) fresh()
      let c = cur as unknown as Education
      if ((isDeg && c.degree) || (isSchool && c.school)) { out.push(c); c = fresh() }
      if (isDeg) c.degree = p
      else if (isSchool) c.school = p
      else if (!c.location && isLocation(p)) c.location = p
      else if (!c.degree) c.degree = p
      else if (!c.school) c.school = p
      else if (!c.location && p.length < 30) c.location = p
    }
    if (!cur) fresh()
    const c = cur as unknown as Education
    if (score && !c.score) c.score = score
    if (d && !c.end) { c.start = d.start; c.end = d.end }
  }
  if (cur) out.push(cur)
  return out.filter((e) => e.degree || e.school)
}

function parseSkills(lines: string[]): SkillGroup[] {
  const groups: SkillGroup[] = []
  const loose: string[] = []
  for (const raw of lines) {
    const line = stripBullet(raw).replace(/\t+/g, ', ')
    const m = /^([A-Za-z][\w &/+.-]{1,40}?)\s*[:–—]\s*(.+)$/.exec(line)
    if (m) groups.push({ id: uid(), category: m[1].trim(), items: splitItems(m[2]) })
    else loose.push(...splitItems(line).split(', '))
  }
  const items = loose.filter(Boolean)
  if (items.length) groups.push({ id: uid(), category: groups.length ? 'Other' : 'Skills', items: items.join(', ') })
  return groups
}
const splitItems = (s: string) =>
  s
    .split(/\s*[,;|•·●]\s*|\s{2,}/)
    .map((x) => x.replace(/\.$/, '').trim())
    .filter(Boolean)
    .join(', ')

function parseCertifications(lines: string[]): Certification[] {
  return lines.map((raw) => {
    let line = stripBullet(raw)
    let year = ''
    const y = YEAR.exec(line)
    if (y) { year = y[0]; line = clean(line.replace(new RegExp(`[(\\[]?\\s*(?:${MON}\\s*)?${y[0]}\\s*[)\\]]?`, 'i'), '\t')) }
    const parts = pieces(line)
    let name = parts[0] ?? line
    let issuer = parts.slice(1).join(', ')
    const by = /^(.+?)\s+(?:by|from|on|via)\s+(.+)$/i.exec(name)
    if (!issuer && by) { name = by[1]; issuer = by[2] }
    if (!issuer) {
      const comma = /^(.+),\s*([^,]+)$/.exec(name)
      if (comma) { name = comma[1]; issuer = comma[2] }
    }
    return { id: uid(), name: name.trim(), issuer: issuer.trim(), year }
  })
}

/* ---------- header (name + contact) ---------- */

function parseHeader(lines: string[], r: Resume, all: string) {
  const b = r.basics
  const left: string[] = []
  for (const line of lines) {
    for (let p of line.split(/\t+|\s*[|•·●♦◆]\s*|\s+\/\s+|\s{3,}/)) {
      p = p.replace(/^(e-?mail|phone|mobile|mob|tel|ph|contact|linkedin|github|portfolio|website|address|location)\s*(no\.?)?(?:\s*[:-]|\.(?=\s))\s*/i, '').trim()
      if (!p) continue
      const em = EMAIL.exec(p)
      if (em && !b.email) { b.email = em[0]; p = clean(p.replace(em[0], '')); if (!p) continue }
      const li = LINKEDIN.exec(p)
      if (li && !b.linkedin) { b.linkedin = li[0].replace(/^https?:\/\/(www\.)?/, '').replace(/\/$/, ''); p = clean(p.replace(li[0], '')); if (!p) continue }
      const url = URL.exec(p) || ANY_URL.exec(p)
      if (url && !b.website) { b.website = url[0].replace(/^https?:\/\/(www\.)?/, '').replace(/\/$/, ''); p = clean(p.replace(url[0], '')); if (!p) continue }
      const ph = PHONE.exec(p)
      if (ph && !b.phone && ph[0].replace(/\D/g, '').length >= 10) { b.phone = ph[0].trim(); p = clean(p.replace(ph[0], '')); if (!p) continue }
      left.push(p)
    }
  }
  for (const p of left) {
    if (!b.name && /^[A-Za-z][A-Za-z.' -]{1,48}$/.test(p) && p.split(/\s+/).length <= 5) b.name = titleCase(p)
    else if (!b.location && b.name && isLocation(p)) b.location = p
    else if (!b.title && b.name && p.length <= 60 && !/[.]$/.test(p) && !/\d{3}/.test(p)) b.title = p
    else if (!b.location && b.name && p.length <= 40 && /,/.test(p)) b.location = p
    else if (p.length > 80 && !r.summary) r.summary = p
  }
  // contact details printed elsewhere (footer, side column)
  if (!b.email) b.email = EMAIL.exec(all)?.[0] ?? ''
  if (!b.linkedin) b.linkedin = LINKEDIN.exec(all)?.[0].replace(/^https?:\/\/(www\.)?/, '').replace(/\/$/, '') ?? ''
  if (!b.phone) {
    const ph = [...all.matchAll(new RegExp(PHONE.source, 'g'))].find((m) => m[0].replace(/\D/g, '').length >= 10 && !RANGE.test(m[0]))
    if (ph) b.phone = ph[0].trim()
  }
}
const titleCase = (s: string) => (s === s.toUpperCase() ? s.toLowerCase().replace(/\b[a-z]/g, (c) => c.toUpperCase()) : s)

/* ---------- main ---------- */

export interface ParseResult {
  resume: Resume
  /** which sections were found, in their original order */
  found: SectionKey[]
}

export function parseResumeText(text: string): ParseResult {
  const r = emptyResume()
  const raw = text
    .replace(/\r\n?/g, '\n')
    .replace(/[​﻿]/g, '')
    .replace(/ /g, ' ')
    .split('\n')
    .map((l) => l.replace(/[ ]+/g, ' ').replace(/ *\t */g, '\t').trim())
    .filter((l) => l && !/^(page \d+( of \d+)?|\d+ ?\/ ?\d+|-+ ?\d+ ?-+)$/i.test(l))

  const header: string[] = []
  const sections = new Map<Bucket, string[]>()
  const found: SectionKey[] = []
  let current: Bucket | null = null
  for (const line of raw) {
    const h = headingOf(line)
    if (h) {
      current = h
      if (h !== 'ignore' && !found.includes(h)) found.push(h)
      if (!sections.has(h)) sections.set(h, [])
      continue
    }
    // "Skills: React, Node" written on the heading line itself
    const inline = /^([A-Za-z &]{3,30}):\s*(.+)$/.exec(line)
    const ih = inline && headingOf(inline[1])
    if (ih && ih !== current && ((ih === 'skills' && /skill/i.test(inline![1])) || ih === 'summary')) {
      current = ih
      if (!found.includes(ih)) found.push(ih)
      if (!sections.has(ih)) sections.set(ih, [])
      sections.get(ih)!.push(inline![2])
      continue
    }
    if (current) sections.get(current)!.push(line)
    else header.push(line)
  }

  const get = (k: SectionKey) => joinWrapped(sections.get(k) ?? [])

  parseHeader(header.slice(0, 12), r, raw.join('\n'))
  // header lines past the contact block (no headings at all, or a long intro) count as summary
  if (!sections.has('summary') && header.length > 12) r.summary = header.slice(12).join(' ')

  const summary = (sections.get('summary') ?? []).map(stripBullet).join(' ').replace(/\s+/g, ' ').trim()
  if (summary) r.summary = summary
  r.experience = parseExperience(get('experience'))
  r.projects = parseProjects(get('projects'))
  r.education = parseEducation(sections.get('education') ?? [])
  r.skills = parseSkills(sections.get('skills') ?? [])
  r.certifications = parseCertifications(get('certifications'))
  r.achievements = get('achievements').map(stripBullet).join('\n')

  r.settings.order = [...found, ...DEFAULT_ORDER.filter((k) => !found.includes(k))]
  if (!r.basics.title && r.experience[0]?.role && !/intern|trainee/i.test(r.experience[0].role)) r.basics.title = r.experience[0].role
  return { resume: r, found }
}
