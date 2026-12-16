/**
 * Builds a text-based, single-column PDF with pdf-lib.
 * Real text (not an image) + standard headings + no tables/columns
 * is what lets every ATS parse the resume correctly.
 */
import { PDFDocument, StandardFonts, rgb, type PDFFont, type PDFPage } from 'pdf-lib'
import { lines } from './ats.ts'
import { SECTION_TITLES, type Resume, type SectionKey, type TemplateId } from './types.ts'

const A4 = { w: 595.28, h: 841.89 }

interface Fonts {
  reg: PDFFont
  bold: PDFFont
  ital: PDFFont
}

interface Seg {
  text: string
  font: PDFFont
}

function hexToRgb(hex: string) {
  const n = parseInt(hex.replace('#', ''), 16)
  return rgb(((n >> 16) & 255) / 255, ((n >> 8) & 255) / 255, (n & 255) / 255)
}

/** Standard PDF fonts only know Latin-1 style characters; swap or drop the rest. */
function makeSafe(font: PDFFont) {
  const ok = new Map<string, boolean>()
  return (s: string) => {
    s = s.replace(/₹/g, 'Rs.').replace(/[​-‍﻿]/g, '').replace(/\t/g, ' ')
    let out = ''
    for (const ch of s) {
      if (!ok.has(ch)) {
        try {
          font.encodeText(ch)
          ok.set(ch, true)
        } catch {
          ok.set(ch, false)
        }
      }
      out += ok.get(ch) ? ch : ''
    }
    return out
  }
}

export type FontKey = 'helvetica' | 'times' | 'courier'
export type HeaderStyle = 'center' | 'left' | 'band' | 'split' | 'rule'
export type HeadingStyle = 'underline' | 'plain' | 'bar' | 'band' | 'line-after' | 'center-rule' | 'short'
export type BulletStyle = 'dot' | 'dash' | 'square' | 'arrow'

export interface TemplateSpec {
  name: string
  desc: string
  /** font for body text */
  body: FontKey
  /** font for the name and section headings */
  head: FontKey
  header: HeaderStyle
  heading: HeadingStyle
  /** UPPERCASE section headings */
  caps: boolean
  accentHeadings: boolean
  accentName: boolean
  bullet: BulletStyle
  margin: number
  gap: number
  /** thin accent bar across the top of page 1 */
  topBar?: boolean
  /** accent stripe down the left edge of every page */
  stripe?: boolean
  /** separator between contact items */
  sep: string
}

const T = (spec: Omit<TemplateSpec, 'sep'> & { sep?: string }): TemplateSpec => ({ sep: '  |  ', ...spec })

/**
 * Every template is single column with real text and standard headings,
 * so they all parse cleanly in ATS software. Only the visual styling differs.
 */
export const TEMPLATES: Record<TemplateId, TemplateSpec> = {
  classic: T({ name: 'Classic', desc: 'Serif, centered header. Safe for every company.', body: 'times', head: 'times', header: 'center', heading: 'underline', caps: true, accentHeadings: false, accentName: false, bullet: 'dot', margin: 48, gap: 1 }),
  modern: T({ name: 'Modern', desc: 'Clean sans-serif with a colour accent.', body: 'helvetica', head: 'helvetica', header: 'left', heading: 'underline', caps: true, accentHeadings: true, accentName: false, bullet: 'dot', margin: 46, gap: 1 }),
  compact: T({ name: 'Compact', desc: 'Tighter spacing to fit more on one page.', body: 'helvetica', head: 'helvetica', header: 'center', heading: 'underline', caps: true, accentHeadings: true, accentName: false, bullet: 'dot', margin: 36, gap: 0.8 }),
  executive: T({ name: 'Executive', desc: 'Colour header band and shaded headings.', body: 'times', head: 'helvetica', header: 'band', heading: 'band', caps: true, accentHeadings: false, accentName: false, bullet: 'square', margin: 46, gap: 1 }),
  minimal: T({ name: 'Minimal', desc: 'Lots of white space, no lines at all.', body: 'helvetica', head: 'helvetica', header: 'left', heading: 'plain', caps: true, accentHeadings: true, accentName: false, bullet: 'dash', margin: 56, gap: 1.15, sep: '   ·   ' }),
  elegant: T({ name: 'Elegant', desc: 'Serif with centred, ruled headings.', body: 'times', head: 'times', header: 'center', heading: 'center-rule', caps: true, accentHeadings: true, accentName: true, bullet: 'dot', margin: 50, gap: 1.05, sep: '   ·   ' }),
  bold: T({ name: 'Bold', desc: 'Strong rule under the name, block markers.', body: 'helvetica', head: 'helvetica', header: 'rule', heading: 'bar', caps: true, accentHeadings: false, accentName: true, bullet: 'square', margin: 44, gap: 1 }),
  tech: T({ name: 'Tech', desc: 'Monospace headings for developer roles.', body: 'helvetica', head: 'courier', header: 'left', heading: 'line-after', caps: false, accentHeadings: true, accentName: false, bullet: 'arrow', margin: 44, gap: 1, sep: '  /  ' }),
  creative: T({ name: 'Creative', desc: 'Accent stripe down the side.', body: 'helvetica', head: 'helvetica', header: 'left', heading: 'short', caps: true, accentHeadings: true, accentName: true, bullet: 'dot', margin: 50, gap: 1.05, stripe: true }),
  corporate: T({ name: 'Corporate', desc: 'Name left, contact right, shaded headings.', body: 'helvetica', head: 'helvetica', header: 'split', heading: 'band', caps: true, accentHeadings: true, accentName: false, bullet: 'dot', margin: 44, gap: 1 }),
  academic: T({ name: 'Academic', desc: 'Traditional serif, title-case headings.', body: 'times', head: 'times', header: 'left', heading: 'underline', caps: false, accentHeadings: false, accentName: false, bullet: 'dash', margin: 52, gap: 1.1 }),
  fresh: T({ name: 'Fresh', desc: 'Colour bar on top, light and friendly.', body: 'helvetica', head: 'helvetica', header: 'center', heading: 'line-after', caps: true, accentHeadings: true, accentName: true, bullet: 'dot', margin: 46, gap: 1, topBar: true, sep: '   •   ' }),
}

const FONT_FILES: Record<FontKey, [StandardFonts, StandardFonts, StandardFonts]> = {
  helvetica: [StandardFonts.Helvetica, StandardFonts.HelveticaBold, StandardFonts.HelveticaOblique],
  times: [StandardFonts.TimesRoman, StandardFonts.TimesRomanBold, StandardFonts.TimesRomanItalic],
  courier: [StandardFonts.Courier, StandardFonts.CourierBold, StandardFonts.CourierOblique],
}

async function embed(doc: PDFDocument, k: FontKey): Promise<Fonts> {
  const [reg, bold, ital] = FONT_FILES[k]
  return { reg: await doc.embedFont(reg), bold: await doc.embedFont(bold), ital: await doc.embedFont(ital) }
}

/** Mix a colour with white: 0 = colour, 1 = white. */
function tint(hex: string, w: number) {
  const n = parseInt(hex.replace('#', ''), 16)
  const c = [(n >> 16) & 255, (n >> 8) & 255, n & 255].map((v) => (v + (255 - v) * w) / 255)
  return rgb(c[0], c[1], c[2])
}

export async function buildPdf(r: Resume): Promise<{ bytes: Uint8Array; pages: number }> {
  const t = TEMPLATES[r.settings.template] ?? TEMPLATES.classic
  const doc = await PDFDocument.create()
  const f = await embed(doc, t.body)
  const hf = t.head === t.body ? f : await embed(doc, t.head)
  const safe = makeSafe(f.reg)
  const size = r.settings.fontSize
  const lh = size * 1.32
  const accent = hexToRgb(r.settings.accent)
  const ink = rgb(0.1, 0.1, 0.12)
  const soft = rgb(0.3, 0.3, 0.34)
  const white = rgb(1, 1, 1)
  const M = t.margin
  const W = A4.w - M * 2

  /** page decorations drawn first, so text sits on top */
  const decorate = (p: PDFPage, first: boolean) => {
    if (t.stripe) p.drawRectangle({ x: 0, y: 0, width: 9, height: A4.h, color: accent })
    if (t.topBar && first) p.drawRectangle({ x: 0, y: A4.h - 7, width: A4.w, height: 7, color: accent })
  }

  let page: PDFPage = doc.addPage([A4.w, A4.h])
  decorate(page, true)
  let y = A4.h - M

  const ensure = (need: number) => {
    if (y - need < M) {
      page = doc.addPage([A4.w, A4.h])
      decorate(page, false)
      y = A4.h - M
    }
  }

  /** Word-wrap mixed-font segments into lines. */
  function wrap(segs: Seg[], sz: number, width: number): Seg[][] {
    const out: Seg[][] = [[]]
    let lineW = 0
    for (const seg of segs) {
      const words = safe(seg.text).split(/(\s+)/).filter((w) => w.length)
      for (const w of words) {
        const ww = seg.font.widthOfTextAtSize(w, sz)
        if (/^\s+$/.test(w)) {
          if (lineW > 0) {
            out[out.length - 1].push({ text: ' ', font: seg.font })
            lineW += seg.font.widthOfTextAtSize(' ', sz)
          }
          continue
        }
        if (lineW + ww > width && lineW > 0) {
          const cur = out[out.length - 1]
          while (cur.length && cur[cur.length - 1].text === ' ') cur.pop()
          out.push([])
          lineW = 0
        }
        out[out.length - 1].push({ text: w, font: seg.font })
        lineW += ww
      }
    }
    return out.filter((l) => l.length)
  }

  function lineWidth(l: Seg[], sz: number) {
    return l.reduce((a, s) => a + s.font.widthOfTextAtSize(s.text, sz), 0)
  }

  function para(segs: Seg[], opts: { sz?: number; x?: number; width?: number; color?: ReturnType<typeof rgb>; align?: 'left' | 'center' | 'right'; lead?: number } = {}) {
    const sz = opts.sz ?? size
    const x0 = opts.x ?? M
    const width = opts.width ?? W
    const lead = opts.lead ?? sz * 1.32
    for (const l of wrap(segs, sz, width)) {
      ensure(lead)
      const lw = lineWidth(l, sz)
      let x = opts.align === 'center' ? x0 + (width - lw) / 2 : opts.align === 'right' ? x0 + width - lw : x0
      for (const s of l) {
        page.drawText(s.text, { x, y: y - sz, size: sz, font: s.font, color: opts.color ?? ink })
        x += s.font.widthOfTextAtSize(s.text, sz)
      }
      y -= lead
    }
  }

  /** Left text + right-aligned text on one line (role ... dates). */
  function leftRight(left: Seg[], right: string, rightFont: PDFFont) {
    const rt = safe(right)
    const rw = rt ? rightFont.widthOfTextAtSize(rt, size) : 0
    ensure(lh)
    const top = y
    para(left, { width: W - rw - 12 })
    if (rt) page.drawText(rt, { x: M + W - rw, y: top - size, size, font: rightFont, color: soft })
  }

  const BULLET_CHAR = { dot: '•', dash: '–', arrow: '»', square: '' }
  function bullets(text: string) {
    const ind = size * 1.1
    for (const b of lines(text)) {
      ensure(lh)
      if (t.bullet === 'square') {
        const s = size * 0.3
        page.drawRectangle({ x: M + 2, y: y - size * 0.62, width: s, height: s, color: t.accentHeadings || t.accentName ? accent : ink })
      } else {
        page.drawText(BULLET_CHAR[t.bullet], { x: M + 1.5, y: y - size, size, font: f.reg, color: t.bullet === 'arrow' ? accent : ink })
      }
      para([{ text: b, font: f.reg }], { x: M + ind, width: W - ind })
    }
  }

  function heading(key: SectionKey) {
    y -= size * 0.9 * t.gap
    ensure(lh * 3) // keep heading with at least two lines of content
    const sz = size + 1.5
    const title = t.caps ? SECTION_TITLES[key].toUpperCase() : SECTION_TITLES[key]
    const color = t.accentHeadings ? accent : ink
    const lineColor = t.accentHeadings ? accent : soft
    const tw = hf.bold.widthOfTextAtSize(title, sz)
    const base = y - sz
    switch (t.heading) {
      case 'band':
        page.drawRectangle({ x: M - 5, y: base - 4, width: W + 10, height: sz + 7, color: tint(r.settings.accent, 0.88) })
        page.drawText(title, { x: M, y: base, size: sz, font: hf.bold, color })
        y -= sz + 10
        break
      case 'bar':
        page.drawRectangle({ x: M, y: base - 1.5, width: 3.5, height: sz + 2, color: accent })
        page.drawText(title, { x: M + 10, y: base, size: sz, font: hf.bold, color })
        y -= sz + 6
        break
      case 'plain':
        page.drawText(title, { x: M, y: base, size: sz, font: hf.bold, color })
        y -= sz + 5
        break
      case 'short':
        page.drawText(title, { x: M, y: base, size: sz, font: hf.bold, color })
        y -= sz + 3.5
        page.drawLine({ start: { x: M, y }, end: { x: M + 34, y }, thickness: 2, color: accent })
        y -= 6
        break
      case 'line-after':
        page.drawText(title, { x: M, y: base, size: sz, font: hf.bold, color })
        page.drawLine({ start: { x: M + tw + 8, y: base + sz * 0.32 }, end: { x: M + W, y: base + sz * 0.32 }, thickness: 0.7, color: lineColor })
        y -= sz + 5
        break
      case 'center-rule': {
        const x = M + (W - tw) / 2
        page.drawText(title, { x, y: base, size: sz, font: hf.bold, color })
        const ly = base + sz * 0.32
        page.drawLine({ start: { x: M, y: ly }, end: { x: x - 10, y: ly }, thickness: 0.6, color: lineColor })
        page.drawLine({ start: { x: x + tw + 10, y: ly }, end: { x: M + W, y: ly }, thickness: 0.6, color: lineColor })
        y -= sz + 6
        break
      }
      default: // underline
        page.drawText(title, { x: M, y: base, size: sz, font: hf.bold, color })
        y -= sz + 3
        page.drawLine({ start: { x: M, y }, end: { x: M + W, y }, thickness: 0.7, color: lineColor })
        y -= 5
    }
  }

  /* ---- header ---- */
  const b = r.basics
  const contact = [b.phone, b.email, b.location, b.linkedin, b.website].map((s) => s.trim()).filter(Boolean)
  const nameSz = size + 10
  const nameSeg = [{ text: b.name || 'Your Name', font: hf.bold }]
  const nameColor = t.accentName ? accent : ink
  const titleColor = t.accentHeadings || t.accentName ? accent : soft

  if (t.header === 'band') {
    const pad = 22
    const cLines = contact.length ? wrap([{ text: contact.join(t.sep), font: f.reg }], size - 0.5, W).length : 0
    const h = pad + nameSz * 1.15 + (b.title ? (size + 1.5) * 1.32 : 0) + cLines * (size - 0.5) * 1.32 + pad - 4
    page.drawRectangle({ x: 0, y: A4.h - h, width: A4.w, height: h, color: accent })
    y = A4.h - pad
    para(nameSeg, { sz: nameSz, lead: nameSz * 1.15, color: white })
    if (b.title) para([{ text: b.title, font: f.reg }], { sz: size + 1.5, color: tint(r.settings.accent, 0.8) })
    if (contact.length) para([{ text: contact.join(t.sep), font: f.reg }], { sz: size - 0.5, color: white })
    y = A4.h - h - size * 0.4
  } else if (t.header === 'split') {
    const top = y
    const leftW = W * 0.56
    para(nameSeg, { sz: nameSz, lead: nameSz * 1.15, width: leftW, color: nameColor })
    if (b.title) para([{ text: b.title, font: f.reg }], { sz: size + 1.5, width: leftW, color: titleColor })
    const leftEnd = y
    y = top
    for (const c of contact) para([{ text: c, font: f.reg }], { sz: size - 0.5, x: M + leftW, width: W - leftW, align: 'right', color: soft })
    y = Math.min(y, leftEnd) - 4
    page.drawLine({ start: { x: M, y }, end: { x: M + W, y }, thickness: 0.7, color: t.accentHeadings ? accent : soft })
    y -= 2
  } else {
    const align = t.header === 'center' ? 'center' : 'left'
    para(nameSeg, { sz: nameSz, align, lead: nameSz * 1.15, color: nameColor })
    if (b.title) para([{ text: b.title, font: f.reg }], { sz: size + 1.5, align, color: titleColor })
    if (contact.length) para([{ text: contact.join(t.sep), font: f.reg }], { sz: size - 0.5, align, color: soft })
    if (t.header === 'rule') {
      y -= 3
      page.drawRectangle({ x: M, y: y - 2.5, width: W, height: 2.5, color: accent })
      y -= 4
    }
  }

  /* ---- sections ---- */
  for (const key of r.settings.order) {
    switch (key) {
      case 'summary':
        if (!r.summary.trim()) break
        heading(key)
        para([{ text: r.summary.trim().replace(/\s*\n\s*/g, ' '), font: f.reg }])
        break
      case 'skills': {
        const groups = r.skills.filter((s) => s.items.trim())
        if (!groups.length) break
        heading(key)
        for (const g of groups) {
          const items = g.items.split(',').map((x) => x.trim()).filter(Boolean).join(', ')
          para(g.category.trim() ? [{ text: `${g.category.trim()}: `, font: f.bold }, { text: items, font: f.reg }] : [{ text: items, font: f.reg }])
        }
        break
      }
      case 'experience':
        if (!r.experience.length) break
        heading(key)
        r.experience.forEach((e, i) => {
          if (i) y -= size * 0.45 * t.gap
          leftRight([{ text: e.role || 'Role', font: f.bold }], [e.start, e.end].filter(Boolean).join(' - '), f.reg)
          const sub = [e.company, e.location].filter((s) => s.trim()).join(', ')
          if (sub) para([{ text: sub, font: f.ital }], { color: soft })
          bullets(e.bullets)
        })
        break
      case 'projects':
        if (!r.projects.length) break
        heading(key)
        r.projects.forEach((p, i) => {
          if (i) y -= size * 0.45 * t.gap
          const segs: Seg[] = [{ text: p.name || 'Project', font: f.bold }]
          if (p.tech.trim()) segs.push({ text: ` | ${p.tech.trim()}`, font: f.ital })
          leftRight(segs, p.link.trim(), f.reg)
          bullets(p.bullets)
        })
        break
      case 'education':
        if (!r.education.length) break
        heading(key)
        r.education.forEach((e, i) => {
          if (i) y -= size * 0.45 * t.gap
          leftRight([{ text: e.degree || 'Degree', font: f.bold }], [e.start, e.end].filter(Boolean).join(' - '), f.reg)
          const sub = [e.school, e.location, e.score].filter((s) => s.trim()).join(', ')
          if (sub) para([{ text: sub, font: f.reg }], { color: soft })
        })
        break
      case 'certifications':
        if (!r.certifications.length) break
        heading(key)
        bullets(r.certifications.map((c) => [c.name, c.issuer, c.year].filter((s) => s.trim()).join(' - ')).join('\n'))
        break
      case 'achievements':
        if (!r.achievements.trim()) break
        heading(key)
        bullets(r.achievements)
        break
    }
  }

  doc.setTitle(`${b.name || 'Resume'} - Resume`)
  doc.setAuthor(b.name)
  doc.setSubject(b.title)
  doc.setCreator('ResumeAce')
  doc.setProducer('ResumeAce')
  return { bytes: await doc.save(), pages: doc.getPageCount() }
}

/** Plain-text version: what an ATS "sees". Handy for pasting into job portals. */
export function plainText(r: Resume): string {
  const b = r.basics
  const out: string[] = [b.name, b.title, [b.phone, b.email, b.location, b.linkedin, b.website].filter(Boolean).join(' | '), '']
  for (const key of r.settings.order) {
    const body: string[] = []
    if (key === 'summary' && r.summary.trim()) body.push(r.summary.trim())
    if (key === 'skills') r.skills.filter((s) => s.items.trim()).forEach((s) => body.push(`${s.category ? s.category + ': ' : ''}${s.items}`))
    if (key === 'experience')
      r.experience.forEach((e) => {
        body.push(`${e.role} - ${e.company}${e.location ? ', ' + e.location : ''} (${e.start} - ${e.end})`)
        lines(e.bullets).forEach((l) => body.push(`- ${l}`))
      })
    if (key === 'projects')
      r.projects.forEach((p) => {
        body.push(`${p.name}${p.tech ? ' | ' + p.tech : ''}${p.link ? ' | ' + p.link : ''}`)
        lines(p.bullets).forEach((l) => body.push(`- ${l}`))
      })
    if (key === 'education') r.education.forEach((e) => body.push(`${e.degree} - ${e.school}${e.score ? ', ' + e.score : ''} (${e.start} - ${e.end})`))
    if (key === 'certifications') r.certifications.forEach((c) => body.push(`- ${[c.name, c.issuer, c.year].filter(Boolean).join(' - ')}`))
    if (key === 'achievements') lines(r.achievements).forEach((l) => body.push(`- ${l}`))
    if (body.length) out.push(SECTION_TITLES[key].toUpperCase(), ...body, '')
  }
  return out.join('\n').trim() + '\n'
}
