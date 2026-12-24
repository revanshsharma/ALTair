import { lazy, Suspense } from 'react'
import { EffectBoundary } from '../EffectBoundary'
import { useDocumentHidden } from '../../lib/useMedia'

const SignalOrb = lazy(() => import('../reactbits/SignalOrb'))

// The central reactor of the command-centre hub. Pure SVG: rotating rings, scanning arcs and a core
// that swells with API and voice activity. Needs no WebGL, so it works everywhere.

const TICKS = Array.from({ length: 36 }, (_, i) => {
  const a = (i * 10 * Math.PI) / 180
  const r1 = i % 3 === 0 ? 86 : 91
  return { x1: Math.cos(a) * r1, y1: Math.sin(a) * r1, x2: Math.cos(a) * 97, y2: Math.sin(a) * 97 }
})

function arc(r: number, startDeg: number, endDeg: number): string {
  const toRad = (d: number) => (d * Math.PI) / 180
  const x1 = Math.cos(toRad(startDeg)) * r
  const y1 = Math.sin(toRad(startDeg)) * r
  const x2 = Math.cos(toRad(endDeg)) * r
  const y2 = Math.sin(toRad(endDeg)) * r
  const large = endDeg - startDeg > 180 ? 1 : 0
  return `M ${x1.toFixed(2)} ${y1.toFixed(2)} A ${r} ${r} 0 ${large} 1 ${x2.toFixed(2)} ${y2.toFixed(2)}`
}

function HubCoreRings({ level }: { level: number }) {
  const clamped = Math.min(1, Math.max(0, level))
  const pulse = 1 + clamped * 0.45

  return (
    <svg className="hub-core" viewBox="-100 -100 200 200" aria-hidden="true" focusable="false">
      <defs>
        <radialGradient id="hub-core-glow" cx="50%" cy="50%" r="50%">
          <stop offset="0%" stopColor="#e2efe8" stopOpacity="0.95" />
          <stop offset="35%" stopColor="#7cffb2" stopOpacity="0.7" />
          <stop offset="70%" stopColor="#3fae8a" stopOpacity="0.25" />
          <stop offset="100%" stopColor="#05080a" stopOpacity="0" />
        </radialGradient>
      </defs>
      <g className="hub-spin-rev">
        {TICKS.map((t, i) => (
          <line key={i} x1={t.x1} y1={t.y1} x2={t.x2} y2={t.y2} stroke={i % 3 === 0 ? '#7cffb2' : '#3fae8a'} strokeWidth={i % 3 === 0 ? 1.2 : 0.6} opacity={0.7} />
        ))}
      </g>
      <circle r="96" fill="none" stroke="#1f5d4a" strokeWidth="1" strokeDasharray="2 6" />
      <g className="hub-spin-fwd">
        <circle r="80" fill="none" stroke="#3fae8a" strokeWidth="1.2" strokeDasharray="30 12 6 12" opacity="0.8" />
      </g>
      <g className="hub-scan">
        <path d={arc(64, 0, 70)} fill="none" stroke="#7cffb2" strokeWidth="2.6" strokeLinecap="round" opacity="0.85" />
        <path d={arc(64, 150, 190)} fill="none" stroke="#7cffb2" strokeWidth="2.6" strokeLinecap="round" opacity="0.5" />
        <path d={arc(64, 260, 285)} fill="none" stroke="#d4b25e" strokeWidth="2" strokeLinecap="round" opacity="0.8" />
      </g>
      <circle r="46" fill="none" stroke="#d4b25e" strokeWidth="0.6" opacity="0.35" />
      <circle
        className="hub-reactor"
        r="34"
        fill="url(#hub-core-glow)"
        style={{ transform: `scale(${pulse})` }}
      />
      <circle r="7" fill="#e2efe8" />
    </svg>
  )
}

// The rings always show. When effects are on, the Signal Orb sits over the reactor.
export function HubCore({ level, orb = false }: { level: number; orb?: boolean }) {
  const hidden = useDocumentHidden()
  return (
    <>
      <HubCoreRings level={level} />
      {orb ? (
        <div className="hub-core-orb" aria-hidden="true">
          <EffectBoundary fallback={null}>
            <Suspense fallback={null}>
              <SignalOrb state={level > 0 ? 'thinking' : 'idle'} level={level} paused={hidden} color="#0d4d33" highlight="#7cffb2" ariaLabel="" />
            </Suspense>
          </EffectBoundary>
        </div>
      ) : null}
    </>
  )
}
