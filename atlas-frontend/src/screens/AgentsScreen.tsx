import { useEffect, useState, type FormEvent } from 'react'
import { useApp } from '../context/appContext'
import { errorText } from '../lib/errors'
import type { AgentItem } from '../api/types'
import { ModuleFrame, DemoBanner, ErrorNote, InfoNote, HudFrame, Pill } from '../components/ui'

export function AgentsScreen({ onBack }: { onBack: () => void }) {
  const { api, isDemo, demoReason, cue } = useApp()
  const [agents, setAgents] = useState<AgentItem[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)
  const [notice, setNotice] = useState<string | null>(null)
  const [name, setName] = useState('')
  const [description, setDescription] = useState('')
  const [prompt, setPrompt] = useState('')
  const [enabled, setEnabled] = useState(true)
  const [saving, setSaving] = useState(false)

  useEffect(() => {
    let live = true
    api
      .listAgents()
      .then((list) => {
        if (live) setAgents(list)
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
  }, [api])

  const create = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    setError(null)
    setNotice(null)
    setSaving(true)
    try {
      const made = await api.createAgent({
        name: name.trim(),
        description: description.trim(),
        system_prompt: prompt.trim(),
        enabled,
      })
      setAgents((prev) => [made, ...prev])
      setName('')
      setDescription('')
      setPrompt('')
      setEnabled(true)
      setNotice(`Created ${made.name}.`)
      cue('select')
    } catch (err) {
      setError(errorText(err))
    } finally {
      setSaving(false)
    }
  }

  return (
    <ModuleFrame title="Agents" subtitle="Named assistants with their own instructions." onBack={onBack}>
      {isDemo ? <DemoBanner reason={demoReason} /> : null}
      <InfoNote>Creating an agent needs the settings permission on the server. If it is not granted, Atlas will say so.</InfoNote>

      <div className="grid gap-4 md:grid-cols-[1fr_1fr]">
        <form onSubmit={create} className="hud-frame flex flex-col gap-3 p-4" aria-labelledby="agent-new">
          <h2 id="agent-new" className="display text-lg text-brass">
            New agent
          </h2>
          <label className="flex flex-col gap-1 text-sm">
            <span className="text-brass">Name</span>
            <input className="field" required maxLength={64} value={name} onChange={(e) => setName(e.target.value)} />
          </label>
          <label className="flex flex-col gap-1 text-sm">
            <span className="text-brass">Description</span>
            <input className="field" maxLength={300} value={description} onChange={(e) => setDescription(e.target.value)} />
          </label>
          <label className="flex flex-col gap-1 text-sm">
            <span className="text-brass">Instructions</span>
            <textarea className="field min-h-[6rem]" maxLength={4000} value={prompt} onChange={(e) => setPrompt(e.target.value)} />
          </label>
          <label className="flex items-center gap-2 text-sm text-muted">
            <input type="checkbox" checked={enabled} onChange={(e) => setEnabled(e.target.checked)} />
            Enabled
          </label>
          <button type="submit" className="btn" disabled={saving || !name.trim()}>
            {saving ? 'Creating...' : 'Create agent'}
          </button>
          {notice ? <p role="status" className="text-sm text-hud">{notice}</p> : null}
        </form>

        <section aria-labelledby="agent-list" className="flex min-w-0 flex-col gap-3">
          <h2 id="agent-list" className="display text-lg text-brass">
            Existing agents
          </h2>
          {error ? <ErrorNote message={error} /> : null}
          {loading ? <p className="text-sm text-muted">Loading...</p> : null}
          {!loading && agents.length === 0 && !error ? <p className="text-sm text-muted">No agents yet.</p> : null}
          <ul className="flex flex-col gap-2">
            {agents.map((a) => (
              <li key={a.id}>
                <HudFrame className="flex flex-col gap-2 p-3">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="display text-brass">{a.name}</span>
                    <Pill tone={a.enabled ? 'hud' : 'muted'}>{a.enabled ? 'enabled' : 'off'}</Pill>
                    {a.provider ? <Pill tone="muted">{a.provider}</Pill> : null}
                  </div>
                  {a.description ? <p className="text-sm text-ink">{a.description}</p> : null}
                  {a.system_prompt ? <p className="line-clamp-3 text-xs text-muted">{a.system_prompt}</p> : null}
                </HudFrame>
              </li>
            ))}
          </ul>
        </section>
      </div>
    </ModuleFrame>
  )
}
