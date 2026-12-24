// Pure parts of the command console: the command list, the parser, tab completion and input history.
// No React and no network here, so every rule can be tested on its own.
import { ACCENTS } from './prefs'

export interface CommandSpec {
  name: string
  usage: string
  desc: string
}

export const CONSOLE_COMMANDS: readonly CommandSpec[] = [
  { name: 'help', usage: 'help', desc: 'List the commands' },
  { name: 'open', usage: 'open <module>', desc: 'Open a module by name or number 1-9, or hub' },
  { name: 'chat', usage: 'chat <message>', desc: 'Send a message to Atlas' },
  { name: 'memory', usage: 'memory list | add <text> | del <id>', desc: 'Read, add or remove memory items' },
  { name: 'agent', usage: 'agent list', desc: 'List named assistants' },
  { name: 'tool', usage: 'tool run <name>', desc: 'Run a tool the server allows' },
  { name: 'provider', usage: 'provider [name]', desc: 'Show or switch the active provider' },
  { name: 'status', usage: 'status', desc: 'Show server health' },
  { name: 'theme', usage: 'theme green | brass | crimson', desc: 'Change the accent colour' },
  { name: 'sound', usage: 'sound on | off', desc: 'Interface blips (off by default)' },
  { name: 'matrix', usage: 'matrix', desc: 'Toggle the code rain background' },
  { name: 'clear', usage: 'clear', desc: 'Clear the console output' },
  { name: 'lockdown', usage: 'lockdown', desc: 'Sign out and lock the console' },
]

// Typed words that map onto another command.
const ALIASES: Record<string, string> = { agents: 'agent', tools: 'tool', cls: 'clear' }

export const MODULE_IDS: readonly string[] = ['chat', 'voice', 'vision', 'gesture', 'memory', 'agents', 'tools', 'settings', 'console']

export type ParsedCommand =
  | { kind: 'empty' }
  | { kind: 'unknown'; name: string }
  | { kind: 'ok'; name: string; args: string[]; rest: string }

export function parseCommand(line: string): ParsedCommand {
  const text = line.trim()
  if (!text) return { kind: 'empty' }
  const [first = ''] = text.split(/\s+/)
  const typed = first.toLowerCase()
  const name = ALIASES[typed] ?? typed
  if (!CONSOLE_COMMANDS.some((c) => c.name === name)) return { kind: 'unknown', name: typed }
  const rest = text.slice(first.length).trim()
  return { kind: 'ok', name, args: rest ? rest.split(/\s+/) : [], rest }
}

export interface CompletionSource {
  providers: readonly string[]
  tools: readonly string[]
}

// Options for the word being typed, given the words already typed before it (command name first).
function optionsFor(prior: readonly string[], source: CompletionSource): string[] {
  const cmd = prior[0] ? (ALIASES[prior[0].toLowerCase()] ?? prior[0].toLowerCase()) : ''
  const after = prior.slice(1)
  switch (cmd) {
    case 'open':
      return after.length === 0 ? [...MODULE_IDS, 'hub'] : []
    case 'theme':
      return after.length === 0 ? [...ACCENTS] : []
    case 'sound':
      return after.length === 0 ? ['on', 'off'] : []
    case 'provider':
      return after.length === 0 ? [...source.providers] : []
    case 'memory':
      return after.length === 0 ? ['list', 'add', 'del'] : []
    case 'agent':
      return after.length === 0 ? ['list'] : []
    case 'tool':
      if (after.length === 0) return ['run']
      if (after.length === 1 && after[0] === 'run') return [...source.tools]
      return []
    default:
      return []
  }
}

function commonPrefix(words: readonly string[]): string {
  if (words.length === 0) return ''
  let p = words[0]
  for (const w of words.slice(1)) {
    while (!w.startsWith(p)) p = p.slice(0, -1)
  }
  return p
}

export interface Completion {
  value: string
  options: string[]
}

// Tab completion. One match fills the word and adds a space. Several matches fill the shared start
// and return the list so the console can show it.
export function complete(input: string, source: CompletionSource): Completion {
  const endsWithSpace = /\s$/.test(input)
  const words = input.trimStart().split(/\s+/).filter((w) => w.length > 0)
  const current = endsWithSpace || words.length === 0 ? '' : (words.pop() ?? '')
  const prior = words
  const lowered = current.toLowerCase()

  const pool =
    prior.length === 0
      ? CONSOLE_COMMANDS.map((c) => c.name)
      : optionsFor(prior, source)
  const matches = pool.filter((p) => p.toLowerCase().startsWith(lowered))
  if (matches.length === 0) return { value: input, options: [] }

  const head = prior.length > 0 ? `${prior.join(' ')} ` : ''
  if (matches.length === 1) return { value: `${head}${matches[0]} `, options: [] }
  return { value: `${head}${commonPrefix(matches)}`, options: matches }
}

// Input history. Up goes back, Down goes forward, and the unsent draft comes back at the end.
export class CommandHistory {
  private entries: string[] = []
  private cursor = -1
  private draft = ''

  constructor(private readonly max = 100) {}

  get size(): number {
    return this.entries.length
  }

  push(entry: string): void {
    const text = entry.trim()
    this.cursor = -1
    this.draft = ''
    if (!text) return
    if (this.entries[this.entries.length - 1] !== text) this.entries.push(text)
    if (this.entries.length > this.max) this.entries.splice(0, this.entries.length - this.max)
  }

  prev(current: string): string {
    if (this.entries.length === 0) return current
    if (this.cursor === -1) {
      this.draft = current
      this.cursor = this.entries.length - 1
    } else if (this.cursor > 0) {
      this.cursor -= 1
    }
    return this.entries[this.cursor] ?? current
  }

  next(): string {
    if (this.cursor === -1) return this.draft
    if (this.cursor < this.entries.length - 1) {
      this.cursor += 1
      return this.entries[this.cursor]
    }
    this.cursor = -1
    return this.draft
  }

  reset(): void {
    this.cursor = -1
    this.draft = ''
  }
}
