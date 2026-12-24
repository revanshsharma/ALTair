import { useEffect, useState } from 'react'
import { useApp } from '../context/appContext'
import { Pill } from './ui'
import { COUNTER_EVENT, getCounters } from '../lib/activity'
import { providerLabel } from '../lib/labels'

// Top bar: brand, current place, connection mode and a clock. Below it, the telemetry ticker.
export function StatusBar({ place, isDemo }: { place: string; isDemo: boolean }) {
  const [now, setNow] = useState(() => new Date())

  useEffect(() => {
    const id = window.setInterval(() => setNow(new Date()), 1000)
    return () => window.clearInterval(id)
  }, [])

  return (
    <header className="sticky top-0 z-30 border-b border-verdigris/30 bg-void/80 backdrop-blur">
      <div className="flex flex-wrap items-center justify-between gap-2 px-3 py-2 md:px-6">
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
      </div>
      <Ticker isDemo={isDemo} />
    </header>
  )
}

interface Health {
  ok: boolean
  ms: number
  status: string
}

// Telemetry ticker: server answer time, provider and this page's counters. In demo mode the
// values come from the mock client and the line says so.
function Ticker({ isDemo }: { isDemo: boolean }) {
  const { api, prefs } = useApp()
  const [health, setHealth] = useState<Health | null>(null)
  const [provider, setProvider] = useState<string | null>(null)
  const [, setTick] = useState(0)

  useEffect(() => {
    const onCounter = () => setTick((n) => n + 1)
    window.addEventListener(COUNTER_EVENT, onCounter)
    return () => window.removeEventListener(COUNTER_EVENT, onCounter)
  }, [])

  useEffect(() => {
    let live = true
    const poll = () => {
      if (document.hidden) return
      const t0 = performance.now()
      api
        .health()
        .then((h) => {
          if (live) setHealth({ ok: true, ms: Math.round(performance.now() - t0), status: h.status })
        })
        .catch(() => {
          if (live) setHealth({ ok: false, ms: 0, status: 'unreachable' })
        })
      api
        .settings()
        .then((s) => {
          if (live) setProvider(s.active_provider)
        })
        .catch(() => {
          // Provider name is optional in the ticker.
        })
    }
    poll()
    const id = window.setInterval(poll, 20000)
    return () => {
      live = false
      window.clearInterval(id)
    }
  }, [api])

  const c = getCounters()
  const apiText = health ? (health.ok ? `${health.status}, ${health.ms} ms` : 'not reachable') : 'checking'

  return (
    <div aria-label="Status ticker" className="flex flex-wrap items-center gap-x-4 gap-y-1 border-t border-verdigris/15 px-3 py-1 font-hud text-xs text-muted md:px-6">
      <span>API: {apiText}</span>
      <span>Provider: {providerLabel(provider)}</span>
      <span>
        Commands {c.commands} · Chats {c.chats} · Modules {c.modules}
      </span>
      {prefs.effects ? null : <span>Effects off</span>}
      {isDemo ? <span className="text-brass">Demo ticker: simulated values, nothing is live</span> : null}
    </div>
  )
}
