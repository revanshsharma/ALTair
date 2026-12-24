import { useEffect, useRef, useState } from 'react'
import { EffectBoundary } from './EffectBoundary'
import FaultyTerminal from './reactbits/FaultyTerminal'

// Boot sequence shown once per tab after the member signs in. Typed log lines, then the
// REVANSH PROTOCOL access-granted card. Any key, click or the Skip button ends it at once.
const LINES = [
  'Mounting command console',
  'Linking module registry 1-9',
  'Checking the local core link',
  'Loading interface modules',
  'Verifying operator session',
]

const SEEN_KEY = 'atlas.boot.seen'

// eslint-disable-next-line react-refresh/only-export-components -- small helper read by App
export function bootAlreadySeen(): boolean {
  try {
    return window.sessionStorage.getItem(SEEN_KEY) === '1'
  } catch {
    return false
  }
}


export function BootSequence({ onDone, ambient = false }: { onDone: () => void; ambient?: boolean }) {
  const [shown, setShown] = useState<number>(0)
  const [granted, setGranted] = useState(false)
  const doneRef = useRef(onDone)

  useEffect(() => {
    doneRef.current = onDone
  }, [onDone])

  useEffect(() => {
    const timers: number[] = []
    let finished = false
    const finish = () => {
      if (finished) return
      finished = true
      try {
        window.sessionStorage.setItem(SEEN_KEY, '1')
      } catch {
        // Storage blocked. The sequence may show again on the next sign in.
      }
      doneRef.current()
    }
    let t = 0
    LINES.forEach((_, i) => {
      t += 240
      timers.push(window.setTimeout(() => setShown(i + 1), t))
    })
    t += 280
    timers.push(window.setTimeout(() => setGranted(true), t))
    t += 1500
    timers.push(window.setTimeout(finish, t))
    const onKey = () => finish()
    window.addEventListener('keydown', onKey)
    return () => {
      timers.forEach((id) => window.clearTimeout(id))
      window.removeEventListener('keydown', onKey)
    }
  }, [])

  const skip = () => {
    try {
      window.sessionStorage.setItem(SEEN_KEY, '1')
    } catch {
      // Storage blocked. Nothing else to do.
    }
    doneRef.current()
  }

  return (
    <div role="dialog" aria-modal="true" aria-label="Boot sequence" onClick={skip} className="fixed inset-0 z-[70] flex flex-col items-center justify-center bg-void p-6">
      {ambient ? (
        <div aria-hidden="true" className="pointer-events-none absolute inset-0 opacity-35">
          <EffectBoundary fallback={null}>
            <FaultyTerminal
              className="h-full w-full"
              scale={1.4}
              digitSize={1.2}
              timeScale={0.6}
              scanlineIntensity={0.4}
              glitchAmount={0.6}
              noiseAmp={0.8}
              tint="#3fae8a"
              brightness={0.7}
              mouseReact={false}
              pageLoadAnimation={false}
            />
          </EffectBoundary>
        </div>
      ) : null}
      <div className="relative z-10 w-full max-w-xl font-hud text-sm leading-relaxed text-hud">
        {LINES.slice(0, shown).map((line) => (
          <p key={line}>
            <span className="text-muted">[ok]</span> {line}
          </p>
        ))}
        {granted ? (
          <div className="mt-6 border border-brass/70 p-4 text-center">
            <p className="display glow-text text-2xl text-brass sm:text-3xl">REVANSH PROTOCOL</p>
            <p className="mt-2 tracking-[0.3em] text-hud blink">ACCESS GRANTED</p>
          </div>
        ) : null}
      </div>
      <button
        type="button"
        onClick={(e) => {
          e.stopPropagation()
          skip()
        }}
        className="btn btn-quiet relative z-10 mt-8"
        autoFocus
      >
        Skip
      </button>
    </div>
  )
}
