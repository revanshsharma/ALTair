import { useEffect, useRef } from 'react'
import { useReducedMotion } from 'framer-motion'

// Cursor reticle. A ring follows the pointer with a little lag and grows over buttons and links.
// Only for fine pointers (mouse, trackpad) and only when reduced motion is off.
export function Reticle({ active }: { active: boolean }) {
  const ref = useRef<HTMLDivElement>(null)
  const reduce = useReducedMotion()
  const on = active && !reduce

  useEffect(() => {
    if (!on) return
    if (!window.matchMedia('(pointer: fine)').matches) return
    const el = ref.current
    if (!el) return

    let tx = -100
    let ty = -100
    let x = -100
    let y = -100
    let grow = false
    let raf = 0
    document.documentElement.classList.add('has-reticle')

    el.style.opacity = '0'
    const move = (e: PointerEvent) => {
      el.style.opacity = '1'
      tx = e.clientX
      ty = e.clientY
      const target = e.target as Element | null
      grow = Boolean(target?.closest?.('a, button, [role="button"], select, input, textarea'))
    }
    const loop = () => {
      x += (tx - x) * 0.25
      y += (ty - y) * 0.25
      el.style.transform = `translate3d(${x - 14}px, ${y - 14}px, 0) scale(${grow ? 1.6 : 1})`
      raf = window.requestAnimationFrame(loop)
    }
    window.addEventListener('pointermove', move, { passive: true })
    raf = window.requestAnimationFrame(loop)
    return () => {
      window.cancelAnimationFrame(raf)
      window.removeEventListener('pointermove', move)
      document.documentElement.classList.remove('has-reticle')
    }
  }, [on])

  if (!on) return null
  return (
    <div
      ref={ref}
      aria-hidden="true"
      className="pointer-events-none fixed left-0 top-0 z-[60] h-7 w-7 rounded-full border border-hud/80 shadow-[0_0_12px_rgba(124,255,178,0.5)] transition-transform duration-150"
    >
      <span className="absolute left-1/2 top-1/2 h-1 w-1 -translate-x-1/2 -translate-y-1/2 rounded-full bg-hud" />
    </div>
  )
}
