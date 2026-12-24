import { useEffect, useRef, useState, type FormEvent } from 'react'
import { useApp } from '../context/appContext'
import { errorText } from '../lib/errors'
import { fileToJpegBase64, videoFrameToJpegBase64 } from '../lib/imageUtils'
import { ModuleFrame, DemoBanner, ErrorNote, InfoNote, HudFrame, Pill } from '../components/ui'

// Shows the picture or camera feed with a HUD overlay. The frame is only sent when the member asks.
export function VisionScreen({ onBack }: { onBack: () => void }) {
  const { api, isDemo, demoReason, cue } = useApp()
  const videoRef = useRef<HTMLVideoElement>(null)
  const streamRef = useRef<MediaStream | null>(null)
  const [cameraOn, setCameraOn] = useState(false)
  const [cameraError, setCameraError] = useState<string | null>(null)
  const [preview, setPreview] = useState<string | null>(null)
  const [previewFile, setPreviewFile] = useState<File | null>(null)
  const [question, setQuestion] = useState('What do you see?')
  const [busy, setBusy] = useState(false)
  const [answer, setAnswer] = useState<string | null>(null)
  const [error, setError] = useState<string | null>(null)
  const canCamera = typeof navigator !== 'undefined' && !!navigator.mediaDevices?.getUserMedia

  const stopCamera = () => {
    streamRef.current?.getTracks().forEach((t) => t.stop())
    streamRef.current = null
    setCameraOn(false)
  }

  // Attach the camera stream once the video element is on screen.
  useEffect(() => {
    if (cameraOn && videoRef.current && streamRef.current) {
      videoRef.current.srcObject = streamRef.current
      void videoRef.current.play().catch(() => undefined)
    }
  }, [cameraOn])

  useEffect(() => {
    return () => {
      streamRef.current?.getTracks().forEach((t) => t.stop())
    }
  }, [])

  useEffect(() => {
    return () => {
      if (preview) URL.revokeObjectURL(preview)
    }
  }, [preview])

  const startCamera = async () => {
    setCameraError(null)
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ video: { facingMode: 'environment' }, audio: false })
      streamRef.current = stream
      setPreview(null)
      setPreviewFile(null)
      setCameraOn(true)
    } catch {
      setCameraError('The camera could not start. Allow camera access, or upload a picture instead.')
    }
  }

  const onFile = (file: File | undefined) => {
    if (!file) return
    stopCamera()
    if (preview) URL.revokeObjectURL(preview)
    setPreviewFile(file)
    setPreview(URL.createObjectURL(file))
    setAnswer(null)
    setError(null)
  }

  const analyse = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    setBusy(true)
    setError(null)
    setAnswer(null)
    try {
      let base64: string
      if (cameraOn && videoRef.current) {
        base64 = videoFrameToJpegBase64(videoRef.current)
      } else if (previewFile) {
        base64 = await fileToJpegBase64(previewFile)
      } else {
        setError('Choose a picture or start the camera first.')
        return
      }
      const res = await api.vision(base64, question.trim())
      const text =
        typeof res === 'object' && res !== null && 'reply' in res && typeof (res as { reply: unknown }).reply === 'string'
          ? (res as { reply: string }).reply
          : 'Atlas returned a result, but it has no text to show.'
      setAnswer(text)
      cue('select')
    } catch (err) {
      setError(errorText(err))
    } finally {
      setBusy(false)
    }
  }

  const hasImage = cameraOn || previewFile !== null

  return (
    <ModuleFrame
      title="Vision"
      subtitle="Show a picture or the camera feed. The picture is sent only when you press Analyse."
      onBack={onBack}
    >
      {isDemo ? <DemoBanner reason={demoReason} /> : null}
      <InfoNote>
        Image analysis needs the vision engine on the Atlas Core server. If it is not set up, Atlas says so here and nothing is guessed.
      </InfoNote>

      <div className="grid gap-4 md:grid-cols-[1.2fr_1fr]">
        <div className="hud-frame relative flex aspect-video min-h-[14rem] items-center justify-center overflow-hidden bg-void">
          {cameraOn ? (
            <video ref={videoRef} className="h-full w-full object-cover" muted playsInline aria-label="Camera feed" />
          ) : preview ? (
            <img src={preview} alt="Picture chosen for analysis" className="h-full w-full object-contain" />
          ) : (
            <p className="px-4 text-center text-sm text-muted">No picture yet. Start the camera or choose a file.</p>
          )}
          <div aria-hidden="true" className="pointer-events-none absolute inset-0">
            <span className="absolute left-3 top-3 h-6 w-6 border-l-2 border-t-2 border-hud" />
            <span className="absolute right-3 top-3 h-6 w-6 border-r-2 border-t-2 border-hud" />
            <span className="absolute bottom-3 left-3 h-6 w-6 border-b-2 border-l-2 border-hud" />
            <span className="absolute bottom-3 right-3 h-6 w-6 border-b-2 border-r-2 border-hud" />
            <span className="absolute left-1/2 top-1/2 h-px w-10 -translate-x-1/2 bg-hud/60" />
            <span className="absolute left-1/2 top-1/2 h-10 w-px -translate-y-1/2 bg-hud/60" />
            {cameraOn ? <span className="sweep-line absolute inset-x-0 h-px bg-hud/70" /> : null}
            <span className="absolute bottom-2 left-1/2 -translate-x-1/2 text-[0.65rem] uppercase tracking-[0.2em] text-hud">
              {cameraOn ? 'Live feed' : preview ? 'Still picture' : 'Standby'}
            </span>
          </div>
        </div>

        <div className="flex flex-col gap-3">
          <div className="flex flex-wrap gap-2">
            {cameraOn ? (
              <button type="button" className="btn btn-quiet" onClick={stopCamera}>
                Stop camera
              </button>
            ) : (
              <button type="button" className="btn btn-quiet" onClick={startCamera} disabled={!canCamera}>
                Start camera
              </button>
            )}
            <label className="btn btn-quiet cursor-pointer">
              Choose picture
              <input
                type="file"
                accept="image/*"
                className="sr-only"
                onChange={(e) => onFile(e.target.files?.[0])}
              />
            </label>
          </div>
          {!canCamera ? <p className="text-sm text-muted">This browser cannot open the camera here. Choose a picture instead.</p> : null}
          {cameraError ? <ErrorNote message={cameraError} /> : null}

          <form onSubmit={analyse} className="flex flex-col gap-3">
            <label className="flex flex-col gap-1 text-sm">
              <span className="text-brass">Question</span>
              <input className="field" maxLength={1000} value={question} onChange={(e) => setQuestion(e.target.value)} />
            </label>
            <button type="submit" className="btn" disabled={busy || !hasImage}>
              {busy ? 'Analysing...' : 'Analyse'}
            </button>
          </form>

          {error ? <ErrorNote message={error} /> : null}
          <HudFrame className="min-h-[7rem] p-4">
            <div className="mb-2 flex items-center justify-between">
              <span className="text-xs uppercase tracking-[0.15em] text-muted">Result</span>
              {isDemo ? <Pill tone="brass">Demo</Pill> : null}
            </div>
            <p className="whitespace-pre-wrap text-sm text-ink" aria-live="polite">
              {answer ?? (busy ? 'Working...' : 'Nothing analysed yet.')}
            </p>
          </HudFrame>
        </div>
      </div>
    </ModuleFrame>
  )
}
