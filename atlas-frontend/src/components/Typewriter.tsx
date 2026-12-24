import { useEffect, useState } from 'react'
import { useReducedMotion } from 'framer-motion'

// Reveals a reply one piece at a time, like a stream. Reduced motion shows it all at once.
export function Typewriter({ text, onDone }: { text: string; onDone?: () => void }) {
  const reduce = useReducedMotion()
  const [count, setCount] = useState(reduce ? text.length : 0)

  useEffect(() => {
    if (count >= text.length) {
      onDone?.()
      return
    }
    const step = Math.max(1, Math.ceil(text.length / 120))
    const id = window.setTimeout(() => setCount((n) => Math.min(text.length, n + step)), 18)
    return () => window.clearTimeout(id)
  }, [count, text, onDone])

  return (
    <span>
      {text.slice(0, count)}
      {count < text.length ? <span aria-hidden="true" className="blink text-hud">_</span> : null}
    </span>
  )
}
