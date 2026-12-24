// Runs one parsed console command through the existing API client. In demo mode the API is the
// demo client, so every answer is mock output and is labelled as such.
import type { AtlasApi } from '../api/client'
import type { AgentItem, MemoryItem, ToolInfo } from '../api/types'
import { CONSOLE_COMMANDS, type ParsedCommand } from './console'
import { errorText } from './errors'
import { MODULES, type ModuleId } from './modules'
import { ACCENTS, type Accent, type Prefs } from './prefs'
import { providerLabel } from './labels'
import { bump } from './activity'

export type LineKind = 'info' | 'ok' | 'err' | 'reply' | 'mock' | 'cmd' | 'alarm'

export interface OutputLine {
  kind: LineKind
  text: string
}

export interface CommandResult {
  lines: OutputLine[]
  clear?: boolean
  open?: ModuleId | 'hub'
  lock?: boolean
}

export interface ConsoleDeps {
  api: AtlasApi
  isDemo: boolean
  prefs: Prefs
  setPrefs: (patch: Partial<Prefs>) => void
}

const MOCK_HEADER = 'MOCK OUTPUT. Demo mode, nothing was sent to Atlas Core.'

function short(text: string, max = 120): string {
  const flat = text.replace(/\s+/g, ' ').trim()
  return flat.length > max ? `${flat.slice(0, max - 3)}...` : flat
}

function withMock(isDemo: boolean, lines: OutputLine[]): OutputLine[] {
  if (!isDemo) return lines
  return [{ kind: 'mock', text: MOCK_HEADER }, ...lines.map((l) => (l.kind === 'reply' ? { ...l, kind: 'mock' as const } : l))]
}

function helpLines(): OutputLine[] {
  return [
    { kind: 'info', text: 'Commands:' },
    ...CONSOLE_COMMANDS.map((c) => ({ kind: 'info' as const, text: `  ${c.usage}  -  ${c.desc}` })),
    { kind: 'info', text: 'Keys: up and down for history, Tab to complete, Esc to close.' },
  ]
}

export async function runCommand(parsed: ParsedCommand, deps: ConsoleDeps): Promise<CommandResult> {
  if (parsed.kind === 'empty') return { lines: [] }
  if (parsed.kind === 'unknown') {
    return { lines: [{ kind: 'err', text: `Unknown command: ${parsed.name}. Type help.` }] }
  }
  bump('commands')
  const { api, isDemo, prefs, setPrefs } = deps
  const { name, args, rest } = parsed

  try {
    switch (name) {
      case 'help':
        return { lines: helpLines() }

      case 'open': {
        const key = (args[0] ?? '').toLowerCase()
        if (!key) return { lines: [{ kind: 'err', text: 'Say which module. Example: open chat' }] }
        if (key === 'hub' || key === '0') return { lines: [{ kind: 'ok', text: 'Opening the hub.' }], open: 'hub' }
        const byNumber = /^[1-9]$/.test(key) ? MODULES[Number(key) - 1] : undefined
        const found = byNumber ?? MODULES.find((m) => m.id === key || m.label.toLowerCase() === key)
        if (!found) return { lines: [{ kind: 'err', text: `No module called ${key}. Use 1 to 9 or a module name.` }] }
        return { lines: [{ kind: 'ok', text: `Opening ${found.label}.` }], open: found.id }
      }

      case 'chat': {
        if (!rest) return { lines: [{ kind: 'err', text: 'Type a message after chat.' }] }
        bump('chats')
        const res = await api.chat({ message: rest, use_memory: true })
        const meta = isDemo ? '' : ` (${providerLabel(res.provider)})`
        return { lines: withMock(isDemo, [{ kind: 'reply', text: `Atlas${meta}: ${res.reply}` }]) }
      }

      case 'memory': {
        const sub = (args[0] ?? '').toLowerCase()
        if (sub === 'list') {
          const items: MemoryItem[] = await api.listMemory()
          if (items.length === 0) return { lines: withMock(isDemo, [{ kind: 'info', text: 'No memory items yet.' }]) }
          return {
            lines: withMock(
              isDemo,
              items.slice(0, 30).map((m) => ({ kind: 'info' as const, text: `${m.id}  [${m.kind}]  ${short(m.content, 90)}` })),
            ),
          }
        }
        if (sub === 'add') {
          const text = rest.slice(3).trim()
          if (!text) return { lines: [{ kind: 'err', text: 'Type what to remember after memory add.' }] }
          const made = await api.createMemory({ content: text.slice(0, 2000) })
          return { lines: withMock(isDemo, [{ kind: 'ok', text: `Remembered as ${made.id}.` }]) }
        }
        if (sub === 'del') {
          const id = args[1] ?? ''
          if (!id) return { lines: [{ kind: 'err', text: 'Give the id to forget. Use memory list to see ids.' }] }
          await api.deleteMemory(id)
          return { lines: withMock(isDemo, [{ kind: 'ok', text: `Forgot ${id}.` }]) }
        }
        return { lines: [{ kind: 'err', text: 'Use memory list, memory add <text> or memory del <id>.' }] }
      }

      case 'agent': {
        const agents: AgentItem[] = await api.listAgents()
        if (agents.length === 0) return { lines: withMock(isDemo, [{ kind: 'info', text: 'No agents yet.' }]) }
        return {
          lines: withMock(
            isDemo,
            agents.map((a) => ({ kind: 'info' as const, text: `${a.id}  ${a.name}${a.provider ? `  (${providerLabel(a.provider)})` : ''}` })),
          ),
        }
      }

      case 'tool': {
        const sub = (args[0] ?? '').toLowerCase()
        if (sub !== 'run' || !args[1]) {
          const tools: ToolInfo[] = sub === 'run' ? [] : await api.listTools()
          const names = tools.map((t) => t.name).join(', ')
          return { lines: [{ kind: 'err', text: `Use tool run <name>.${names ? ` Tools: ${names}` : ''}` }] }
        }
        const result = await api.executeTool(args[1], {})
        return { lines: withMock(isDemo, [{ kind: 'ok', text: `${result.tool}: ${short(JSON.stringify(result.result) ?? 'done', 300)}` }]) }
      }

      case 'provider': {
        const settings = await api.settings()
        const wanted = (args[0] ?? '').toLowerCase()
        if (!wanted) {
          const list = settings.providers.map((p) => `${providerLabel(p.name)}${p.configured ? '' : ' (not configured)'}`)
          return {
            lines: withMock(isDemo, [
              { kind: 'info', text: `Active: ${providerLabel(settings.active_provider)}` },
              { kind: 'info', text: `Available: ${list.join(', ') || 'none'}` },
            ]),
          }
        }
        const match = settings.providers.find((p) => p.name.toLowerCase() === wanted || providerLabel(p.name).toLowerCase() === rest.toLowerCase())
        if (!match) return { lines: [{ kind: 'err', text: `No provider called ${args[0]}. Type provider to see the list.` }] }
        if (isDemo) {
          return { lines: withMock(isDemo, [{ kind: 'ok', text: `Would switch to ${providerLabel(match.name)}. Demo mode does not change anything.` }]) }
        }
        const updated = await api.updateSettings({ active_provider: match.name })
        return { lines: [{ kind: 'ok', text: `Active provider is now ${providerLabel(updated.active_provider)}.` }] }
      }

      case 'status': {
        const health = await api.health()
        const settings = await api.settings().catch(() => null)
        const lines: OutputLine[] = [
          { kind: 'info', text: `Server: ${health.status} (version ${health.version}, database ${health.database})` },
        ]
        if (settings) lines.push({ kind: 'info', text: `Provider: ${providerLabel(settings.active_provider)}` })
        lines.push({ kind: 'info', text: `Mode: ${isDemo ? 'demo (mock data)' : 'live'}` })
        return { lines: withMock(isDemo, lines) }
      }

      case 'theme': {
        const accent = (args[0] ?? '').toLowerCase() as Accent
        if (!ACCENTS.includes(accent)) return { lines: [{ kind: 'err', text: 'Use theme green, theme brass or theme crimson.' }] }
        setPrefs({ accent })
        return { lines: [{ kind: 'ok', text: `Accent set to ${accent}.` }] }
      }

      case 'sound': {
        const value = (args[0] ?? '').toLowerCase()
        if (value !== 'on' && value !== 'off') return { lines: [{ kind: 'err', text: 'Use sound on or sound off.' }] }
        setPrefs({ sound: value === 'on' })
        return { lines: [{ kind: 'ok', text: `Sound ${value}.` }] }
      }

      case 'matrix': {
        const on = prefs.background !== 'rain'
        setPrefs({ background: on ? 'rain' : 'off' })
        return { lines: [{ kind: 'ok', text: `Code rain ${on ? 'on' : 'off'}.` }] }
      }

      case 'clear':
        return { lines: [], clear: true }

      case 'lockdown':
        return { lines: [{ kind: 'alarm', text: 'Locking the console.' }], lock: true }

      default:
        return { lines: [{ kind: 'err', text: `Unknown command: ${name}.` }] }
    }
  } catch (err) {
    return { lines: [{ kind: 'err', text: errorText(err) }] }
  }
}
