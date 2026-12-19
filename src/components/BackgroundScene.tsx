import { useEffect, useRef } from 'react'

/**
 * Animated background that plays like a looping video, themed to the app:
 * little resume pages float up at different depths, an ATS scan line passes
 * over them now and then, and job keywords drift by and get "matched" (turn
 * green with a tick). Drawn on one canvas behind everything.
 *
 * Kept cheap: ~30 fps, device-pixel-ratio capped, pauses when the tab is
 * hidden, and draws a single still frame when the user prefers reduced motion.
 */

const KEYWORDS = [
  'React', 'Python', 'SQL', 'AWS', 'Leadership', 'Agile', 'TypeScript', 'Node.js', 'Docker', 'Excel',
  'Communication', 'Java', 'Figma', 'REST APIs', 'Power BI', 'Git', 'CI/CD', 'Machine Learning', 'Sales', 'Kubernetes',
]
const ACCENTS = ['#2348a8', '#3b6fe0', '#8b5cf6', '#0e9f6e', '#ec4899', '#f59e0b']

interface Sheet { x: number; y: number; z: number; rot: number; vr: number; accent: string; lines: number[]; scan: number }
interface Chip { x: number; y: number; z: number; vx: number; vy: number; text: string; w: number; match: number; next: number }

const rand = (a: number, b: number) => a + Math.random() * (b - a)

export default function BackgroundScene() {
  const ref = useRef<HTMLCanvasElement>(null)

  useEffect(() => {
    const canvas = ref.current!
    const ctx = canvas.getContext('2d')!
    const reduced = matchMedia('(prefers-reduced-motion: reduce)').matches
    let W = 0, H = 0, dpr = 1
    let sheets: Sheet[] = []
    let chips: Chip[] = []
    const mouse = { x: 0, y: 0, tx: 0, ty: 0 }

    function makeSheet(anyY: boolean): Sheet {
      const z = rand(0.35, 1)
      return {
        x: rand(-40, W + 40), y: anyY ? rand(-100, H + 100) : H + rand(80, 260), z,
        rot: rand(-0.35, 0.35), vr: rand(-0.0015, 0.0015),
        accent: ACCENTS[Math.floor(Math.random() * ACCENTS.length)],
        lines: Array.from({ length: 7 }, () => rand(0.45, 1)),
        scan: Math.random() < 0.5 ? rand(0, 400) : -1,
      }
    }
    function makeChip(anyPos: boolean): Chip {
      const text = KEYWORDS[Math.floor(Math.random() * KEYWORDS.length)]
      ctx.font = '600 12px Inter, system-ui, sans-serif'
      return {
        x: anyPos ? rand(0, W) : rand(-60, W + 60), y: anyPos ? rand(0, H) : H + 30, z: rand(0.45, 1),
        vx: rand(-0.12, 0.12), vy: rand(-0.35, -0.12), text, w: ctx.measureText(text).width + 22,
        match: 0, next: rand(60, 520),
      }
    }

    function resize() {
      dpr = Math.min(1.5, devicePixelRatio || 1)
      W = innerWidth; H = innerHeight
      canvas.width = W * dpr; canvas.height = H * dpr
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0)
      const area = (W * H) / (1440 * 900)
      const nSheets = Math.round(Math.max(5, Math.min(14, 11 * area)))
      const nChips = Math.round(Math.max(6, Math.min(20, 16 * area)))
      sheets = Array.from({ length: nSheets }, () => makeSheet(true)).sort((a, b) => a.z - b.z)
      chips = Array.from({ length: nChips }, () => makeChip(true))
    }

    function roundRect(x: number, y: number, w: number, h: number, r: number) {
      ctx.beginPath()
      ctx.moveTo(x + r, y)
      ctx.arcTo(x + w, y, x + w, y + h, r)
      ctx.arcTo(x + w, y + h, x, y + h, r)
      ctx.arcTo(x, y + h, x, y, r)
      ctx.arcTo(x, y, x + w, y, r)
      ctx.closePath()
    }

    function drawSheet(s: Sheet) {
      const w = 92 * s.z, h = 124 * s.z
      const px = s.x + mouse.x * 26 * s.z, py = s.y + mouse.y * 18 * s.z
      ctx.save()
      ctx.translate(px, py)
      ctx.rotate(s.rot)
      ctx.globalAlpha = 0.18 + 0.5 * s.z
      // page
      ctx.shadowColor = 'rgba(30, 50, 110, 0.18)'
      ctx.shadowBlur = 18 * s.z
      ctx.shadowOffsetY = 6 * s.z
      roundRect(-w / 2, -h / 2, w, h, 6 * s.z)
      ctx.fillStyle = '#ffffff'
      ctx.fill()
      ctx.shadowColor = 'transparent'
      // header: name bar + accent rule
      const pad = 10 * s.z
      ctx.fillStyle = s.accent
      roundRect(-w / 2 + pad, -h / 2 + pad, w * 0.5, 6 * s.z, 3 * s.z); ctx.fill()
      ctx.globalAlpha *= 0.55
      ctx.fillRect(-w / 2 + pad, -h / 2 + pad + 11 * s.z, w - pad * 2, 1.4 * s.z)
      ctx.globalAlpha /= 0.55
      // text lines; during a scan the lines above the beam turn green
      const scanY = s.scan >= 0 && s.scan < 140 ? -h / 2 + (s.scan / 140) * h : null
      s.lines.forEach((len, i) => {
        const ly = -h / 2 + pad + 22 * s.z + i * 12.5 * s.z
        const scanned = scanY !== null && ly < scanY
        ctx.fillStyle = scanned ? 'rgba(22, 163, 74, 0.75)' : 'rgba(100, 116, 139, 0.35)'
        roundRect(-w / 2 + pad, ly, (w - pad * 2) * len, 3.6 * s.z, 1.8 * s.z)
        ctx.fill()
      })
      // the scan beam itself
      if (scanY !== null) {
        const g = ctx.createLinearGradient(0, scanY - 18 * s.z, 0, scanY)
        g.addColorStop(0, 'rgba(74, 222, 128, 0)')
        g.addColorStop(1, 'rgba(74, 222, 128, 0.35)')
        ctx.fillStyle = g
        ctx.fillRect(-w / 2, scanY - 18 * s.z, w, 18 * s.z)
        ctx.fillStyle = 'rgba(34, 197, 94, 0.9)'
        ctx.fillRect(-w / 2 - 3, scanY - 1, w + 6, 2)
      }
      // after a scan: green check badge
      if (s.scan >= 140 && s.scan < 300) {
        const t = Math.min(1, (s.scan - 140) / 18)
        const r = 9 * s.z * (0.6 + 0.4 * t)
        ctx.globalAlpha *= t
        ctx.fillStyle = '#16a34a'
        ctx.beginPath(); ctx.arc(w / 2 - pad, h / 2 - pad, r, 0, Math.PI * 2); ctx.fill()
        ctx.strokeStyle = '#fff'; ctx.lineWidth = 1.8 * s.z; ctx.lineCap = 'round'; ctx.lineJoin = 'round'
        ctx.beginPath()
        ctx.moveTo(w / 2 - pad - r * 0.45, h / 2 - pad)
        ctx.lineTo(w / 2 - pad - r * 0.1, h / 2 - pad + r * 0.35)
        ctx.lineTo(w / 2 - pad + r * 0.45, h / 2 - pad - r * 0.35)
        ctx.stroke()
      }
      ctx.restore()
    }

    function drawChip(c: Chip) {
      const px = c.x + mouse.x * 40 * c.z, py = c.y + mouse.y * 28 * c.z
      const m = c.match > 0 ? Math.min(1, c.match / 14) * Math.min(1, (180 - c.match) / 30) : 0
      ctx.save()
      ctx.translate(px, py)
      const s = c.z * (1 + 0.08 * m)
      ctx.scale(s, s)
      ctx.globalAlpha = 0.25 + 0.55 * c.z
      const w = c.w + (m > 0 ? 14 : 0), h = 24
      roundRect(-w / 2, -h / 2, w, h, 12)
      ctx.fillStyle = m > 0 ? `rgba(220, 252, 231, ${0.75 + 0.25 * m})` : 'rgba(255, 255, 255, 0.85)'
      ctx.fill()
      ctx.lineWidth = 1
      ctx.strokeStyle = m > 0 ? `rgba(22, 163, 74, ${0.35 + 0.5 * m})` : 'rgba(35, 72, 168, 0.22)'
      ctx.stroke()
      if (m > 0) {
        ctx.shadowColor = `rgba(34, 197, 94, ${0.5 * m})`
        ctx.shadowBlur = 16 * m
        ctx.stroke()
        ctx.shadowColor = 'transparent'
      }
      ctx.font = '600 12px Inter, system-ui, sans-serif'
      ctx.textBaseline = 'middle'
      ctx.fillStyle = m > 0 ? '#15803d' : '#2348a8'
      const tx = -w / 2 + 11
      if (m > 0) ctx.fillText('✓', tx, 1)
      ctx.fillText(c.text, tx + (m > 0 ? 14 : 0), 1)
      ctx.restore()
    }

    function step() {
      mouse.x += (mouse.tx - mouse.x) * 0.05
      mouse.y += (mouse.ty - mouse.y) * 0.05
      for (let i = 0; i < sheets.length; i++) {
        const s = sheets[i]
        s.y -= 0.32 * s.z + 0.08
        s.rot += s.vr
        if (s.scan >= 0) s.scan += 1
        if (s.scan > 300) s.scan = -1
        if (s.scan < 0 && Math.random() < 0.0016) s.scan = 0
        if (s.y < -160) sheets[i] = makeSheet(false)
      }
      sheets.sort((a, b) => a.z - b.z)
      for (let i = 0; i < chips.length; i++) {
        const c = chips[i]
        c.x += c.vx; c.y += c.vy * c.z
        if (c.match > 0) { c.match += 1; if (c.match > 180) c.match = 0 }
        else if (--c.next <= 0) { c.match = 1; c.next = rand(300, 900) }
        if (c.y < -40 || c.x < -120 || c.x > W + 120) chips[i] = makeChip(false)
      }
    }

    function draw() {
      ctx.clearRect(0, 0, W, H)
      // far sheets first, chips mixed in by depth
      const far = sheets.filter((s) => s.z < 0.65)
      const near = sheets.filter((s) => s.z >= 0.65)
      far.forEach(drawSheet)
      chips.filter((c) => c.z < 0.7).forEach(drawChip)
      near.forEach(drawSheet)
      chips.filter((c) => c.z >= 0.7).forEach(drawChip)
    }

    resize()
    let raf = 0
    let last = 0
    const loop = (now: number) => {
      raf = requestAnimationFrame(loop)
      if (now - last < 1000 / 30) return
      last = now
      step()
      draw()
    }
    const start = () => { if (!raf && !reduced) raf = requestAnimationFrame(loop) }
    const stop = () => { cancelAnimationFrame(raf); raf = 0 }
    const onVis = () => (document.hidden ? stop() : start())
    const onMove = (e: PointerEvent) => {
      mouse.tx = (e.clientX / W - 0.5) * 2
      mouse.ty = (e.clientY / H - 0.5) * 2
    }
    const onResize = () => { resize(); if (reduced) draw() }

    draw()
    start()
    addEventListener('resize', onResize)
    document.addEventListener('visibilitychange', onVis)
    if (!reduced) addEventListener('pointermove', onMove, { passive: true })
    return () => {
      stop()
      removeEventListener('resize', onResize)
      document.removeEventListener('visibilitychange', onVis)
      removeEventListener('pointermove', onMove)
    }
  }, [])

  return <canvas ref={ref} className="bg-scene" aria-hidden="true" />
}
