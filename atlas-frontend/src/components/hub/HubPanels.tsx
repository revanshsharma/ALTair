import { useEffect, useState, type ReactNode } from 'react'
import { formatUptime } from '../../lib/hubNav'
import type { ModuleId } from '../../lib/modules'

// Loaded once per page, so the uptime counts from when the app opened.
const PAGE_START = Date.now()

function useNow(intervalMs: number): number {
  const [now, setNow] = useState(() => Date.now())
  useEffect(() => {
    const id = window.setInterval(() => setNow(Date.now()), intervalMs)
    return () => window.clearInterval(id)
  }, [intervalMs])
  return now
}

export function HubClock() {
  const now = useNow(1000)
  return (
    <span className="tabular-nums">
      {new Date(now).toLocaleTimeString('en-GB', { hour: '2-digit', minute: '2-digit', second: '2-digit' })}
    </span>
  )
}

export function HubUptime() {
  const now = useNow(1000)
  return <span className="tabular-nums">{formatUptime(now - PAGE_START)}</span>
}

export interface TelemetryRow {
  label: string
  value: ReactNode
  tone?: 'ok' | 'warn'
}

export function TelemetryPanel({ title, rows }: { title: string; rows: TelemetryRow[] }) {
  return (
    <section className="hub-panel hud-frame" aria-label={title}>
      <h2 className="hub-panel-title">{title}</h2>
      <dl className="flex flex-col gap-1.5">
        {rows.map((row) => (
          <div key={row.label} className="hub-row">
            <dt className="text-muted">{row.label}</dt>
            <dd className={row.tone === 'warn' ? 'text-alarm' : row.tone === 'ok' ? 'text-hud' : 'text-ink'}>{row.value}</dd>
          </div>
        ))}
      </dl>
    </section>
  )
}

export function ActivityTicker({ lines }: { lines: string[] }) {
  return (
    <section className="hub-panel hud-frame" aria-label="Activity log">
      <h2 className="hub-panel-title">Activity</h2>
      <ol className="hub-ticker" aria-live="off">
        {lines.map((line, i) => (
          <li key={`${i}-${line}`}>{line}</li>
        ))}
      </ol>
    </section>
  )
}

export interface PreviewModule {
  id: ModuleId
  label: string
  hint: string
  glyph: string
}

export function PreviewCard({
  module,
  index,
  total,
  status,
  onOpen,
  onPrev,
  onNext,
}: {
  module: PreviewModule
  index: number
  total: number
  status: string
  onOpen: () => void
  onPrev: () => void
  onNext: () => void
}) {
  return (
    <section className="hub-preview hud-frame" aria-label="Selected module">
      <div className="flex items-center gap-3">
        <span className="hub-preview-glyph" aria-hidden="true">{module.glyph}</span>
        <div className="min-w-0 flex-1">
          <p className="display text-lg text-brass">{module.label}</p>
          <p className="text-xs text-muted">Key {index + 1} of {total}</p>
        </div>
        <div className="flex gap-1.5 md:hidden">
          <button type="button" className="btn-quiet px-3 py-1 text-sm" aria-label="Previous module" onClick={onPrev}>
            &lt;
          </button>
          <button type="button" className="btn-quiet px-3 py-1 text-sm" aria-label="Next module" onClick={onNext}>
            &gt;
          </button>
        </div>
      </div>
      <p className="text-sm text-ink">{module.hint}</p>
      <p className="text-xs text-hud">Status: {status}</p>
      <button type="button" className="btn self-start" onClick={onOpen}>
        Open {module.label}
      </button>
    </section>
  )
}
