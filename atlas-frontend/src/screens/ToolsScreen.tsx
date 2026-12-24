import { useEffect, useState, type FormEvent } from 'react'
import { useApp } from '../context/appContext'
import { errorText } from '../lib/errors'
import type { ToolInfo, ToolResult } from '../api/types'
import { ModuleFrame, DemoBanner, ErrorNote, InfoNote, HudFrame } from '../components/ui'

export function ToolsScreen({ onBack }: { onBack: () => void }) {
  const { api, isDemo, demoReason, cue } = useApp()
  const [tools, setTools] = useState<ToolInfo[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)
  const [selected, setSelected] = useState('')
  const [argsText, setArgsText] = useState('{}')
  const [running, setRunning] = useState(false)
  const [result, setResult] = useState<ToolResult | null>(null)

  useEffect(() => {
    let live = true
    api
      .listTools()
      .then((list) => {
        if (live) {
          setTools(list)
          setSelected(list[0]?.name ?? '')
        }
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

  const run = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    setError(null)
    setResult(null)
    let args: Record<string, unknown>
    try {
      const parsed: unknown = JSON.parse(argsText || '{}')
      if (typeof parsed !== 'object' || parsed === null || Array.isArray(parsed)) {
        setError('The arguments must be a JSON object, for example {} or {"name": "value"}.')
        return
      }
      args = parsed as Record<string, unknown>
    } catch {
      setError('The arguments are not valid JSON. Check the braces and quotes.')
      return
    }
    if (!selected) return
    setRunning(true)
    try {
      const res = await api.executeTool(selected, args)
      setResult(res)
      cue('select')
    } catch (err) {
      setError(errorText(err))
    } finally {
      setRunning(false)
    }
  }

  return (
    <ModuleFrame title="Tools" subtitle="Run the tools the server allows. Only the server decides what each tool may do." onBack={onBack}>
      {isDemo ? <DemoBanner reason={demoReason} /> : null}
      <InfoNote>Running a tool needs the tools permission on the server. Results are shown exactly as the server returns them.</InfoNote>

      <div className="grid gap-4 md:grid-cols-[1fr_1.2fr]">
        <section aria-labelledby="tool-list" className="flex flex-col gap-3">
          <h2 id="tool-list" className="display text-lg text-brass">
            Available tools
          </h2>
          {loading ? <p className="text-sm text-muted">Loading...</p> : null}
          {!loading && tools.length === 0 && !error ? <p className="text-sm text-muted">No tools are available.</p> : null}
          <ul className="flex flex-col gap-2">
            {tools.map((t) => (
              <li key={t.name}>
                <button
                  type="button"
                  aria-pressed={t.name === selected}
                  onClick={() => {
                    setSelected(t.name)
                    setResult(null)
                  }}
                  className={`w-full border px-3 py-2 text-left ${
                    t.name === selected ? 'border-hud bg-hud/10' : 'border-verdigris/30 hover:border-hud/60'
                  }`}
                >
                  <span className="block font-bold text-hud">{t.name}</span>
                  <span className="block text-sm text-muted">{t.description}</span>
                </button>
              </li>
            ))}
          </ul>
        </section>

        <div className="flex flex-col gap-3">
          <form onSubmit={run} className="hud-frame flex flex-col gap-3 p-4" aria-label="Run a tool">
            <label className="flex flex-col gap-1 text-sm">
              <span className="text-brass">Arguments (JSON object)</span>
              <textarea
                className="field min-h-[5rem] font-mono text-sm"
                value={argsText}
                onChange={(e) => setArgsText(e.target.value)}
                spellCheck={false}
              />
            </label>
            <button type="submit" className="btn" disabled={running || !selected}>
              {running ? 'Running...' : `Run ${selected || 'tool'}`}
            </button>
          </form>

          {error ? <ErrorNote message={error} /> : null}

          <HudFrame className="flex min-h-[8rem] flex-col gap-2 p-4">
            <h2 className="text-xs uppercase tracking-[0.15em] text-muted">Result</h2>
            {result ? (
              <pre
                className="max-h-72 overflow-auto whitespace-pre-wrap break-words text-sm text-hud"
                aria-live="polite"
                tabIndex={0}
              >
                {JSON.stringify(result.result, null, 2)}
              </pre>
            ) : (
              <p className="text-sm text-muted">No result yet.</p>
            )}
          </HudFrame>
        </div>
      </div>
    </ModuleFrame>
  )
}
