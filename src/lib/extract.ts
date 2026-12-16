/**
 * Pull plain text out of an existing resume file (PDF or Word .docx), entirely on the device.
 * Output is one line per visual line; a tab (\t) marks a wide gap between columns on the
 * same line (e.g. "Software Engineer\tJan 2022 – Present"), which the parser uses as a separator.
 */
import { unzipSync, strFromU8 } from 'fflate'

export class ImportError extends Error {}

export async function extractText(file: File): Promise<string> {
  const name = file.name.toLowerCase()
  const bytes = new Uint8Array(await file.arrayBuffer())
  const isPdf = name.endsWith('.pdf') || file.type === 'application/pdf' || startsWith(bytes, '%PDF')
  if (isPdf) return pdfToText(bytes)
  if (name.endsWith('.docx') || startsWith(bytes, 'PK')) return docxToText(bytes)
  if (name.endsWith('.doc')) throw new ImportError('Old .doc files are not supported. Open it in Word and "Save as" .docx or PDF, then import again.')
  throw new ImportError('Please choose a PDF or Word (.docx) file.')
}

function startsWith(bytes: Uint8Array, magic: string) {
  for (let i = 0; i < magic.length; i++) if (bytes[i] !== magic.charCodeAt(i)) return false
  return true
}

/* ---------------- Word (.docx) ---------------- */

const ENTITIES: Record<string, string> = { amp: '&', lt: '<', gt: '>', quot: '"', apos: "'" }
const decode = (s: string) =>
  s.replace(/&(#x[0-9a-f]+|#\d+|\w+);/gi, (m, e: string) =>
    e[0] === '#' ? String.fromCodePoint(e[1] === 'x' || e[1] === 'X' ? parseInt(e.slice(2), 16) : parseInt(e.slice(1), 10)) : ENTITIES[e] ?? m,
  )

/** Convert WordprocessingML (word/document.xml) to text. Exported for tests. */
export function docxXmlToText(xml: string): string {
  // Text boxes are stored twice (modern + fallback copy); keep only one.
  xml = xml.replace(/<mc:Fallback>[\s\S]*?<\/mc:Fallback>/g, '')
  const out: string[] = []
  let line = ''
  let bullet = false
  let inText = false
  const flush = () => {
    const t = line.replace(/[  ]+/g, ' ').trim()
    if (t) out.push(bullet && !/^[•\-–*]/.test(t) ? `• ${t}` : t)
    line = ''
    bullet = false
  }
  const re = /<(\/?)(w:p|w:tab|w:br|w:cr|w:numPr|w:t)\b[^>]*?(\/?)>|([^<]+)/g
  for (let m; (m = re.exec(xml)); ) {
    const [, close, tag, selfClose, text] = m
    if (text !== undefined) {
      if (inText) line += decode(text)
      continue
    }
    if (tag === 'w:p') {
      if (!close && !selfClose && line) flush() // nested paragraph (text box)
      if (close || selfClose) flush()
    } else if (tag === 'w:t') inText = !close && !selfClose
    else if (tag === 'w:tab' && !close) line += '\t'
    else if ((tag === 'w:br' || tag === 'w:cr') && !close) {
      const keep: boolean = bullet
      flush()
      bullet = keep
    } else if (tag === 'w:numPr' && !close) bullet = true
  }
  flush()
  return out.join('\n')
}

export function docxToText(bytes: Uint8Array): string {
  let files: Record<string, Uint8Array>
  try {
    files = unzipSync(bytes, { filter: (f) => f.name === 'word/document.xml' })
  } catch {
    throw new ImportError('This Word file could not be opened. Try saving it again as .docx or PDF.')
  }
  const doc = files['word/document.xml']
  if (!doc) throw new ImportError('This does not look like a Word (.docx) file.')
  const text = docxXmlToText(strFromU8(doc))
  if (text.replace(/\s/g, '').length < 20) throw new ImportError('No text found in this Word file.')
  return text
}

/* ---------------- PDF ---------------- */

export interface PdfItem {
  str: string
  x: number
  y: number
  w: number
  h: number
}

/** Rebuild visual lines from positioned text items of one page. Exported for tests. */
export function pdfItemsToLines(items: PdfItem[]): string[] {
  const sorted = items.filter((i) => i.str.length > 0).sort((a, b) => b.y - a.y || a.x - b.x)
  const rows: PdfItem[][] = []
  for (const it of sorted) {
    const row = rows[rows.length - 1]
    const tol = Math.max(2, (it.h || 10) * 0.45)
    if (row && Math.abs(row[0].y - it.y) <= tol) row.push(it)
    else rows.push([it])
  }
  return rows
    .map((row) => {
      row.sort((a, b) => a.x - b.x)
      let s = ''
      let end = -Infinity
      for (const it of row) {
        const gap = it.x - end
        const h = it.h || 10
        if (s) {
          if (gap > h * 2.2) s = s.trimEnd() + '\t'
          else if (gap > h * 0.15 && !s.endsWith(' ') && !it.str.startsWith(' ')) s += ' '
        }
        s += it.str
        end = it.x + it.w
      }
      return s.replace(/ {2,}/g, ' ').trim()
    })
    .filter(Boolean)
}

async function pdfToText(bytes: Uint8Array): Promise<string> {
  const pdfjs = await import('pdfjs-dist')
  const worker = await import('pdfjs-dist/build/pdf.worker.min.mjs?url')
  pdfjs.GlobalWorkerOptions.workerSrc = worker.default
  const task = pdfjs.getDocument({ data: bytes, verbosity: 0 })
  let doc
  try {
    doc = await task.promise
  } catch (e) {
    if ((e as { name?: string }).name === 'PasswordException') throw new ImportError('This PDF is password protected. Remove the password and try again.')
    throw new ImportError('This PDF could not be opened.')
  }
  const lines: string[] = []
  for (let p = 1; p <= doc.numPages; p++) {
    const page = await doc.getPage(p)
    const content = await page.getTextContent()
    const items: PdfItem[] = []
    for (const it of content.items) {
      if (!('str' in it)) continue
      const t = it.transform as number[]
      items.push({ str: it.str, x: t[4], y: t[5], w: it.width, h: it.height || Math.hypot(t[2], t[3]) })
    }
    lines.push(...pdfItemsToLines(items))
  }
  await task.destroy()
  const text = lines.join('\n')
  if (text.replace(/\s/g, '').length < 30)
    throw new ImportError('No text found in this PDF. It looks like a scanned image. Export the resume as a text PDF or .docx and try again.')
  return text
}
