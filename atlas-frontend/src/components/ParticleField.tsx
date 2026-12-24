import { useEffect, useRef } from 'react'
import { useReducedMotion } from 'framer-motion'

// Original particle drift on a canvas. Off when the member prefers reduced motion.
interface Particle {
  x: number
  y: number
  vx: number
  vy: number
  r: number
  a: number
}

export function ParticleField({ count = 60 }: { count?: number }) {
  const ref = useRef<HTMLCanvasElement>(null)
  const reduce = useReducedMotion()

  useEffect(() => {
    if (reduce) return
    const canvas = ref.current
    if (!canvas) return
    const ctx = canvas.getContext('2d')
    if (!ctx) return

    let width = 0
    let height = 0
    let particles: Particle[] = []
    let frame = 0

    const seed = (): Particle[] =>
      Array.from({ length: count }, () => ({
        x: Math.random() * width,
        y: Math.random() * height,
        vx: (Math.random() - 0.5) * 0.15,
        vy: -0.05 - Math.random() * 0.2,
        r: 0.6 + Math.random() * 1.6,
        a: 0.2 + Math.random() * 0.5,
      }))

    const resize = () => {
      const dpr = 1
      width = window.innerWidth
      height = window.innerHeight
      canvas.width = Math.floor(width * dpr)
      canvas.height = Math.floor(height * dpr)
      canvas.style.width = `${width}px`
      canvas.style.height = `${height}px`
      particles = seed()
    }

    const tick = () => {
      ctx.clearRect(0, 0, width, height)
      for (const p of particles) {
        p.x += p.vx
        p.y += p.vy
        if (p.y < -4) {
          p.y = height + 4
          p.x = Math.random() * width
        }
        if (p.x < -4) p.x = width + 4
        if (p.x > width + 4) p.x = -4
        ctx.beginPath()
        ctx.fillStyle = `rgba(124, 255, 178, ${p.a})`
        ctx.arc(p.x, p.y, p.r, 0, Math.PI * 2)
        ctx.fill()
      }
      frame = window.requestAnimationFrame(tick)
    }

    resize()
    window.addEventListener('resize', resize)
    frame = window.requestAnimationFrame(tick)
    return () => {
      window.cancelAnimationFrame(frame)
      window.removeEventListener('resize', resize)
    }
  }, [count, reduce])

  if (reduce) return null
  return <canvas ref={ref} aria-hidden="true" className="pointer-events-none fixed inset-0 opacity-70" />
}
