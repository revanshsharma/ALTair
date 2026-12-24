import { useEffect, useRef, useState, type FormEvent } from 'react'
import { useApp } from '../context/appContext'
import { errorText } from '../lib/errors'
import {
  createConversation,
  isValidSessionId,
  loadConversations,
  saveConversations,
  titleFrom,
  type Conversation,
  type StoredMessage,
} from '../lib/conversations'
import { newId } from '../lib/session'
import type { Settings } from '../api/types'
import { ModuleFrame, DemoBanner, ErrorNote, Pill } from '../components/ui'
import TextType from '../components/reactbits/TextType'
import { useReducedMotion } from 'framer-motion'
import { providerLabel } from '../lib/labels'
import { announceActivity } from '../lib/activity'

const MAX_MESSAGE = 8000

export function ChatScreen({ onBack }: { onBack: () => void }) {
  const { api, isDemo, demoReason, cue, prefs } = useApp()
  const reduce = useReducedMotion()
  const [conversations, setConversations] = useState<Conversation[]>(() => loadConversations())
  const [activeId, setActiveId] = useState<string | null>(() => loadConversations()[0]?.id ?? null)
  const [input, setInput] = useState('')
  const [sending, setSending] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [settings, setSettings] = useState<Settings | null>(null)
  const [provider, setProvider] = useState('')
  const [useMemory, setUseMemory] = useState(true)
  const [freshId, setFreshId] = useState<string | null>(null)
  const [actionNote, setActionNote] = useState('')
  const logRef = useRef<HTMLDivElement>(null)

  const active = conversations.find((c) => c.id === activeId) ?? null

  useEffect(() => {
    let live = true
    api
      .settings()
      .then((s) => {
        if (live) setSettings(s)
      })
      .catch(() => {
        // The provider list is optional. Chat still works with the server default.
      })
    return () => {
      live = false
    }
  }, [api])

  useEffect(() => {
    const el = logRef.current
    if (el) el.scrollTop = el.scrollHeight
  }, [active?.messages.length, sending])

  const commit = (next: Conversation[]) => {
    setConversations(next)
    saveConversations(next)
  }

  const newChat = () => {
    const fresh = createConversation()
    commit([fresh, ...conversations].slice(0, 30))
    setActiveId(fresh.id)
    setError(null)
    cue('select')
  }

  const removeChat = (id: string) => {
    const next = conversations.filter((c) => c.id !== id)
    commit(next)
    if (activeId === id) setActiveId(next[0]?.id ?? null)
  }

  const appendMessages = (convId: string, messages: StoredMessage[], title?: string) => {
    setConversations((prev) => {
      const next = prev.map((c) =>
        c.id === convId
          ? {
              ...c,
              title: title ?? c.title,
              updatedAt: new Date().toISOString(),
              messages: [...c.messages, ...messages].slice(-200),
            }
          : c,
      )
      saveConversations(next)
      return next
    })
  }

  const send = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    const text = input.trim()
    if (!text || sending) return
    if (text.length > MAX_MESSAGE) {
      setError(`Keep messages under ${MAX_MESSAGE} characters.`)
      return
    }

    let conv = active
    if (!conv) {
      conv = createConversation()
      commit([conv, ...conversations].slice(0, 30))
      setActiveId(conv.id)
    }
    const convId = conv.id
    const sessionId = isValidSessionId(convId) ? convId : newId().slice(0, 36)
    const isFirst = conv.messages.length === 0

    setInput('')
    setError(null)
    setSending(true)
    appendMessages(convId, [{ id: newId(), role: 'user', text, at: new Date().toISOString() }], isFirst ? titleFrom(text) : undefined)

    try {
      const res = await api.chat({
        message: text,
        session_id: sessionId,
        provider: provider || null,
        use_memory: useMemory,
      })
      const replyId = newId()
      appendMessages(convId, [
        {
          id: replyId,
          role: 'assistant',
          text: res.reply,
          at: new Date().toISOString(),
          meta: isDemo ? 'Demo mode, canned reply' : `${providerLabel(res.provider)} · ${res.model} · memory items used: ${res.memory_used}`,
        },
      ])
      setFreshId(replyId)
      cue('select')
    } catch (err) {
      setError(errorText(err))
      appendMessages(convId, [{ id: newId(), role: 'system', text: 'No reply was received.', at: new Date().toISOString() }])
    } finally {
      setSending(false)
      announceActivity(0)
    }
  }

  const providers = settings?.providers ?? []

  const copyText = async (text: string) => {
    try {
      await navigator.clipboard.writeText(text)
      setActionNote('Reply copied.')
    } catch {
      setActionNote('Copy was blocked by the browser. Select the text and copy it instead.')
    }
  }

  const rememberText = async (text: string) => {
    try {
      await api.createMemory({ content: text.slice(0, 2000) })
      setActionNote('Saved to memory.')
    } catch (err) {
      setActionNote(errorText(err))
    }
  }

  return (
    <ModuleFrame
      title="Chat"
      subtitle="Write to Atlas. Conversations are kept in this browser only."
      onBack={onBack}
    >
      {isDemo ? <DemoBanner reason={demoReason} /> : null}

      <div className="grid min-h-0 flex-1 gap-4 md:grid-cols-[14rem_1fr]">
        <aside aria-label="Conversations" className="hud-frame flex flex-col gap-2 p-3">
          <button type="button" className="btn btn-quiet" onClick={newChat}>
            New conversation
          </button>
          <ul className="flex max-h-48 flex-col gap-1 overflow-y-auto md:max-h-none">
            {conversations.length === 0 ? <li className="text-sm text-muted">No conversations yet.</li> : null}
            {conversations.map((c) => (
              <li key={c.id} className="flex items-center gap-1">
                <button
                  type="button"
                  aria-current={c.id === activeId ? 'true' : undefined}
                  onClick={() => {
                    setActiveId(c.id)
                    setError(null)
                  }}
                  className={`min-w-0 flex-1 truncate border px-2 py-1 text-left text-sm ${
                    c.id === activeId ? 'border-hud text-hud' : 'border-verdigris/30 text-ink hover:border-hud/60'
                  }`}
                >
                  {c.title}
                </button>
                <button
                  type="button"
                  aria-label={`Delete conversation ${c.title}`}
                  onClick={() => removeChat(c.id)}
                  className="border border-verdigris/30 px-2 py-1 text-xs text-muted hover:text-alarm"
                >
                  Del
                </button>
              </li>
            ))}
          </ul>
        </aside>

        <section aria-label="Conversation" className="hud-frame flex min-h-[24rem] flex-col gap-3 p-3">
          <div className="flex flex-wrap items-end gap-3">
            <label className="flex flex-col gap-1 text-sm">
              <span className="text-brass">Provider</span>
              <select className="field" value={provider} onChange={(e) => setProvider(e.target.value)} disabled={isDemo}>
                <option value="">Server default{settings ? ` (${providerLabel(settings.active_provider)})` : ''}</option>
                {providers.map((p) => (
                  <option key={p.name} value={p.name}>
                    {providerLabel(p.name)}
                    {p.configured ? '' : ' (not configured)'}
                  </option>
                ))}
              </select>
            </label>
            <label className="flex items-center gap-2 pb-2 text-sm text-muted">
              <input type="checkbox" checked={useMemory} onChange={(e) => setUseMemory(e.target.checked)} />
              Use saved memory
            </label>
            <Pill tone="muted">{isDemo ? 'Demo replies only' : 'Server replies'}</Pill>
          </div>

          <div
            ref={logRef}
            role="log"
            aria-live="polite"
            aria-label="Messages"
            className="flex min-h-[14rem] flex-1 flex-col gap-3 overflow-y-auto border border-verdigris/20 bg-void/60 p-3"
          >
            {!active || active.messages.length === 0 ? (
              <p className="text-sm text-muted">Start by writing a message below. Your words go to Atlas Core.</p>
            ) : null}
            {active?.messages.map((m) => (
              <div
                key={m.id}
                className={`max-w-[92%] border px-3 py-2 text-sm ${
                  m.role === 'user'
                    ? 'self-end border-brass-dim bg-brass/5 text-ink'
                    : m.role === 'assistant'
                      ? 'self-start border-hud/40 bg-hud/5 text-ink'
                      : 'self-center border-alarm/40 text-alarm'
                }`}
              >
                <p className="mb-1 text-[0.65rem] uppercase tracking-[0.15em] text-muted">
                  {m.role === 'user' ? 'You' : m.role === 'assistant' ? 'Atlas' : 'Note'}
                </p>
                <p className="whitespace-pre-wrap break-words">
                  {m.role === 'assistant' && m.id === freshId && prefs.effects && !reduce ? (
                    <TextType as="span" text={m.text} typingSpeed={14} showCursor cursorCharacter="_" loop={false} />
                  ) : (
                    m.text
                  )}
                </p>
                {m.meta ? <p className="mt-1 text-xs text-muted">{m.meta}</p> : null}
                {m.role === 'assistant' ? (
                  <div className="mt-2 flex flex-wrap gap-2">
                    <button type="button" className="btn btn-quiet px-2 py-1 text-xs" onClick={() => void copyText(m.text)}>
                      Copy reply
                    </button>
                    <button type="button" className="btn btn-quiet px-2 py-1 text-xs" onClick={() => void rememberText(m.text)} disabled={isDemo}>
                      Remember this
                    </button>
                  </div>
                ) : null}
              </div>
            ))}
            {sending ? <p className="text-sm text-hud blink">Atlas is working...</p> : null}
            {actionNote ? <p role="status" className="self-center text-xs text-hud">{actionNote}</p> : null}
          </div>

          {error ? <ErrorNote message={error} /> : null}

          <form onSubmit={send} className="flex flex-col gap-2 sm:flex-row sm:items-end">
            <label className="flex flex-1 flex-col gap-1 text-sm">
              <span className="sr-only">Message</span>
              <textarea
                className="field min-h-[3rem] resize-y"
                rows={2}
                maxLength={MAX_MESSAGE}
                value={input}
                onChange={(e) => setInput(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter' && !e.shiftKey) {
                    e.preventDefault()
                    e.currentTarget.form?.requestSubmit()
                  }
                }}
                placeholder="Write a message. Enter sends, Shift+Enter adds a line."
              />
            </label>
            <button type="submit" className="btn" disabled={sending || !input.trim()}>
              {sending ? 'Sending...' : 'Send'}
            </button>
          </form>
        </section>
      </div>
    </ModuleFrame>
  )
}
