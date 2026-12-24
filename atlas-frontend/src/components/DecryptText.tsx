import { useEffect, useState } from 'react'
import { useReducedMotion } from 'framer-motion'

// Original text effect: characters settle one by one from random glyphs into the real text.
// With reduced motion on, the text simply appears.
const GLYPHS = '#%&@01<>/\\=+*?'

export function DecryptText({
  text,
  duration = 900,
  className,
}: {
  text: string
  duration?: number
  className?: string
}) {
  const reduce = useReducedMotion()
  const [shown, setShown] = useState<string>(reduce ? text : '')

  useEffect(() => {
    if (reduce) return
    const steps = Math.max(1, Math.round(duration / 40))
    let step = 0
    const id = window.setInterval(() => {
      step += 1
      const settled = Math.floor((step / steps) * text.length)
      const next = text
        .split('')
        .map((ch, i) => {
          if (i < settled || ch === ' ') return ch
          return GLYPHS[Math.floor(Math.random() * GLYPHS.length)]
        })
        .join('')
      setShown(step >= steps ? text : next)
      if (step >= steps) window.clearInterval(id)
    }, 40)
    return () => window.clearInterval(id)
  }, [text, duration, reduce])

  return (
    <span className={className} aria-label={text}>
      <span aria-hidden="true">{shown || <span className="opacity-0">{text}</span>}</span>
    </span>
  )
}
