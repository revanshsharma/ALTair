import { useEffect, useState, type FormEvent } from 'react'
import { useApp } from '../context/appContext'
import { errorText } from '../lib/errors'
import type { MemoryItem, MemoryKind } from '../api/types'
import { ModuleFrame, DemoBanner, ErrorNote, InfoNote, HudFrame, Pill } from '../components/ui'

const KINDS: MemoryKind[] = ['preference', 'fact', 'note']

export function MemoryScreen({ onBack }: { onBack: () => void }) {
  const { api, isDemo, demoReason, cue } = useApp()
  const [items, setItems] = useState<MemoryItem[]>([])
  const [filter, setFilter] = useState<'all' | MemoryKind>('all')
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)
  const [notice, setNotice] = useState<string | null>(null)
  const [kind, setKind] = useState<MemoryKind>('note')
  const [content, setContent] = useState('')
  const [tags, setTags] = useState('')
  const [sensitive, setSensitive] = useState(false)
  const [confirmId, setConfirmId] = useState<string | null>(null)
  const [refresh, setRefresh] = useState(0)

  useEffect(() => {
    let live = true
    api
      .listMemory(filter === 'all' ? undefined : filter)
      .then((list) => {
        if (live) setItems(list)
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
  }, [api, filter, refresh])

  const add = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    const text = content.trim()
    if (!text) return
    setError(null)
    setNotice(null)
    try {
      const created = await api.createMemory({
        kind,
        content: text,
        tags: tags
          .split(',')
          .map((t) => t.trim())
          .filter(Boolean)
          .slice(0, 10),
        sensitive,
      })
      setItems((prev) => [created, ...prev])
      setContent('')
      setTags('')
      setSensitive(false)
      setNotice('Saved.')
      cue('select')
    } catch (err) {
      setError(errorText(err))
    }
  }

  const toggleSensitive = async (item: MemoryItem) => {
    setError(null)
    try {
      const updated = await api.updateMemory(item.id, { sensitive: !item.sensitive })
      setItems((prev) => prev.map((m) => (m.id === item.id ? updated : m)))
    } catch (err) {
      setError(errorText(err))
    }
  }

  const remove = async (id: string) => {
    setError(null)
    try {
      await api.deleteMemory(id)
      setItems((prev) => prev.filter((m) => m.id !== id))
      setConfirmId(null)
      cue('back')
    } catch (err) {
      setError(errorText(err))
    }
  }

  return (
    <ModuleFrame
      title="Memory"
      subtitle="What Atlas may remember about you. Sensitive items are left out of automatic recall."
      onBack={onBack}
    >
      {isDemo ? <DemoBanner reason={demoReason} /> : null}
      <InfoNote>
        Sensitive items are kept, but they are left out of automatic recall. Changing permissions is done in the server settings, not here.
      </InfoNote>

      <div className="grid gap-4 md:grid-cols-[1fr_1.1fr]">
        <form onSubmit={add} className="hud-frame flex flex-col gap-3 p-4" aria-labelledby="mem-add">
          <h2 id="mem-add" className="display text-lg text-brass">
            Add a memory
          </h2>
          <label className="flex flex-col gap-1 text-sm">
            <span className="text-brass">Kind</span>
            <select className="field" value={kind} onChange={(e) => setKind(e.target.value as MemoryKind)}>
              {KINDS.map((k) => (
                <option key={k} value={k}>
                  {k}
                </option>
              ))}
            </select>
          </label>
          <label className="flex flex-col gap-1 text-sm">
            <span className="text-brass">What to remember</span>
            <textarea
              className="field min-h-[5rem]"
              maxLength={2000}
              value={content}
              onChange={(e) => setContent(e.target.value)}
              required
            />
          </label>
          <label className="flex flex-col gap-1 text-sm">
            <span className="text-brass">Tags (comma separated, up to 10)</span>
            <input className="field" value={tags} onChange={(e) => setTags(e.target.value)} />
          </label>
          <label className="flex items-center gap-2 text-sm text-muted">
            <input type="checkbox" checked={sensitive} onChange={(e) => setSensitive(e.target.checked)} />
            Mark as sensitive (left out of automatic recall)
          </label>
          <button type="submit" className="btn" disabled={!content.trim()}>
            Save memory
          </button>
          {notice ? <p className="text-sm text-hud" role="status">{notice}</p> : null}
        </form>

        <section aria-labelledby="mem-list" className="flex min-w-0 flex-col gap-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h2 id="mem-list" className="display text-lg text-brass">
              Saved items
            </h2>
            <div className="flex items-center gap-2">
              <label className="flex items-center gap-2 text-sm text-muted">
                Show
                <select
                  className="field"
                  value={filter}
                  onChange={(e) => {
                    setLoading(true)
                    setFilter(e.target.value as 'all' | MemoryKind)
                  }}
                >
                  <option value="all">all</option>
                  {KINDS.map((k) => (
                    <option key={k} value={k}>
                      {k}
                    </option>
                  ))}
                </select>
              </label>
              <button
                type="button"
                className="btn btn-quiet"
                onClick={() => {
                  setLoading(true)
                  setRefresh((n) => n + 1)
                }}
              >
                Refresh
              </button>
            </div>
          </div>

          {error ? <ErrorNote message={error} /> : null}
          {loading ? <p className="text-sm text-muted">Loading...</p> : null}
          {!loading && items.length === 0 && !error ? <p className="text-sm text-muted">Nothing saved yet.</p> : null}

          <ul className="flex flex-col gap-2">
            {items.map((item) => (
              <li key={item.id}>
                <HudFrame className="flex flex-col gap-2 p-3">
                  <div className="flex flex-wrap items-center gap-2">
                    <Pill tone="muted">{item.kind}</Pill>
                    {item.sensitive ? <Pill tone="alarm">sensitive</Pill> : null}
                    {item.tags.map((t) => (
                      <span key={t} className="text-xs text-muted">#{t}</span>
                    ))}
                  </div>
                  <p className="whitespace-pre-wrap break-words text-sm text-ink">{item.content}</p>
                  <div className="flex flex-wrap gap-2">
                    <button type="button" className="btn btn-quiet" onClick={() => void toggleSensitive(item)}>
                      {item.sensitive ? 'Unmark sensitive' : 'Mark sensitive'}
                    </button>
                    {confirmId === item.id ? (
                      <>
                        <button type="button" className="btn" onClick={() => void remove(item.id)}>
                          Confirm delete
                        </button>
                        <button type="button" className="btn btn-quiet" onClick={() => setConfirmId(null)}>
                          Keep it
                        </button>
                      </>
                    ) : (
                      <button type="button" className="btn btn-quiet" onClick={() => setConfirmId(item.id)}>
                        Delete
                      </button>
                    )}
                  </div>
                </HudFrame>
              </li>
            ))}
          </ul>
        </section>
      </div>
    </ModuleFrame>
  )
}
