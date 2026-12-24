import { describe, expect, it, vi } from 'vitest'
import { CommandHistory, complete, parseCommand } from '../src/lib/console'
import { runCommand, type ConsoleDeps } from '../src/lib/consoleCommands'
import { DEFAULT_PREFS, type Prefs } from '../src/lib/prefs'
import type { AtlasApi } from '../src/api/client'

const SOURCE = { providers: ['ollama', 'claude'], tools: ['web_search', 'clock'] }

describe('parseCommand', () => {
  it('treats blank input as empty', () => {
    expect(parseCommand('   ')).toEqual({ kind: 'empty' })
  })

  it('splits the name, arguments and the rest of the line', () => {
    expect(parseCommand('open chat')).toEqual({ kind: 'ok', name: 'open', args: ['chat'], rest: 'chat' })
    expect(parseCommand('chat  hello there')).toEqual({
      kind: 'ok',
      name: 'chat',
      args: ['hello', 'there'],
      rest: 'hello there',
    })
  })

  it('maps aliases to their command', () => {
    expect(parseCommand('cls')).toMatchObject({ kind: 'ok', name: 'clear' })
    expect(parseCommand('tools')).toMatchObject({ kind: 'ok', name: 'tool' })
    expect(parseCommand('agents')).toMatchObject({ kind: 'ok', name: 'agent' })
  })

  it('reports unknown commands with the typed name', () => {
    expect(parseCommand('frobnicate now')).toEqual({ kind: 'unknown', name: 'frobnicate' })
  })
})

describe('complete', () => {
  it('fills a single match and adds a space', () => {
    expect(complete('op', SOURCE)).toEqual({ value: 'open ', options: [] })
  })

  it('completes module names after open', () => {
    const result = complete('open ch', SOURCE)
    expect(result.value).toBe('open chat ')
    expect(result.options).toEqual([])
  })

  it('lists accent choices after theme', () => {
    const result = complete('theme ', SOURCE)
    expect(result.options).toEqual(expect.arrayContaining(['green', 'brass', 'crimson']))
  })

  it('offers provider names from the source', () => {
    const result = complete('provider ', SOURCE)
    expect(result.options).toEqual(expect.arrayContaining(['ollama', 'claude']))
  })

  it('offers tool names after tool run', () => {
    const result = complete('tool run w', SOURCE)
    expect(result.value).toBe('tool run web_search ')
  })

  it('returns several options and the shared start when more than one command matches', () => {
    const result = complete('s', SOURCE)
    expect(result.options).toEqual(expect.arrayContaining(['status', 'sound']))
    expect(result.value).toBe('s')
  })
})

describe('CommandHistory', () => {
  it('walks back through entries and returns to the draft', () => {
    const history = new CommandHistory()
    history.push('status')
    history.push('open chat')
    expect(history.size).toBe(2)

    expect(history.prev('dra')).toBe('open chat')
    expect(history.prev('open chat')).toBe('status')
    expect(history.prev('status')).toBe('status')
    expect(history.next()).toBe('open chat')
    expect(history.next()).toBe('dra')
  })

  it('skips blank and repeated entries', () => {
    const history = new CommandHistory()
    history.push('  ')
    history.push('help')
    history.push('help')
    expect(history.size).toBe(1)
  })

  it('keeps only the newest entries up to the limit', () => {
    const history = new CommandHistory(3)
    ;['a', 'b', 'c', 'd'].forEach((c) => history.push(c))
    expect(history.size).toBe(3)
    expect(history.prev('')).toBe('d')
  })
})

function fakeApi(mode: 'live' | 'demo'): AtlasApi {
  return {
    mode,
    health: vi.fn(async () => ({ status: 'ok' })),
    settings: vi.fn(async () => ({ active_provider: 'ollama' })),
    chat: vi.fn(async () => ({ reply: 'hello from the fake core' })),
    listMemory: vi.fn(async () => []),
    listTools: vi.fn(async () => []),
    listAgents: vi.fn(async () => []),
  } as unknown as AtlasApi
}

function deps(mode: 'live' | 'demo', prefs: Prefs = DEFAULT_PREFS) {
  const setPrefs = vi.fn()
  const value: ConsoleDeps = { api: fakeApi(mode), isDemo: mode === 'demo', prefs, setPrefs }
  return { value, setPrefs }
}

describe('runCommand', () => {
  it('reports unknown commands as errors', async () => {
    const { value } = deps('live')
    const res = await runCommand({ kind: 'unknown', name: 'nope' }, value)
    expect(res.lines[0].kind).toBe('err')
  })

  it('clears the output and asks for lockdown', async () => {
    const { value } = deps('live')
    expect((await runCommand({ kind: 'ok', name: 'clear', args: [], rest: '' }, value)).clear).toBe(true)
    expect((await runCommand({ kind: 'ok', name: 'lockdown', args: [], rest: '' }, value)).lock).toBe(true)
  })

  it('changes the accent through the prefs setter', async () => {
    const { value, setPrefs } = deps('live')
    await runCommand({ kind: 'ok', name: 'theme', args: ['crimson'], rest: 'crimson' }, value)
    expect(setPrefs).toHaveBeenCalledWith(expect.objectContaining({ accent: 'crimson' }))
  })

  it('toggles the code rain background for matrix', async () => {
    const { value, setPrefs } = deps('live', { ...DEFAULT_PREFS, background: 'off' })
    await runCommand({ kind: 'ok', name: 'matrix', args: [], rest: '' }, value)
    expect(setPrefs).toHaveBeenCalledWith(expect.objectContaining({ background: 'rain' }))
    const again = deps('live', { ...DEFAULT_PREFS, background: 'rain' })
    await runCommand({ kind: 'ok', name: 'matrix', args: [], rest: '' }, again.value)
    expect(again.setPrefs).toHaveBeenCalledWith(expect.objectContaining({ background: 'off' }))
  })

  it('sends chat to the API in live mode without a mock label', async () => {
    const { value } = deps('live')
    const res = await runCommand({ kind: 'ok', name: 'chat', args: ['hi'], rest: 'hi' }, value)
    expect(value.api.chat).toHaveBeenCalledWith(expect.objectContaining({ message: 'hi' }))
    expect(res.lines.some((l) => l.kind === 'mock')).toBe(false)
    expect(res.lines.some((l) => l.text.includes('hello from the fake core'))).toBe(true)
  })

  it('labels every demo answer as mock output', async () => {
    const { value } = deps('demo')
    const res = await runCommand({ kind: 'ok', name: 'chat', args: ['hi'], rest: 'hi' }, value)
    expect(res.lines[0].kind).toBe('mock')
    expect(res.lines[0].text).toMatch(/MOCK OUTPUT/)
    expect(res.lines.every((l) => l.kind !== 'reply')).toBe(true)
  })

  it('does not show the raw provider id in status output', async () => {
    const { value } = deps('live')
    const res = await runCommand({ kind: 'ok', name: 'status', args: [], rest: '' }, value)
    expect(res.lines.map((l) => l.text).join('\n')).not.toMatch(/\bollama\b/)
  })
})
