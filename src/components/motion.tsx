import { useEffect, useRef, useState, type ReactNode } from 'react'

const reduced = () => typeof matchMedia !== 'undefined' && matchMedia('(prefers-reduced-motion: reduce)').matches

/**
 * A number that counts to its new value instead of jumping.
 * Its own tiny component, so only this text re-renders each frame, not the whole app.
 */
export function CountUp({ value, ms = 650 }: { value: number; ms?: number }) {
  const [shown, setShown] = useState(value)
  const from = useRef(value)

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
