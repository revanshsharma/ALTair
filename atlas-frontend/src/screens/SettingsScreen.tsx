import { useEffect, useState, type FormEvent } from 'react'
import { BACKGROUND_LABELS, CURSOR_LABELS } from '../lib/visuals'
import { useApp } from '../context/appContext'
import { errorText } from '../lib/errors'
import { providerLabel } from '../lib/labels'
import { ACCENTS } from '../lib/prefs'
import type { Health, Settings } from '../api/types'
import { ModuleFrame, DemoBanner, ErrorNote, InfoNote, Pill } from '../components/ui'

export function SettingsScreen({ onBack }: { onBack: () => void }) {
  const { api, isDemo, demoReason, prefs, setPrefs, endSession, cue } = useApp()
  const [settings, setSettings] = useState<Settings | null>(null)
  const [health, setHealth] = useState<Health | null>(null)
  const [provider, setProvider] = useState('')
  const [model, setModel] = useState('')
  const [loading, setLoading] = useState(true)
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [notice, setNotice] = useState<string | null>(null)
  const [refresh, setRefresh] = useState(0)

  useEffect(() => {
    let live = true
    Promise.all([api.settings(), api.health()])
      .then(([s, h]) => {
        if (!live) return
        setSettings(s)
        setHealth(h)
        setProvider(s.active_provider)
        setModel(s.active_model)
      })
      .catch((err: unknown) => {
        if (live) setError(errorText(err))
      })
      .finally(() => {
        if (live) setLoading(false)
      })
    return () => {
      live = false
    }
  }, [api, refresh])

  const save = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    setSaving(true)
    setError(null)
    setNotice(null)
    try {
      const updated = await api.updateSettings({ active_provider: provider, active_model: model.trim() })
      setSettings(updated)
      setProvider(updated.active_provider)
      setModel(updated.active_model)
      setNotice('Provider saved on the server.')
      cue('select')
    } catch (err) {
      setError(errorText(err))
    } finally {
      setSaving(false)
    }
  }

  return (
    <ModuleFrame title="Settings" subtitle="Provider, server status, permissions and display." onBack={onBack}>
      {isDemo ? <DemoBanner reason={demoReason} /> : null}
      {error ? <ErrorNote message={error} /> : null}

      <div className="grid gap-4 md:grid-cols-2">
        <section aria-labelledby="set-provider" className="hud-frame flex flex-col gap-3 p-4">
          <h2 id="set-provider" className="display text-lg text-brass">
            Provider
          </h2>
          {loading ? <p className="text-sm text-muted">Loading...</p> : null}
          {settings ? (
            <form onSubmit={save} className="flex flex-col gap-3">
              <label className="flex flex-col gap-1 text-sm">
                <span className="text-brass">Active provider</span>
                <select className="field" value={provider} onChange={(e) => setProvider(e.target.value)} disabled={isDemo}>
                  {settings.providers.map((p) => (
                    <option key={p.name} value={p.name}>
                      {providerLabel(p.name)}
                      {p.configured ? '' : ' (not configured)'}
                    </option>
                  ))}
                </select>
              </label>
              <label className="flex flex-col gap-1 text-sm">
                <span className="text-brass">Model</span>
                <input className="field" maxLength={128} value={model} onChange={(e) => setModel(e.target.value)} disabled={isDemo} />
              </label>
              <ul className="space-y-1 text-xs text-muted">
                {settings.providers.map((p) => (
                  <li key={p.name}>
                    <span className="text-ink">{providerLabel(p.name)}</span>: {p.detail || p.kind}
                  </li>
                ))}
              </ul>
              <button type="submit" className="btn" disabled={saving || isDemo || !provider}>
                {saving ? 'Saving...' : 'Save provider'}
              </button>
              {notice ? <p role="status" className="text-sm text-hud">{notice}</p> : null}
              {isDemo ? <p className="text-xs text-brass">Demo mode does not change anything. Connect Atlas Core to switch providers.</p> : null}
            </form>
          ) : null}
        </section>

        <section aria-labelledby="set-health" className="hud-frame flex flex-col gap-3 p-4">
          <div className="flex items-center justify-between gap-2">
            <h2 id="set-health" className="display text-lg text-brass">
              Server
            </h2>
            <button type="button" className="btn btn-quiet" onClick={() => setRefresh((n) => n + 1)}>
              Check again
            </button>
          </div>
          {health ? (
            <dl className="grid grid-cols-[auto_1fr] gap-x-4 gap-y-1 text-sm">
              <dt className="text-muted">Status</dt>
              <dd className="text-hud">{health.status}</dd>
              <dt className="text-muted">Version</dt>
              <dd>{health.version}</dd>
              <dt className="text-muted">Database</dt>
              <dd>{health.database}</dd>
            </dl>
          ) : (
            <p className="text-sm text-muted">{isDemo ? 'Demo mode: no server is connected.' : 'Server status not known yet.'}</p>
          )}
          {settings ? (
            <>
              <h3 className="text-xs uppercase tracking-[0.15em] text-muted">Permissions (set on the server)</h3>
              <div className="flex flex-wrap gap-2">
                {settings.permissions.length === 0 ? <span className="text-sm text-muted">None listed.</span> : null}
                {settings.permissions.map((p) => (
                  <Pill key={p} tone="muted">
                    {p}
                  </Pill>
                ))}
              </div>
              <InfoNote>Permissions cannot be changed from this screen. The server owner changes them in its configuration.</InfoNote>
              <p className="text-xs text-muted">
                Prompt version {settings.system_prompt_version}. Training candidates:{' '}
                {settings.collect_training_candidates ? 'collected on the server' : 'not collected'}.
              </p>
            </>
          ) : null}
        </section>

        <section aria-labelledby="set-display" className="hud-frame flex flex-col gap-3 p-4">
          <h2 id="set-display" className="display text-lg text-brass">
            Display and sound
          </h2>
          <fieldset className="flex flex-col gap-2 text-sm">
            <legend className="mb-1 text-brass">Theme</legend>
            <label className="flex items-center gap-2">
              <input type="radio" name="theme" checked={prefs.theme === 'doom'} onChange={() => setPrefs({ theme: 'doom' })} />
              Revansh Protocol (green and brass HUD)
            </label>
            <label className="flex items-center gap-2">
              <input type="radio" name="theme" checked={prefs.theme === 'plain'} onChange={() => setPrefs({ theme: 'plain' })} />
              Plain (fewer effects, higher contrast)
            </label>
          </fieldset>
          <fieldset className="flex flex-col gap-2 text-sm">
            <legend className="mb-1 text-brass">Accent colour</legend>
            {ACCENTS.map((a) => (
              <label key={a} className="flex items-center gap-2">
                <input type="radio" name="accent" checked={prefs.accent === a} onChange={() => setPrefs({ accent: a })} />
                {a === 'green' ? 'Green (default)' : a === 'brass' ? 'Brass' : 'Crimson'}
              </label>
            ))}
          </fieldset>
          <label className="flex items-center gap-2 text-sm">
            <input type="checkbox" checked={prefs.effects} onChange={(e) => setPrefs({ effects: e.target.checked })} />
            Visual effects (particles, cursor ring, boot sequence)
          </label>
          <label className="flex items-center gap-2 text-sm">
            <input type="checkbox" checked={prefs.lowEffects} onChange={(e) => setPrefs({ lowEffects: e.target.checked })} />
            Low effects (turns off the WebGL backgrounds, custom cursors, radar and click sparks)
          </label>
          <fieldset className="flex flex-col gap-2 text-sm">
            <legend className="mb-1 text-brass">Custom cursor</legend>
            {CURSOR_LABELS.map(([value, label]) => (
              <label key={value} className="flex items-center gap-2">
                <input type="radio" name="cursor" checked={prefs.cursorStyle === value} disabled={!prefs.effects} onChange={() => setPrefs({ cursorStyle: value })} />
                {label}
              </label>
            ))}
          </fieldset>
          <fieldset className="flex flex-col gap-2 text-sm">
            <legend className="mb-1 text-brass">Background</legend>
            {BACKGROUND_LABELS.map(([value, label]) => (
              <label key={value} className="flex items-center gap-2">
                <input type="radio" name="background" checked={prefs.background === value} disabled={!prefs.effects} onChange={() => setPrefs({ background: value })} />
                {label}
              </label>
            ))}
          </fieldset>
          <label className="flex items-center gap-2 text-sm">
            <input type="checkbox" checked={prefs.crt} disabled={!prefs.effects} onChange={(e) => setPrefs({ crt: e.target.checked })} />
            CRT scanlines
          </label>
          <label className="flex items-center gap-2 text-sm">
            <input type="checkbox" checked={prefs.flicker} disabled={!prefs.effects || !prefs.crt} onChange={(e) => setPrefs({ flicker: e.target.checked })} />
            Screen flicker
          </label>
          <label className="flex items-center gap-2 text-sm">
            <input type="checkbox" checked={prefs.sound} onChange={(e) => setPrefs({ sound: e.target.checked })} />
            Interface sounds (off by default)
          </label>
          <p className="text-xs text-muted">Motion follows your system setting for reduced motion. When it is on, the heavy effects stay off whatever is ticked here.</p>
        </section>

        <section aria-labelledby="set-session" className="hud-frame flex flex-col gap-3 p-4">
          <h2 id="set-session" className="display text-lg text-brass">
            Session
          </h2>
          <p className="text-sm text-muted">
            The access token is kept only in this browser tab and is removed when you sign out or close the tab.
          </p>
          <button
            type="button"
            className="btn btn-quiet self-start"
            onClick={() => {
              endSession()
            }}
          >
            Sign out and lock
          </button>
        </section>
      </div>
    </ModuleFrame>
  )
}
