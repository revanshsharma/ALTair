import { useEffect, useRef, useState, type FormEvent, type KeyboardEvent } from 'react'
import { useReducedMotion } from 'framer-motion'
import { useApp } from '../context/appContext'
import { errorText } from '../lib/errors'
import { CommandHistory, complete, parseCommand, CONSOLE_COMMANDS } from '../lib/console'
import { runCommand, type OutputLine } from '../lib/consoleCommands'
import { announceActivity } from '../lib/activity'
import { ModuleFrame } from './ui'
import type { ModuleId } from '../lib/modules'

interface Entry extends OutputLine {
  id: number
  animate: boolean
}

const WELCOME: OutputLine[] = [
  { kind: 'info', text: 'REVANSH PROTOCOL command console. Type help to list commands.' },
]

// Types a line out one step at a time. Reduced motion shows the whole line at once.
function TypeLine({ text, animate }: { text: string; animate: boolean }) {
  const reduce = useReducedMotion()
  const [count, setCount] = useState(animate && !reduce ? 0 : text.length)

  useEffect(() => {
    if (count >= text.length) return
    const step = Math.max(1, Math.ceil(text.length / 70))
    const id = window.setTimeout(() => setCount((n) => Math.min(text.length, n + step)), 14)
    return () => window.clearTimeout(id)
  }, [count, text])

  return <>{text.slice(0, count)}</>
}

const KIND_CLASS: Record<OutputLine['kind'], string> = {
  info: 'text-muted',
  ok: 'text-hud',
  err: 'text-alarm',
  reply: 'text-ink',
  mock: 'text-brass',
  cmd: 'text-brass',
  alarm: 'text-alarm',
}

interface Props {
  // Overlay mode is the drop-down panel. Module mode is the full page inside the hub.
  mode: 'overlay' | 'module'
  onClose?: () => void
}

export function ConsolePanel({ mode, onClose }: Props) {
  const { api, isDemo, prefs, setPrefs, endSession, navigate, cue } = useApp()
  const [entries, setEntries] = useState<Entry[]>(() => WELCOME.map((l, i) => ({ ...l, id: i, animate: false })))
  const [input, setInput] = useState('')
  const [busy, setBusy] = useState(false)
  const [hint, setHint] = useState('')
  const [catalog, setCatalog] = useState<{ providers: string[]; tools: string[] }>({ providers: [], tools: [] })
  const nextId = useRef(WELCOME.length)
  const history = useRef(new CommandHistory())
  const outRef = useRef<HTMLDivElement>(null)
  const inputRef = useRef<HTMLInputElement>(null)

  useEffect(() => {
    inputRef.current?.focus()
    if (isDemo) {
      setEntries((prev) => [...prev, { id: nextId.current++, kind: 'mock', text: 'DEMO MODE. Every answer here is mock output.', animate: false }])
    }
  }, [isDemo])

  // Load provider and tool names for Tab completion. Failure just means fewer completions.
  useEffect(() => {
    let live = true
    Promise.allSettled([api.settings(), api.listTools()]).then(([s, t]) => {
      if (!live) return
      setCatalog({
        providers: s.status === 'fulfilled' ? s.value.providers.map((p) => p.name) : [],
        tools: t.status === 'fulfilled' ? t.value.map((x) => x.name) : [],
      })
    })
    return () => {
      live = false
    }
  }, [api])

  useEffect(() => {
    const el = outRef.current
    if (el) el.scrollTop = el.scrollHeight
  }, [entries, busy])

  const append = (lines: OutputLine[]) => {
    const base = nextId.current
    nextId.current += lines.length
    setEntries((prev) => [...prev, ...lines.map((l, i) => ({ ...l, id: base + i, animate: true }))])
  }

  const submit = async (raw: string) => {
    const parsed = parseCommand(raw)
    if (parsed.kind === 'empty') return
    history.current.push(raw)
    const base = nextId.current
    nextId.current += 1
    setEntries((prev) => [...prev, { id: base, kind: 'cmd', text: `atlas> ${raw.trim()}`, animate: false }])
    if (parsed.kind === 'unknown') {
      append([{ kind: 'err', text: `Unknown command: ${parsed.name}. Type help.` }])
      return
    }
    setBusy(true)
    announceActivity(0.8)
    try {
      const res = await runCommand(parsed, { api, isDemo, prefs, setPrefs })
      if (res.clear) {
        setEntries([])
      } else {
        append(res.lines)
      }
      cue('select')
      if (res.lock) {
        endSession()
        return
      }
      if (res.open !== undefined) {
        navigate(res.open === 'hub' ? null : (res.open as ModuleId))
      }
    } catch (err) {
      append([{ kind: 'err', text: errorText(err) }])
    } finally {
      setBusy(false)
      announceActivity(0)
    }
  }

  const onSubmit = (e: FormEvent) => {
    e.preventDefault()
    const value = input
    setInput('')
    setHint('')
    void submit(value)
  }

  const onKeyDown = (e: KeyboardEvent<HTMLInputElement>) => {
    if (e.key === 'ArrowUp') {
      e.preventDefault()
      setInput((cur) => history.current.prev(cur))
    } else if (e.key === 'ArrowDown') {
      e.preventDefault()
      setInput(history.current.next())
    } else if (e.key === 'Tab') {
      e.preventDefault()
      const res = complete(input, catalog)
      setInput(res.value)
      setHint(res.options.length > 1 ? res.options.join('  ') : '')
    } else if (e.key === 'Escape' && mode === 'overlay' && onClose) {
      e.preventDefault()
      onClose()
    }
  }

  const body = (
    <div className="flex h-full min-h-0 flex-col gap-2">
      <div
        ref={outRef}
        role="log"
        aria-live="polite"
        aria-label="Console output"
        className="min-h-[8rem] flex-1 overflow-y-auto border border-verdigris/20 bg-void/70 p-3 font-hud text-sm leading-relaxed"
      >
        {entries.map((l) => (
          <p key={l.id} className={`whitespace-pre-wrap break-words ${KIND_CLASS[l.kind]}`}>
            <TypeLine text={l.text} animate={l.animate} />
          </p>
        ))}
        {busy ? <p className="blink text-hud">Working...</p> : null}
      </div>
      {hint ? <p className="font-hud text-xs text-muted">{hint}</p> : null}
      <form onSubmit={onSubmit} className="flex items-center gap-2 border border-verdigris/40 bg-void px-3 py-2 font-hud focus-within:border-hud">
        <label htmlFor="console-input" className="shrink-0 text-hud">
          atlas&gt;
        </label>
        <input
          id="console-input"
          ref={inputRef}
          type="text"
          autoComplete="off"
          spellCheck={false}
          value={input}
          onChange={(e) => setInput(e.target.value)}
          onKeyDown={onKeyDown}
          maxLength={2000}
          aria-describedby="console-help"
          placeholder="type a command"
          className="min-w-0 flex-1 bg-transparent text-ink placeholder:text-muted/60"
        />
      </form>
      <p id="console-help" className="sr-only">
        Commands: {CONSOLE_COMMANDS.map((c) => c.name).join(', ')}. Up and down for history, Tab to complete.
      </p>
    </div>
  )

  if (mode === 'module') {
    return (
      <ModuleFrame title="Console" subtitle="Type commands. Up and down for history, Tab to complete." onBack={() => navigate(null)}>
        <div className="flex min-h-[60vh] flex-1 flex-col">{body}</div>
      </ModuleFrame>
    )
  }
  return (
    <div role="dialog" aria-modal="false" aria-label="Command console" className="hud-frame flex h-[52vh] min-h-[16rem] flex-col gap-2 bg-void/95 p-3 backdrop-blur">
      {body}
    </div>
  )
}
