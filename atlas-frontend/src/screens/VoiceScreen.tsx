import { Suspense, lazy, useEffect, useRef, useState, type FormEvent } from 'react'
import { useApp } from '../context/appContext'
import { errorText } from '../lib/errors'
import { getRecognitionCtor, speakText, speechOutputAvailable, stopSpeaking, transcriptFrom, type RecognitionLike } from '../lib/speech'
import { providerLabel } from '../lib/labels'
import { useMicLevel } from '../lib/useMicLevel'
import { ModuleFrame, DemoBanner, ErrorNote, InfoNote, HudFrame, Pill } from '../components/ui'
import { EffectBoundary } from '../components/EffectBoundary'
import { orbPhase } from '../lib/visuals'

// The Signal Orb is loaded only on this screen. The plain orb below is the fallback.
const SignalOrb = lazy(() => import('../components/reactbits/SignalOrb'))

function OrbFallback({ listening }: { listening: boolean }) {
  return (
    <>
      <span className={`absolute inset-0 rounded-full border border-hud/50 ${listening ? 'pulse-ring' : ''}`} />
      <span className="mic-ring absolute inset-4 rounded-full border border-brass/50" />
      <span className="display text-3xl text-brass">{listening ? 'REC' : 'MIC'}</span>
    </>
  )
}

const VOICE_SESSION = 'voice-hub'

export function VoiceScreen({ onBack }: { onBack: () => void }) {
  const { api, isDemo, demoReason, cue } = useApp()
  const [supported] = useState(() => getRecognitionCtor() !== null)
  const [speechOut] = useState(() => speechOutputAvailable())
  const [listening, setListening] = useState(false)
  const [interim, setInterim] = useState('')
  const [heard, setHeard] = useState('')
  const [typed, setTyped] = useState('')
  const [reply, setReply] = useState<string | null>(null)
  const [replyMeta, setReplyMeta] = useState<string | null>(null)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [speakReply, setSpeakReply] = useState(true)
  const recogRef = useRef<RecognitionLike | null>(null)
  const orbRef = useRef<HTMLDivElement>(null)
  useMicLevel(listening, orbRef)

  useEffect(() => {
    return () => {
      recogRef.current?.abort()
      stopSpeaking()
    }
  }, [])

  const ask = async (text: string) => {
    const clean = text.trim()
    if (!clean) return
    setBusy(true)
    setError(null)
    setHeard(clean)
    try {
      const res = await api.voice(clean, VOICE_SESSION, speakReply && speechOut)
      setReply(res.reply)
      setReplyMeta(isDemo ? 'Demo mode, canned reply' : `${providerLabel(res.provider)} · ${res.model}`)
      if (speakReply && speechOut) speakText(res.reply)
      cue('select')
    } catch (err) {
      setReply(null)
      setError(errorText(err))
    } finally {
      setBusy(false)
    }
  }

  const start = () => {
    const Ctor = getRecognitionCtor()
    if (!Ctor) return
    setError(null)
    const rec = new Ctor()
    rec.lang = navigator.language || 'en-GB'
    rec.continuous = false
    rec.interimResults = true
    rec.onresult = (event) => {
      const { final, interim: partial } = transcriptFrom(event)
      setInterim(partial)
      if (final) {
        setInterim('')
        void ask(final)
      }
    }
    rec.onerror = (event) => {
      setError(
        event.error === 'not-allowed'
          ? 'Microphone access was refused. Allow the microphone for this site and try again.'
          : 'Listening stopped because of a speech error. Try again, or type below.',
      )
    }
    rec.onend = () => {
      setListening(false)
      setInterim('')
    }
    recogRef.current = rec
    setListening(true)
    try {
      rec.start()
    } catch {
      setListening(false)
      setError('Speech recognition could not start. Try again.')
    }
  }

  const stop = () => {
    recogRef.current?.stop()
    setListening(false)
  }

  const onType = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    const text = typed
    setTyped('')
    void ask(text)
  }

  return (
    <ModuleFrame
      title="Voice"
      subtitle="Speak to Atlas through the browser's speech recognition."
      onBack={onBack}
    >
      {isDemo ? <DemoBanner reason={demoReason} /> : null}

      {!supported ? (
        <InfoNote>
          This browser does not offer speech recognition, so voice input is off here. Use Chrome or Edge on a desktop or Android
          phone, or type your message below. Your words still go to Atlas Core the same way.
        </InfoNote>
      ) : null}

      <div className="grid gap-4 md:grid-cols-2">
        <HudFrame className="flex flex-col items-center gap-4 p-5">
          <div ref={orbRef} className="relative flex h-36 w-36 items-center justify-center" aria-hidden="true">
            <EffectBoundary fallback={<OrbFallback listening={listening} />}>
              <Suspense fallback={<OrbFallback listening={listening} />}>
                <SignalOrb state={orbPhase({ listening, busy, speaking: false })} size={144} color="#4d3f1c" highlight="#d4b25e" ariaLabel="" />
              </Suspense>
            </EffectBoundary>
          </div>
          <div className="flex flex-wrap justify-center gap-2">
            <Pill tone={supported ? 'hud' : 'muted'}>{supported ? 'Recognition ready' : 'Recognition unavailable'}</Pill>
            <Pill tone={speechOut ? 'hud' : 'muted'}>{speechOut ? 'Speech out ready' : 'Speech out unavailable'}</Pill>
          </div>
          <div className="flex flex-wrap justify-center gap-3">
            {listening ? (
              <button type="button" className="btn" onClick={stop}>
                Stop listening
              </button>
            ) : (
              <button type="button" className="btn" onClick={start} disabled={!supported || busy}>
                Start listening
              </button>
            )}
          </div>
          <label className="flex items-center gap-2 text-sm text-muted">
            <input
              type="checkbox"
              checked={speakReply}
              disabled={!speechOut}
              onChange={(e) => setSpeakReply(e.target.checked)}
            />
            Read replies out loud
          </label>
          <p className="min-h-[1.5rem] text-center text-sm text-muted" aria-live="polite">
            {listening ? (interim || 'Listening...') : busy ? 'Sending to Atlas...' : ''}
          </p>
        </HudFrame>

        <section aria-label="Conversation" className="flex flex-col gap-3">
          {error ? <ErrorNote message={error} /> : null}
          <HudFrame className="flex min-h-[10rem] flex-col gap-2 p-4">
            <p className="text-xs uppercase tracking-[0.15em] text-muted">You said</p>
            <p className="text-ink">{heard || 'Nothing yet.'}</p>
            <p className="mt-2 text-xs uppercase tracking-[0.15em] text-muted">Atlas</p>
            <p className="whitespace-pre-wrap text-hud" aria-live="polite">
              {reply ?? (busy ? '...' : 'No reply yet.')}
            </p>
            {replyMeta ? <p className="mt-auto text-xs text-muted">{replyMeta}</p> : null}
          </HudFrame>

          <form onSubmit={onType} className="flex flex-col gap-2 sm:flex-row sm:items-end">
            <label className="flex flex-1 flex-col gap-1 text-sm">
              <span className="text-brass">Or type it</span>
              <input
                className="field"
                value={typed}
                maxLength={8000}
                onChange={(e) => setTyped(e.target.value)}
                placeholder="Type what you would have said"
              />
            </label>
            <button type="submit" className="btn" disabled={busy || !typed.trim()}>
              Send
            </button>
          </form>
        </section>
      </div>
    </ModuleFrame>
  )
}
