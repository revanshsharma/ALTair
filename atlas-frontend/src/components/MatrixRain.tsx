import { useEffect, useRef } from 'react'
import { useReducedMotion } from 'framer-motion'
import { ACTIVITY_EVENT } from '../lib/activity'

// Code rain on a canvas. The columns near the pointer turn brass, and the rain gets brighter while
// Atlas is working out an answer. It stops when the tab is hidden and when reduced motion is on.
const GLYPHS = '01ATLAS<>/\\|{}[]#*+-'
const FONT = 14
const FRAME_MS = 60

export function MatrixRain({ active }: { active: boolean }) {
  const ref = useRef<HTMLCanvasElement>(null)
  const reduce = useReducedMotion()
  const on = active && !reduce

  useEffect(() => {
    if (!on) return
    const canvas = ref.current
    const ctx = canvas?.getContext('2d')
    if (!canvas || !ctx) return

    let width = 0
    let height = 0
    let drops: number[] = []
    let raf = 0
    let last = 0
    let level = 0
    let pointerX = -1000
    let pointerY = -1000

    const resize = () => {
      width = window.innerWidth
      height = window.innerHeight
      canvas.width = width
      canvas.height = height
      const cols = Math.ceil(width / FONT)
      drops = Array.from({ length: cols }, () => Math.random() * (height / FONT))
    }

    const draw = (t: number) => {
      raf = window.requestAnimationFrame(draw)
      if (t - last < FRAME_MS) return
      last = t
      // Fade the old frame out by erasing a little alpha, so the canvas stays transparent.
      ctx.globalCompositeOperation = 'destination-out'
      ctx.fillStyle = 'rgba(0, 0, 0, 0.14)'
      ctx.fillRect(0, 0, width, height)
      ctx.globalCompositeOperation = 'source-over'
      ctx.font = `${FONT}px monospace`
      const boost = level
      for (let i = 0; i < drops.length; i++) {
        const x = i * FONT
        const y = drops[i] * FONT
        const near = Math.abs(x - pointerX) < 56 && Math.abs(y - pointerY) < 110
        ctx.fillStyle = near
          ? 'rgba(212, 178, 94, 0.95)'
          : `rgba(124, 255, 178, ${(0.3 + boost * 0.5).toFixed(3)})`
        ctx.fillText(GLYPHS.charAt(Math.floor(Math.random() * GLYPHS.length)), x, y)
        if (y > height && Math.random() > 0.975) drops[i] = 0
        drops[i] += near ? 0.7 : 0.35 + boost * 0.6
      }
    }

    const onMove = (e: PointerEvent) => {
      pointerX = e.clientX
      pointerY = e.clientY
    }
    const onActivity = (e: Event) => {
      level = (e as CustomEvent<number>).detail ?? 0
    }
    const onVisibility = () => {
      window.cancelAnimationFrame(raf)
      if (!document.hidden) raf = window.requestAnimationFrame(draw)
    }

    resize()
    window.addEventListener('resize', resize)
    window.addEventListener('pointermove', onMove, { passive: true })
    window.addEventListener(ACTIVITY_EVENT, onActivity)
    document.addEventListener('visibilitychange', onVisibility)
    if (!document.hidden) raf = window.requestAnimationFrame(draw)
    return () => {
      window.cancelAnimationFrame(raf)
      window.removeEventListener('resize', resize)
      window.removeEventListener('pointermove', onMove)
      window.removeEventListener(ACTIVITY_EVENT, onActivity)
      document.removeEventListener('visibilitychange', onVisibility)
    }
  }, [on])

  if (!on) return null
  return <canvas ref={ref} aria-hidden="true" className="pointer-events-none fixed inset-0 z-0 h-full w-full opacity-30" />
}
