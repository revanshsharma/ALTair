import { useEffect, useRef, useState } from 'react'
import { useApp } from '../context/appContext'
import { errorText } from '../lib/errors'
import { MODULES, type ModuleId } from '../lib/modules'
import { loadHandTracker, type HandTracker } from '../lib/handTracker'
import {
  GESTURE_LABELS,
  GestureStabilizer,
  classifyGesture,
  gestureToAction,
  gestureToApiName,
  type GestureAction,
  type HandGesture,
} from '../lib/gestures'
import { stepFocus } from '../lib/menuNav'
import { HAND_BONES, toCanvasPoints } from '../lib/fx'
import { ModuleFrame, DemoBanner, ErrorNote, InfoNote, Pill } from '../components/ui'

// Gestures steer the menu. Each gesture triggers once when it is held steady, so show it again to repeat.
const POST_GAP_MS = 1500

const ACTION_TEXT: Record<GestureAction, string> = {
  select: 'Opens the highlighted module',
  back: 'Goes back to the hub',
  stop: 'Turns the camera off',
  next: 'Moves the highlight forward',
  previous: 'Moves the highlight back',
  none: 'No action',
}

const RAIL = MODULES.filter((m) => m.id !== 'gesture')

// Draws the 21 hand landmarks over the camera image. The video is mirrored, so the overlay is too.
function drawLandmarks(
  canvas: HTMLCanvasElement | null,
  video: HTMLVideoElement,
  landmarks: ReadonlyArray<{ x: number; y: number }> | null,
): void {
  if (!canvas) return
  const w = video.videoWidth
  const h = video.videoHeight
  if (!w || !h) return
  if (canvas.width !== w) canvas.width = w
  if (canvas.height !== h) canvas.height = h
  const ctx = canvas.getContext('2d')
  if (!ctx) return
  ctx.clearRect(0, 0, w, h)
  if (!landmarks || landmarks.length < 21) return
  const pts = toCanvasPoints(landmarks, w, h, true)
  ctx.strokeStyle = '#7cffb2'
  ctx.lineWidth = Math.max(2, w / 160)
  ctx.beginPath()
  for (const [a, b] of HAND_BONES) {
    const p = pts[a]
    const q = pts[b]
    if (!p || !q) continue
    ctx.moveTo(p.x, p.y)
    ctx.lineTo(q.x, q.y)
  }
  ctx.stroke()
  ctx.fillStyle = '#d4b25e'
  for (const p of pts) {
    ctx.beginPath()
    ctx.arc(p.x, p.y, Math.max(2, w / 120), 0, Math.PI * 2)
    ctx.fill()
  }
}

export function GestureScreen({ onBack, onOpen }: { onBack: () => void; onOpen: (id: ModuleId) => void }) {
  const { api, isDemo, demoReason, cue } = useApp()
  const videoRef = useRef<HTMLVideoElement>(null)
  const streamRef = useRef<MediaStream | null>(null)
  const trackerRef = useRef<HandTracker | null>(null)
  const rafRef = useRef<number>(0)
  const stabRef = useRef(new GestureStabilizer(4))
  const lastStableRef = useRef<HandGesture>('none')
  const lastSentRef = useRef(0)
  const focusRef = useRef(0)
  const handleRef = useRef<(g: HandGesture, confidence: number) => void>(() => undefined)
  const overlayRef = useRef<HTMLCanvasElement>(null)

  const [running, setRunning] = useState(false)
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [status, setStatus] = useState('Camera off. Start it to steer the menu with your hand.')
  const [live, setLive] = useState<{ gesture: HandGesture; confidence: number }>({ gesture: 'none', confidence: 0 })
  const [focus, setFocus] = useState(0)
  const [lastAction, setLastAction] = useState<string | null>(null)
  const [sentNote, setSentNote] = useState<string | null>(null)

  const stopCamera = () => {
    cancelAnimationFrame(rafRef.current)
    streamRef.current?.getTracks().forEach((t) => t.stop())
    streamRef.current = null
    setRunning(false)
    setStatus('Camera off.')
  }

  const handleStable = (gesture: HandGesture, confidence: number) => {
    const name = gestureToApiName(gesture)
    const now = Date.now()
    if (name && now - lastSentRef.current > POST_GAP_MS) {
      lastSentRef.current = now
      api
        .gesture({ gesture: name, confidence: Math.min(1, Math.max(0, confidence)) })
        .then(() => setSentNote(`Sent ${GESTURE_LABELS[gesture].toLowerCase()} to Atlas Core.`))
        .catch(() => setSentNote('Atlas Core did not take the gesture. The menu still works here.'))
    }

    const action = gestureToAction(gesture)
    if (action === 'none') return
    setLastAction(`${GESTURE_LABELS[gesture]}: ${ACTION_TEXT[action]}`)
    if (action === 'next' || action === 'previous') {
      const delta = action === 'next' ? 1 : -1
      const next = stepFocus(focusRef.current, delta, RAIL.length)
      focusRef.current = next
      setFocus(next)
      cue('select')
    } else if (action === 'select') {
      cue('select')
      onOpen(RAIL[focusRef.current].id)
    } else if (action === 'back') {
      cue('back')
      onBack()
    } else if (action === 'stop') {
      stopCamera()
    }
  }

  useEffect(() => {
    handleRef.current = handleStable
  })

  const start = async () => {
    // The frame loop lives here, in an event handler, so it never runs during render.
    const tick = () => {
      const video = videoRef.current
      const tracker = trackerRef.current
      if (!video || !tracker || video.readyState < 2) {
        rafRef.current = requestAnimationFrame(tick)
        return
      }
      const frame = tracker.detect(video, performance.now())
      drawLandmarks(overlayRef.current, video, frame ? frame.landmarks : null)
      const reading = frame ? classifyGesture(frame.landmarks, frame.score) : { gesture: 'none' as HandGesture, confidence: 0 }
      const stable = stabRef.current.push(reading.gesture)
      setLive((prev) =>
        prev.gesture === reading.gesture && Math.abs(prev.confidence - reading.confidence) < 0.05
          ? prev
          : { gesture: reading.gesture, confidence: reading.confidence },
      )
      if (stable !== lastStableRef.current) {
        lastStableRef.current = stable
        if (stable !== 'none') handleRef.current(stable, reading.confidence)
      }
      rafRef.current = requestAnimationFrame(tick)
    }

    setError(null)
    if (!navigator.mediaDevices?.getUserMedia) {
      setError('This browser cannot open the camera, so hand control is not available. Use the arrow keys instead.')
      return
    }
    setLoading(true)
    setStatus('Loading hand tracking...')
    try {
      if (!trackerRef.current) trackerRef.current = await loadHandTracker()
    } catch {
      setLoading(false)
      setStatus('Hand tracking is not available.')
      setError('Hand tracking could not load. Check the internet connection, or the MediaPipe file addresses in the configuration. Arrow keys still work.')
      return
    }
    try {
      const stream = await navigator.mediaDevices.getUserMedia({
        video: { facingMode: 'user', width: { ideal: 640 }, height: { ideal: 480 } },
        audio: false,
      })
      streamRef.current = stream
      stabRef.current.reset()
      lastStableRef.current = 'none'
      setRunning(true)
      setStatus('Camera on. Hold a gesture steady for a moment.')
      rafRef.current = requestAnimationFrame(tick)
    } catch (err) {
      setError(errorText(err) || 'The camera could not start. Allow camera access and try again.')
      setStatus('Camera off.')
    } finally {
      setLoading(false)
    }
  }

  // Attach the stream once the video element exists.
  useEffect(() => {
    if (running && videoRef.current && streamRef.current) {
      videoRef.current.srcObject = streamRef.current
      void videoRef.current.play().catch(() => undefined)
    }
  }, [running])

  useEffect(() => {
    return () => {
      cancelAnimationFrame(rafRef.current)
      streamRef.current?.getTracks().forEach((t) => t.stop())
    }
  }, [])

  const moveFocus = (index: number) => {
    focusRef.current = index
    setFocus(index)
  }

  return (
    <ModuleFrame
      title="Gesture"
      subtitle="Steer the menu with your hand. Pinch to open, fist to go back."
      onBack={onBack}
    >
      {isDemo ? <DemoBanner reason={demoReason} /> : null}
      <InfoNote>
        Your camera image stays in this browser. Only a short gesture name and a confidence number are sent to Atlas Core, and only when
        the server takes them. Turn the camera off when you are done.
      </InfoNote>

      <div className="grid min-w-0 grid-cols-1 gap-4 md:grid-cols-[1.2fr_1fr]">
        <div className="flex min-w-0 flex-col gap-3">
          <div className="hud-frame relative flex aspect-video min-h-[14rem] items-center justify-center overflow-hidden bg-void">
            {running ? (
              <>
                <video ref={videoRef} className="h-full w-full scale-x-[-1] object-cover" muted playsInline aria-label="Hand camera feed" />
                <canvas ref={overlayRef} aria-hidden="true" className="pointer-events-none absolute inset-0 h-full w-full object-cover" />
              </>
            ) : (
              <p className="px-4 text-center text-sm text-muted">{loading ? 'Loading...' : 'Camera is off.'}</p>
            )}
            <div aria-hidden="true" className="pointer-events-none absolute inset-0">
              <span className="absolute left-3 top-3 h-6 w-6 border-l-2 border-t-2 border-hud" />
              <span className="absolute right-3 top-3 h-6 w-6 border-r-2 border-t-2 border-hud" />
              <span className="absolute bottom-3 left-3 h-6 w-6 border-b-2 border-l-2 border-hud" />
              <span className="absolute bottom-3 right-3 h-6 w-6 border-b-2 border-r-2 border-hud" />
              {running ? <span className="sweep-line absolute inset-x-0 h-px bg-hud/70" /> : null}
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-3">
            {running ? (
              <button type="button" className="btn btn-quiet" onClick={stopCamera}>
                Stop camera
              </button>
            ) : (
              <button type="button" className="btn" onClick={() => void start()} disabled={loading}>
                {loading ? 'Starting...' : 'Start camera'}
              </button>
            )}
            <Pill tone={running ? 'hud' : 'muted'}>{running ? GESTURE_LABELS[live.gesture] : 'Off'}</Pill>
            {running ? <span className="text-xs text-muted">Confidence {Math.round(live.confidence * 100)}%</span> : null}
          </div>
          <p className="text-sm text-muted" aria-live="polite">
            {status}
          </p>
          {error ? <ErrorNote message={error} /> : null}
          {lastAction ? <p className="text-sm text-hud" aria-live="polite">Last: {lastAction}</p> : null}
          {sentNote ? <p className="text-xs text-muted" aria-live="polite">{sentNote}</p> : null}
        </div>

        <div className="flex min-w-0 flex-col gap-3">
          <section aria-labelledby="rail-title" className="hud-frame flex min-w-0 flex-col gap-2 p-3">
            <h2 id="rail-title" className="display text-lg text-brass">
              Module rail
            </h2>
            <ul className="grid min-w-0 grid-cols-2 gap-2">
              {RAIL.map((m, i) => (
                <li key={m.id}>
                  <button
                    type="button"
                    onClick={() => moveFocus(i)}
                    onDoubleClick={() => onOpen(m.id)}
                    aria-current={i === focus ? 'true' : undefined}
                    className={`w-full border px-2 py-2 text-left text-sm ${
                      i === focus ? 'border-hud bg-hud/10 text-hud' : 'border-verdigris/30 text-ink hover:border-hud/60'
                    }`}
                  >
                    <span className="block text-[0.65rem] text-muted">{m.glyph}</span>
                    {m.label}
                  </button>
                </li>
              ))}
            </ul>
            <div className="flex flex-wrap gap-2 pt-1">
              <button type="button" className="btn btn-quiet" onClick={() => moveFocus(stepFocus(focus, -1, RAIL.length))}>
                Previous
              </button>
              <button type="button" className="btn btn-quiet" onClick={() => moveFocus(stepFocus(focus, 1, RAIL.length))}>
                Next
              </button>
              <button type="button" className="btn" onClick={() => onOpen(RAIL[focus].id)}>
                Open {RAIL[focus].label}
              </button>
            </div>
          </section>

          <section aria-labelledby="guide-title" className="hud-frame p-3">
            <h2 id="guide-title" className="display mb-2 text-lg text-brass">
              Gesture guide
            </h2>
            <ul className="space-y-1 text-sm">
              {(['pinch', 'fist', 'pointing', 'victory', 'open_palm'] as const).map((g) => (
                <li key={g} className="flex flex-wrap gap-x-2">
                  <span className="text-hud">{GESTURE_LABELS[g]}</span>
                  <span className="text-muted">{ACTION_TEXT[gestureToAction(g)]}</span>
                </li>
              ))}
            </ul>
            <p className="mt-2 text-xs text-muted">Arrow keys and Enter always work without the camera.</p>
          </section>
        </div>
      </div>
    </ModuleFrame>
  )
}
