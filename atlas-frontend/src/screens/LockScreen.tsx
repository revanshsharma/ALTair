import { useEffect, useState, type FormEvent } from 'react'
import { motion, useReducedMotion } from 'framer-motion'
import { createAtlasApi, ApiError, type AtlasApi } from '../api/client'
import { createDemoApi } from '../api/demo'
import { DEFAULT_API_URL } from '../config'
import { errorText } from '../lib/errors'
import { normaliseAddress, readSavedAddress, readSavedToken, saveAddress, saveToken } from '../lib/session'
import { AmbientBackdrop } from '../components/AmbientBackdrop'
import DecryptedText from '../components/reactbits/DecryptedText'
import { Emblem } from '../components/Emblem'
import { ErrorNote, HudFrame, InfoNote } from '../components/ui'
import { loadPrefs } from '../lib/prefs'

const BOOT_LINES = [
  'Initialising interface',
  'Module registry loaded',
  'Display layers ready',
  'Awaiting credentials',
]

const BOOT_STEP_MS = 420

export function LockScreen({ onEnter }: { onEnter: (api: AtlasApi, demoReason: string | null) => void }) {
  const reduce = useReducedMotion()
  const [prefs] = useState(() => loadPrefs())
  const [bootIndex, setBootIndex] = useState(reduce ? BOOT_LINES.length : 0)
  const [address, setAddress] = useState(() => readSavedAddress() ?? DEFAULT_API_URL)
  const [token, setToken] = useState('')
  const [remember, setRemember] = useState(true)
  const [hasSavedToken] = useState(() => readSavedToken() !== null)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [notice, setNotice] = useState<string | null>(null)

  const booted = bootIndex >= BOOT_LINES.length

  useEffect(() => {
    if (booted) return
    const id = window.setTimeout(() => setBootIndex((i) => i + 1), BOOT_STEP_MS)
    return () => window.clearTimeout(id)
  }, [bootIndex, booted])

  const enterDemo = (reason: string) => {
    onEnter(createDemoApi(), reason)
  }

  const connect = async (rawToken: string, rawAddress: string) => {
    setError(null)
    setNotice(null)
    const origin = normaliseAddress(rawAddress)
    if (!origin) {
      setError('Enter a full web address, for example http://127.0.0.1:8080.')
      return
    }
    const cleanToken = rawToken.trim()
    if (!cleanToken) {
      setError('Enter your access token, or use demo mode.')
      return
    }
    setBusy(true)
    const api = createAtlasApi({ baseUrl: origin, token: cleanToken })
    try {
      await api.health()
      await api.settings()
      saveAddress(origin)
      if (remember) saveToken(cleanToken)
      onEnter(api, null)
    } catch (err) {
      if (err instanceof ApiError && err.code === 'network_error') {
        enterDemo('Atlas Core could not be reached, so DEMO MODE is on.')
        return
      }
      if (err instanceof ApiError && (err.status === 401 || err.status === 403)) {
        setError('The access token was refused. Check it and try again.')
      } else {
        setError(errorText(err))
      }
    } finally {
      setBusy(false)
    }
  }

  const onSubmit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    void connect(token, address)
  }

  const resumeSaved = () => {
    const saved = readSavedToken()
    if (!saved) {
      setError('The saved session has ended. Enter the token again.')
      return
    }
    void connect(saved, address)
  }

  return (
    <main className="relative flex min-h-full flex-col items-center justify-center overflow-hidden px-4 py-8">
      <AmbientBackdrop effects={prefs.effects} lowEffects={prefs.lowEffects} />
      <div className="relative z-10 flex w-full max-w-xl flex-col items-center gap-6">
        <Emblem size={104} />
        <div className="text-center">
          <h1 className="display glow-text text-3xl text-brass md:text-4xl">ATLAS</h1>
          <p className="display mt-1 text-lg text-hud">
            {reduce || !prefs.effects ? (
              'REVANSH PROTOCOL'
            ) : (
              <DecryptedText text="REVANSH PROTOCOL" animateOn="view" speed={45} maxIterations={14} sequential className="text-hud" encryptedClassName="text-hud/60" />
            )}
          </p>
        </div>

        <HudFrame className="w-full p-5">
          <ol aria-label="Boot log" className="mb-4 min-h-[6.5rem] space-y-1 text-sm text-muted">
            {BOOT_LINES.slice(0, bootIndex).map((line) => (
              <motion.li
                key={line}
                initial={reduce ? false : { opacity: 0, x: -6 }}
                animate={{ opacity: 1, x: 0 }}
                transition={{ duration: 0.25 }}
              >
                <span className="text-hud">&gt;</span> {line}
              </motion.li>
            ))}
            {booted ? null : <li className="blink text-hud" aria-hidden="true">_</li>}
          </ol>

          {booted ? (
            <form onSubmit={onSubmit} className="flex flex-col gap-4" aria-describedby="lock-help">
              <p id="lock-help" className="text-sm text-muted">
                Enter the access token for your Atlas Core. The token stays in this browser tab only and is never shown again.
              </p>

              <label className="flex flex-col gap-1 text-sm">
                <span className="text-brass">Atlas Core address</span>
                <input
                  className="field"
                  type="url"
                  inputMode="url"
                  autoComplete="off"
                  value={address}
                  onChange={(e) => setAddress(e.target.value)}
                  required
                />
              </label>

              <label className="flex flex-col gap-1 text-sm">
                <span className="text-brass">Access token</span>
                <input
                  className="field"
                  type="password"
                  autoComplete="off"
                  spellCheck={false}
                  value={token}
                  onChange={(e) => setToken(e.target.value)}
                />
              </label>

              <label className="flex items-center gap-2 text-sm text-muted">
                <input type="checkbox" checked={remember} onChange={(e) => setRemember(e.target.checked)} />
                Keep the token for this browser tab (cleared when the tab closes)
              </label>

              {error ? <ErrorNote message={error} /> : null}
              {notice ? <InfoNote>{notice}</InfoNote> : null}

              <div className="flex flex-wrap gap-3">
                <button type="submit" className="btn" disabled={busy}>
                  {busy ? 'Connecting...' : 'Connect'}
                </button>
                {hasSavedToken ? (
                  <button type="button" className="btn btn-quiet" disabled={busy} onClick={resumeSaved}>
                    Resume saved session
                  </button>
                ) : null}
                <button
                  type="button"
                  className="btn btn-quiet"
                  disabled={busy}
                  onClick={() => enterDemo('You chose demo mode.')}
                >
                  Enter demo mode
                </button>
              </div>
              <p className="text-xs text-muted">
                Demo mode shows the interface with canned answers and does not contact any server.
              </p>
            </form>
          ) : (
            <p className="text-sm text-muted" aria-live="polite">
              Starting up...
            </p>
          )}
        </HudFrame>
      </div>
    </main>
  )
}
