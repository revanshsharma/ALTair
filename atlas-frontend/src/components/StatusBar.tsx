import { useEffect, useState } from 'react'
import { Pill } from './ui'

// Top bar: brand, current place, connection mode and a clock.
export function StatusBar({ place, isDemo }: { place: string; isDemo: boolean }) {
  const [now, setNow] = useState(() => new Date())

  useEffect(() => {
    const id = window.setInterval(() => setNow(new Date()), 1000)
    return () => window.clearInterval(id)
  }, [])

  return (
    <header className="flex flex-wrap items-center justify-between gap-2 border-b border-verdigris/30 bg-void/70 px-3 py-2 backdrop-blur md:px-6">
      <div className="flex items-center gap-3">
        <span className="display glow-text text-lg text-hud">ATLAS</span>
        <span className="hidden text-muted sm:inline">/</span>
        <span className="text-sm text-ink" aria-live="polite">
          {place}
        </span>
      </div>
      <div className="flex items-center gap-3">
        {isDemo ? <Pill tone="brass">DEMO MODE</Pill> : <Pill tone="hud">LIVE</Pill>}
        <time dateTime={now.toISOString()} className="text-xs tabular-nums text-muted">
          {now.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit', second: '2-digit' })}
        </time>
      </div>
    </header>
  )
}
