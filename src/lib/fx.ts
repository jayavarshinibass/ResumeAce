/**
 * Signature UI effects. Browser-only, no React state: each one works on the
 * DOM directly and cleans up after itself. Every effect is skipped when the
 * user prefers reduced motion or the browser lacks the API it needs.
 */
import { flushSync } from 'react-dom'

export const reducedMotion = () => typeof matchMedia !== 'undefined' && matchMedia('(prefers-reduced-motion: reduce)').matches

type VTDoc = Document & { startViewTransition?: (cb: () => void) => { finished: Promise<void> } }
const canViewTransition = () => !!(document as VTDoc).startViewTransition && !reducedMotion()

/** Run a React state change inside a View Transition (falls back to a plain update). */
export function viewTransition(update: () => void, cls?: string): Promise<void> {
  if (!canViewTransition()) {
    update()
    return Promise.resolve()
  }
  const root = document.documentElement
  if (cls) root.classList.add(cls)
  const t = (document as VTDoc).startViewTransition!(() => flushSync(update))
  return t.finished.catch(() => {}).finally(() => { if (cls) root.classList.remove(cls) })
}

/** Tab switch: content slides in from the side of the tab you picked. */
export function slideTabs(fromIndex: number, toIndex: number, update: () => void) {
  if (fromIndex === toIndex) return update()
  document.documentElement.dataset.dir = toIndex > fromIndex ? 'fwd' : 'back'
  void viewTransition(update, 'vt-tabs')
}

/**
 * Template pick: the small card grows into the live preview (shared-element morph).
 * Only on wide screens where the live preview is visible.
 */
export function morphTemplate(card: HTMLElement, update: () => void) {
  const mini = card.querySelector<HTMLElement>('.tpl-mini .paper')
  const target = document.querySelector<HTMLElement>('.right .paper')
  if (!canViewTransition() || !mini || !target || target.offsetParent === null) return update()
  mini.style.viewTransitionName = 'tpl-morph'
  let next: HTMLElement | null = null
  const root = document.documentElement
  root.classList.add('vt-morph')
  const t = (document as VTDoc).startViewTransition!(() => {
    flushSync(update)
    mini.style.viewTransitionName = ''
    next = document.querySelector<HTMLElement>('.right .paper')
    if (next) next.style.viewTransitionName = 'tpl-morph'
  })
  t.finished.catch(() => {}).finally(() => {
    if (next) next.style.viewTransitionName = ''
    root.classList.remove('vt-morph')
  })
}

/** Download: a copy of the page flies in an arc into the download button. */
export function flyToButton(button: HTMLElement | null) {
  const paper = document.querySelector<HTMLElement>('.right .paper')
  if (!button || !paper || paper.offsetParent === null || reducedMotion() || !paper.animate) return
  const from = paper.getBoundingClientRect()
  const to = button.getBoundingClientRect()
  // only the visible part of the page, so the ghost is not taller than the screen
  const h = Math.min(from.height, innerHeight - Math.max(0, from.top))
  const ghost = document.createElement('div')
  ghost.className = 'fly-ghost'
  ghost.style.cssText = `left:${from.left}px;top:${Math.max(0, from.top)}px;width:${from.width}px;height:${h}px`
  ghost.appendChild(paper.cloneNode(true))
  document.body.appendChild(ghost)
  const dx = to.left + to.width / 2 - (from.left + from.width / 2)
  const dy = to.top + to.height / 2 - (Math.max(0, from.top) + h / 2)
  const s = Math.max(0.04, 36 / from.width)
  const anim = ghost.animate(
    [
      { transform: 'translate(0,0) scale(1) rotate(0deg)', opacity: 1, borderRadius: '4px' },
      { transform: `translate(${dx * 0.45}px, ${dy * 0.45 - 70}px) scale(${0.42}) rotate(-6deg)`, opacity: 1, offset: 0.45 },
      { transform: `translate(${dx}px, ${dy}px) scale(${s}) rotate(4deg)`, opacity: 0.2, borderRadius: '40px' },
    ],
    { duration: 760, easing: 'cubic-bezier(0.65, 0, 0.35, 1)' },
  )
  anim.finished.catch(() => {}).finally(() => {
    ghost.remove()
    button.animate(
      [{ transform: 'scale(1)' }, { transform: 'scale(1.08)' }, { transform: 'scale(0.98)' }, { transform: 'scale(1)' }],
      { duration: 420, easing: 'cubic-bezier(0.34, 1.36, 0.64, 1)' },
    )
  })
}

/* ---------- ATS scanner ---------- */

type HL = { add: (r: Range) => void; clear: () => void }
type HLRegistry = { set: (n: string, h: HL) => void; delete: (n: string) => void }
const highlights = (): { reg: HLRegistry; make: () => HL } | null => {
  const reg = (globalThis as unknown as { CSS?: { highlights?: HLRegistry } }).CSS?.highlights
  const Ctor = (globalThis as unknown as { Highlight?: new () => HL }).Highlight
  return reg && Ctor ? { reg, make: () => new Ctor() } : null
}

let scanning = false

/** Find every occurrence of the given terms inside an element, as DOM Ranges. */
function findRanges(root: HTMLElement, terms: string[]): Range[] {
  if (!terms.length) return []
  const esc = terms
    .map((t) => t.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'))
    .sort((a, b) => b.length - a.length)
  const re = new RegExp(`(?<![a-z0-9+#])(?:${esc.join('|')})(?:s|es)?(?![a-z0-9+#])`, 'gi')
  const out: Range[] = []
  const walker = document.createTreeWalker(root, NodeFilter.SHOW_TEXT)
  for (let n = walker.nextNode(); n; n = walker.nextNode()) {
    const text = n.nodeValue ?? ''
    for (const m of text.matchAll(re)) {
      const r = document.createRange()
      r.setStart(n, m.index!)
      r.setEnd(n, m.index! + m[0].length)
      out.push(r)
    }
  }
  return out
}

/**
 * "Watch the ATS read your resume": a beam sweeps down the live preview and
 * every matched job keyword lights up as the beam passes it, with a live count.
 */
export function atsScan(terms: string[]) {
  const paper = document.querySelector<HTMLElement>('.right .paper') ?? document.querySelector<HTMLElement>('.mobile-preview .paper')
  if (!paper || paper.offsetParent === null || scanning || reducedMotion()) return
  const box = paper.getBoundingClientRect()
  const top = Math.max(box.top, 70)
  const bottom = Math.min(box.bottom, innerHeight - 8)
  if (bottom - top < 80) return
  scanning = true

  const ranges = findRanges(paper, terms).map((r) => ({ r, y: r.getBoundingClientRect().top }))
  const hl = highlights()
  const hit = hl?.make()
  if (hl && hit) hl.reg.set('ats-hit', hit)

  const beam = document.createElement('div')
  beam.className = 'ats-beam'
  beam.style.cssText = `left:${box.left}px;width:${box.width}px;top:${top}px`
  const line = document.createElement('i')
  const tag = document.createElement('span')
  tag.className = 'ats-beam-label'
  const label = document.createElement('b')
  label.textContent = '0'
  tag.append('Scanning… ', label, ' keywords')
  beam.append(line, tag)
  document.body.appendChild(beam)

  const dur = 1500
  const start = performance.now()
  let shown = 0
  const step = (now: number) => {
    const p = Math.min(1, (now - start) / dur)
    const e = p < 0.5 ? 2 * p * p : 1 - Math.pow(-2 * p + 2, 2) / 2 // ease-in-out
    const y = top + (bottom - top) * e
    beam.style.transform = `translateY(${y - top}px)`
    for (const it of ranges) {
      if (it.y <= y && !(it as { on?: boolean }).on) {
        ;(it as { on?: boolean }).on = true
        hit?.add(it.r)
        shown++
      }
    }
    label.textContent = String(shown)
    if (p < 1) return void requestAnimationFrame(step)
    // anything below the visible area still counts
    const total = ranges.length
    label.textContent = String(total)
    tag.replaceChildren('✓ ', label, ` keyword match${total === 1 ? '' : 'es'} found`)
    beam.classList.add('done')
    setTimeout(() => {
      beam.remove()
      scanning = false
    }, 1400)
    setTimeout(() => hl?.reg.delete('ats-hit'), 2600)
  }
  requestAnimationFrame(step)
}

/* ---------- cursor spotlight on cards ---------- */

const SPOT = '.section, .cat, .kw, .ai-fix, .jd, .score-card, .import-card, .strength, .design, .tpl-hero'

/** One listener for the whole app: the card under the mouse gets a soft light that follows the cursor. */
export function installSpotlight() {
  if (typeof window === 'undefined' || !matchMedia('(hover: hover) and (pointer: fine)').matches) return () => {}
  let last: HTMLElement | null = null
  const onMove = (e: PointerEvent) => {
    const el = (e.target as Element | null)?.closest?.<HTMLElement>(SPOT) ?? null
    if (last && last !== el) last.classList.remove('spot-on')
    last = el
    if (!el) return
    const b = el.getBoundingClientRect()
    el.style.setProperty('--mx', `${e.clientX - b.left}px`)
    el.style.setProperty('--my', `${e.clientY - b.top}px`)
    el.classList.add('spot-on')
  }
  const onLeave = () => { last?.classList.remove('spot-on'); last = null }
  document.addEventListener('pointermove', onMove, { passive: true })
  document.addEventListener('pointerleave', onLeave)
  return () => {
    document.removeEventListener('pointermove', onMove)
    document.removeEventListener('pointerleave', onLeave)
  }
}
