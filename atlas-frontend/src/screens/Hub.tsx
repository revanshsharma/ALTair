import { useCallback, useEffect, useRef, useState } from 'react'
import { useReducedMotion } from 'framer-motion'
import { useApp } from '../context/appContext'
import { errorText } from '../lib/errors'
import { MODULES, type ModuleId } from '../lib/modules'
import { ACTIVITY_EVENT, announceActivity } from '../lib/activity'
import { layoutForWidth, nodeStatus, ringPosition, ringRotation, stepSelection, type HubLayout } from '../lib/hubNav'
import { providerLabel } from '../lib/labels'
import { DemoBanner } from '../components/ui'
import { HubCore } from '../components/hub/HubCore'
import {
  ActivityTicker,
  HubClock,
  HubUptime,
  PreviewCard,
  TelemetryPanel,
  type TelemetryRow,
} from '../components/hub/HubPanels'
import DecryptedText from '../components/reactbits/DecryptedText'
import OrbitImages from '../components/reactbits/OrbitImages'
import { HubRadar } from '../components/hub/HubRadar'

// Share of the orbit radius the module nodes sit on (percent of the orbit box).
// Decorative module glyphs for the Orbit Images layer. The module buttons stay the real controls.
const ORBIT_IMAGES = MODULES.map(
  (m) =>
    `data:image/svg+xml,${encodeURIComponent(`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 64"><circle cx="32" cy="32" r="29" fill="#05080a" stroke="#7cffb2" stroke-width="2"/><text x="32" y="39" font-size="20" text-anchor="middle" fill="#d4b25e" font-family="monospace">${m.glyph}</text></svg>`)}`,
)
const RING_RADIUS = 44
const LAUNCH_MS = 450
const LOG_LINES = 6

function isEditable(target: EventTarget | null): boolean {
  const el = target as HTMLElement | null
  if (!el) return false
  return el.tagName === 'INPUT' || el.tagName === 'TEXTAREA' || el.tagName === 'SELECT' || el.isContentEditable
}

function useViewportLayout(): HubLayout {
  const [layout, setLayout] = useState<HubLayout>(() => layoutForWidth(window.innerWidth))
  useEffect(() => {
    const onResize = () => setLayout(layoutForWidth(window.innerWidth))
    window.addEventListener('resize', onResize)
    return () => window.removeEventListener('resize', onResize)
  }, [])
  return layout
}

export function Hub({ onOpen }: { onOpen: (id: ModuleId) => void }) {
  const { api, isDemo, demoReason, prefs } = useApp()
  const reduce = useReducedMotion()
  const layout = useViewportLayout()
  const calm = Boolean(reduce) || !prefs.effects
  const fxOn = !calm && !prefs.lowEffects

  const [selected, setSelected] = useState(0)
  const [launching, setLaunching] = useState(false)
  const [online, setOnline] = useState<boolean | null>(null)
  const [latencyMs, setLatencyMs] = useState<number | null>(null)
  const [version, setVersion] = useState<string | null>(null)
  const [provider, setProvider] = useState<string | null>(null)
  const [memoryCount, setMemoryCount] = useState<number | null>(null)
  const [level, setLevel] = useState(0)
  const [lines, setLines] = useState<string[]>(['Hub ready'])

  const launchingRef = useRef(false)
  const nodeRefs = useRef<(HTMLButtonElement | null)[]>([])

  const log = useCallback((line: string) => {
    setLines((prev) => [...prev.slice(-(LOG_LINES - 1)), line])
  }, [])

  // First health check, with the round trip time measured here.
  useEffect(() => {
    let active = true
    const started = performance.now()
    api
      .health()
      .then((h) => {
        if (!active) return
        setOnline(true)
        setVersion(h.version)
        setLatencyMs(Math.round(performance.now() - started))
        announceActivity(0.5)
        log(`Server answered in ${Math.round(performance.now() - started)} ms`)
      })
      .catch((err: unknown) => {
        if (!active) return
        setOnline(false)
        log(`Server check failed: ${errorText(err)}`)
      })
    return () => {
      active = false
    }
  }, [api, log])

  useEffect(() => {
    let active = true
    api
      .settings()
      .then((s) => {
        if (active) setProvider(s.active_provider)
      })
      .catch(() => undefined)
    api
      .listMemory()
      .then((items) => {
        if (active) setMemoryCount(items.length)
      })
      .catch(() => undefined)
    return () => {
      active = false
    }
  }, [api])

  // Reactor pulse: API and voice activity push a level in; it falls back to rest after a moment.
  useEffect(() => {
    const onActivity = (event: Event) => {
      const detail = (event as CustomEvent<unknown>).detail
      setLevel(typeof detail === 'number' ? detail : 0)
    }
    window.addEventListener(ACTIVITY_EVENT, onActivity)
    return () => window.removeEventListener(ACTIVITY_EVENT, onActivity)
  }, [])
  useEffect(() => {
    if (level <= 0) return
    const id = window.setTimeout(() => setLevel(0), 900)
    return () => window.clearTimeout(id)
  }, [level])

  const launch = useCallback(
    (index: number) => {
      if (launchingRef.current) return
      const info = MODULES[index]
      if (!info) return
      launchingRef.current = true
      log(`Opening ${info.label}`)
      if (calm) {
        onOpen(info.id)
        return
      }
      setLaunching(true)
      window.setTimeout(() => onOpen(info.id), LAUNCH_MS)
    },
    [calm, onOpen, log],
  )

  // Arrows and Tab rotate the selection, Enter opens it, Home and End jump to the ends.
  // Typing fields and real buttons keep their own keys.
  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      if (event.altKey || event.ctrlKey || event.metaKey || isEditable(event.target)) return
      if (launchingRef.current) return
      if (event.key === 'Enter') {
        const tag = (event.target as HTMLElement | null)?.tagName
        if (tag === 'BUTTON' || tag === 'A') return
        event.preventDefault()
        launch(selected)
        return
      }
      const next = stepSelection(selected, event.key, event.shiftKey, MODULES.length)
      if (next === null) return
      event.preventDefault()
      setSelected(next)
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [selected, launch])

  // When focus is already on a node, keep it on the selected node as the selection moves.
  useEffect(() => {
    const node = nodeRefs.current[selected]
    if (node && nodeRefs.current.includes(document.activeElement as HTMLButtonElement)) {
      node.focus({ preventScroll: true })
    }
  }, [selected])

  const current = MODULES[selected] ?? MODULES[0]
  const speech = 'SpeechRecognition' in window || 'webkitSpeechRecognition' in window
  const camera = Boolean(navigator.mediaDevices?.getUserMedia)
  const status = nodeStatus(current.id, {
    online,
    demo: isDemo,
    speech,
    camera,
    memoryCount,
  })
  const rotation = ringRotation(selected, MODULES.length)

  const systemRows: TelemetryRow[] = [
    {
      label: 'API health',
      value: online === null ? 'Checking' : online ? 'Online' : 'Offline',
      tone: online === null ? undefined : online ? 'ok' : 'warn',
    },
    { label: 'Version', value: version ?? '—' },
    { label: 'Latency', value: latencyMs === null ? '—' : `${latencyMs} ms` },
    { label: 'Uptime', value: <HubUptime /> },
    { label: 'Clock', value: <HubClock /> },
  ]
  const coreRows: TelemetryRow[] = [
    { label: 'Provider', value: providerLabel(provider) },
    { label: 'Memory', value: memoryCount === null ? 'Unavailable' : `${memoryCount} stored` },
    { label: 'Mode', value: isDemo ? 'Demo answers' : 'Live', tone: isDemo ? undefined : 'ok' },
    { label: 'Selected', value: current.label },
  ]

  const preview = (
    <PreviewCard
      module={current}
      index={selected}
      total={MODULES.length}
      status={status}
      onOpen={() => launch(selected)}
      onPrev={() => setSelected((s) => stepSelection(s, 'ArrowLeft', false, MODULES.length) ?? s)}
      onNext={() => setSelected((s) => stepSelection(s, 'ArrowRight', false, MODULES.length) ?? s)}
    />
  )

  const orbit = (
    <div className="hub-orbit">
      <HubCore level={level} orb={fxOn} />
      {fxOn ? (
        <div className="hub-orbit-images" aria-hidden="true">
          <OrbitImages images={ORBIT_IMAGES} altPrefix="Module" showPath={false} draggable={false} responsive width="100%" height="100%" />
        </div>
      ) : null}
      <div className="hub-ring" style={{ transform: `rotate(${rotation}deg)` }}>
        {MODULES.map((m, i) => {
          const p = ringPosition(i, MODULES.length)
          const isSelected = i === selected
          return (
            <button
              key={m.id}
              type="button"
              ref={(el) => {
                nodeRefs.current[i] = el
              }}
              className={`hub-node ${isSelected ? 'is-selected' : ''}`}
              tabIndex={isSelected ? 0 : -1}
              aria-label={`${m.label}, key ${i + 1}`}
              aria-pressed={isSelected}
              onMouseEnter={() => setSelected(i)}
              onFocus={() => setSelected(i)}
              onClick={() => launch(i)}
              style={{
                left: `${50 + p.x * RING_RADIUS}%`,
                top: `${50 + p.y * RING_RADIUS}%`,
                opacity: calm ? 1 : 0.45 + 0.55 * p.depth,
                transform: `translate(-50%, -50%) rotate(${-rotation}deg)`,
              }}
            >
              <span className="hub-node-glyph">{m.glyph}</span>
              <span className="hub-node-label">{m.label}</span>
            </button>
          )
        })}
      </div>
    </div>
  )

  return (
    <div className={`hub hub-${layout} ${launching ? 'hub-launching' : ''}`} data-layout={layout}>
      <header className="hub-top hud-frame">
        <h1 className="display glow-text text-lg text-brass md:text-2xl">
          {calm ? 'REVANSH PROTOCOL' : <DecryptedText text="REVANSH PROTOCOL" animateOn="view" speed={35} maxIterations={10} sequential />}
        </h1>
        <span className="hub-top-status text-xs text-hud">
          {online === null ? 'Checking server' : online ? 'Link up' : 'Link down'}
        </span>
      </header>

      {isDemo ? <DemoBanner reason={demoReason} /> : null}

      <div className="hub-stage">
        {layout === 'wide' ? (
          <div className="hub-side">
            <TelemetryPanel title="System" rows={systemRows} />
<HubRadar enabled={fxOn} />
            {preview}
          </div>
        ) : null}

        <div className="hub-center">
          {orbit}
          {layout === 'wide' ? null : preview}
        </div>

        {layout === 'wide' ? (
          <div className="hub-side">
            <TelemetryPanel title="Core" rows={coreRows} />
            <ActivityTicker lines={lines} />
          </div>
        ) : null}
      </div>

      {layout !== 'wide' ? (
        <div className="hub-panels-row">
          <TelemetryPanel title="System" rows={systemRows} />
<HubRadar enabled={fxOn} />
          <TelemetryPanel title="Core" rows={coreRows} />
          <ActivityTicker lines={lines} />
        </div>
      ) : null}

      <footer className="hub-hints hud-frame text-xs text-muted">
        Arrows or Tab move · 1-9 open · Enter opens · ` console · ? shortcuts · Esc back
      </footer>
    </div>
  )
}
