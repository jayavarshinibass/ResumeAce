import { useEffect, useRef, useState, type PointerEvent as RPointerEvent, type ReactNode } from 'react'

const reduced = () => typeof matchMedia !== 'undefined' && matchMedia('(prefers-reduced-motion: reduce)').matches

/**
 * A number that counts to its new value instead of jumping.
 * Its own tiny component, so only this text re-renders each frame, not the whole app.
 */
export function CountUp({ value, ms = 650, start }: { value: number; ms?: number; start?: number }) {
  const [shown, setShown] = useState(reduced() ? value : start ?? value)
  const from = useRef(reduced() ? value : start ?? value)

  useEffect(() => {
    if (reduced() || from.current === value) {
      from.current = value
      setShown(value)
      return
    }
    const a = from.current
    const start = performance.now()
    let raf = 0
    const tick = (now: number) => {
      const p = Math.min(1, (now - start) / ms)
      const eased = 1 - Math.pow(1 - p, 3) // ease-out cubic
      const cur = Math.round(a + (value - a) * eased)
      from.current = cur
      setShown(cur)
      if (p < 1) raf = requestAnimationFrame(tick)
    }
    raf = requestAnimationFrame(tick)
    return () => cancelAnimationFrame(raf)
  }, [value, ms])

  return <>{shown}</>
}

/**
 * Destructive action guarded by press-and-hold: a fill sweeps across while held
 * (slow, linear: it is a progress bar) and snaps back fast on release.
 * Works with pointer and with Enter/Space held on the keyboard.
 */
export function HoldButton(props: { onConfirm: () => void; ms?: number; className?: string; children: ReactNode }) {
  const ms = props.ms ?? 1200
  const [holding, setHolding] = useState(false)
  const timer = useRef<number | undefined>(undefined)

  const start = () => {
    window.clearTimeout(timer.current)
    setHolding(true)
    timer.current = window.setTimeout(() => {
      setHolding(false)
      props.onConfirm()
    }, ms)
  }
  const cancel = () => {
    window.clearTimeout(timer.current)
    setHolding(false)
  }
  useEffect(() => () => window.clearTimeout(timer.current), [])

  return (
    <button
      role="menuitem"
      className={`hold ${holding ? 'holding' : ''} ${props.className ?? ''}`}
      style={{ ['--hold-ms' as string]: `${ms}ms` }}
      onPointerDown={(e) => { if (e.button === 0) start() }}
      onPointerUp={cancel}
      onPointerLeave={cancel}
      onPointerCancel={cancel}
      onKeyDown={(e) => { if ((e.key === 'Enter' || e.key === ' ') && !e.repeat) { e.preventDefault(); start() } }}
      onKeyUp={cancel}
      onBlur={cancel}
      onClick={(e) => e.stopPropagation()}
      onContextMenu={(e) => e.preventDefault()}
    >
      <span className="hold-fill" aria-hidden="true" />
      {props.children}
    </button>
  )
}

const CONFETTI_COLORS = ['#2348a8', '#3b6fe0', '#16a34a', '#f59e0b', '#ec4899', '#8b5cf6', '#06b6d4']

/**
 * A short confetti burst for real wins (score jumps, crossing 90).
 * Pure CSS: each piece gets a random direction / spin through custom properties.
 * Mount it with a new `key` to fire again. Nothing renders when motion is reduced.
 */
export function Confetti({ count = 26 }: { count?: number }) {
  const [pieces] = useState(() =>
    Array.from({ length: count }, (_, i) => {
      const angle = (Math.PI * 2 * i) / count + Math.random() * 0.5
      const dist = 46 + Math.random() * 62
      return {
        x: Math.cos(angle) * dist,
        y: Math.sin(angle) * dist * 0.8 - 18,
        r: Math.round(Math.random() * 540 - 270),
        c: CONFETTI_COLORS[i % CONFETTI_COLORS.length],
        d: Math.round(Math.random() * 90),
        round: i % 3 === 0,
      }
    }),
  )
  const [done, setDone] = useState(false)
  useEffect(() => {
    const t = setTimeout(() => setDone(true), 1300)
    return () => clearTimeout(t)
  }, [])
  if (done || reduced()) return null
  return (
    <span className="confetti" aria-hidden="true">
      {pieces.map((p, i) => (
        <i
          key={i}
          className={p.round ? 'round' : ''}
          style={{ ['--x' as string]: `${p.x}px`, ['--y' as string]: `${p.y}px`, ['--r' as string]: `${p.r}deg`, ['--d' as string]: `${p.d}ms`, background: p.c }}
        />
      ))}
    </span>
  )
}

/**
 * Pointer handlers for a gentle 3D tilt toward the cursor (mouse only).
 * Writes the transform straight onto the element, no re-render.
 */
export const tilt = {
  onPointerMove(e: RPointerEvent<HTMLElement>) {
    if (e.pointerType !== 'mouse' || reduced()) return
    const el = e.currentTarget
    const b = el.getBoundingClientRect()
    const px = (e.clientX - b.left) / b.width - 0.5
    const py = (e.clientY - b.top) / b.height - 0.5
    el.style.transform = `perspective(700px) rotateX(${(-py * 6).toFixed(2)}deg) rotateY(${(px * 6).toFixed(2)}deg) translateY(-3px)`
    el.style.setProperty('--gx', `${((px + 0.5) * 100).toFixed(1)}%`)
    el.style.setProperty('--gy', `${((py + 0.5) * 100).toFixed(1)}%`)
  },
  onPointerLeave(e: RPointerEvent<HTMLElement>) {
    e.currentTarget.style.transform = ''
  },
}
