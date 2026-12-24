import { describe, expect, it, vi } from 'vitest'
import { ApiError, createAtlasApi, errorFromBody } from '../src/api/client'
import { createDemoApi } from '../src/api/demo'

// Minimal fake Response, so the tests do not depend on the runtime's Response class.
function fakeResponse(status: number, body: string): Response {
  return {
    ok: status >= 200 && status < 300,
    status,
    text: async () => body,
  } as unknown as Response
}

const FAKE_TOKEN = 'test-token-not-real'

function recordingFetch(status = 200, body = '{}') {
  const fn = vi.fn<(input: RequestInfo | URL, init?: RequestInit) => Promise<Response>>(async () => fakeResponse(status, body))
  return fn
}

describe('createAtlasApi', () => {
  it('sends the bearer token on authorised calls and trims the base address', async () => {
    const fetchImpl = recordingFetch(200, '{"reply":"ok"}')
    const api = createAtlasApi({ baseUrl: 'http://127.0.0.1:8080/', token: FAKE_TOKEN, fetchImpl })
    await api.settings().catch(() => undefined)

    const [url, init] = fetchImpl.mock.calls[0]
    expect(url).toBe('http://127.0.0.1:8080/v1/settings')
    expect(init?.method).toBe('GET')
    expect((init?.headers as Record<string, string>).Authorization).toBe(`Bearer ${FAKE_TOKEN}`)
  })

  it('does not send a token on the health check', async () => {
    const fetchImpl = recordingFetch(200, '{"status":"ok","version":"1","database":"ok"}')
    const api = createAtlasApi({ baseUrl: 'http://127.0.0.1:8080', token: FAKE_TOKEN, fetchImpl })
    const health = await api.health()

    expect(health.status).toBe('ok')
    const [url, init] = fetchImpl.mock.calls[0]
    expect(url).toBe('http://127.0.0.1:8080/v1/health')
    expect((init?.headers as Record<string, string>).Authorization).toBeUndefined()
  })

  it('maps the server error shape to an ApiError without echoing the raw body', async () => {
    const body = JSON.stringify({ error: { code: 'unauthorized', message: 'Token refused.' } })
    const api = createAtlasApi({ baseUrl: 'http://x', token: FAKE_TOKEN, fetchImpl: recordingFetch(401, body) })

    const err = await api.settings().catch((e: unknown) => e)
    expect(err).toBeInstanceOf(ApiError)
    expect(err).toMatchObject({ status: 401, code: 'unauthorized', message: 'Token refused.' })
  })

  it('gives a generic message for an unexpected error body and never echoes it', async () => {
    const api = createAtlasApi({
      baseUrl: 'http://x',
      token: FAKE_TOKEN,
      fetchImpl: recordingFetch(500, '<html>secret stack trace</html>'),
    })
    const err = (await api.settings().catch((e: unknown) => e)) as ApiError
    expect(err.status).toBe(500)
    expect(err.code).toBe('http_error')
    expect(err.message).not.toContain('secret stack trace')
    expect(err.message).not.toContain(FAKE_TOKEN)
  })

  it('reports a network failure as a plain ApiError with status 0', async () => {
    const fetchImpl = vi.fn(async () => {
      throw new TypeError('Failed to fetch')
    })
    const api = createAtlasApi({ baseUrl: 'http://x', token: FAKE_TOKEN, fetchImpl })
    const err = (await api.health().catch((e: unknown) => e)) as ApiError
    expect(err).toBeInstanceOf(ApiError)
    expect(err.status).toBe(0)
    expect(err.code).toBe('network_error')
    expect(err.message).toBe('Could not reach Atlas Core. Check the address and that the server is running.')
  })

  it('returns undefined for a 204 response', async () => {
    const api = createAtlasApi({ baseUrl: 'http://x', token: FAKE_TOKEN, fetchImpl: recordingFetch(204, '') })
    await expect(api.deleteMemory('abc')).resolves.toBeUndefined()
  })

  it('builds the memory list query with kind and a limit, and encodes ids', async () => {
    const fetchImpl = recordingFetch(200, '[]')
    const api = createAtlasApi({ baseUrl: 'http://x', token: FAKE_TOKEN, fetchImpl })
    await api.listMemory('note')
    await api.updateMemory('a/b', { sensitive: true })

    expect(fetchImpl.mock.calls[0][0]).toBe('http://x/v1/memory?kind=note&limit=100')
    expect(fetchImpl.mock.calls[1][0]).toBe('http://x/v1/memory/a%2Fb')
    expect(fetchImpl.mock.calls[1][1]?.method).toBe('PUT')
  })

  it('unwraps the tools list and posts tool arguments in the expected shape', async () => {
    const fetchImpl = vi
      .fn()
      .mockResolvedValueOnce(fakeResponse(200, '{"tools":[{"name":"clock.now","description":"Time"}]}'))
      .mockResolvedValueOnce(fakeResponse(200, '{"tool":"clock.now","result":{"utc":"x"}}'))
    const api = createAtlasApi({ baseUrl: 'http://x', token: FAKE_TOKEN, fetchImpl })

    const tools = await api.listTools()
    expect(tools).toEqual([{ name: 'clock.now', description: 'Time' }])

    await api.executeTool('clock.now', { zone: 'UTC' })
    const init = fetchImpl.mock.calls[1][1] as RequestInit
    expect(JSON.parse(String(init.body))).toEqual({ tool: 'clock.now', arguments: { zone: 'UTC' } })
  })

  it('sends voice requests with the session and speak flag', async () => {
    const fetchImpl = recordingFetch(200, '{"reply":"hi"}')
    const api = createAtlasApi({ baseUrl: 'http://x', token: FAKE_TOKEN, fetchImpl })
    await api.voice('hello', 'voice-hub', false)
    const init = fetchImpl.mock.calls[0][1] as RequestInit
    expect(JSON.parse(String(init.body))).toEqual({ text: 'hello', session_id: 'voice-hub', speak_reply: false })
  })
})

describe('errorFromBody', () => {
  it('reads a well-formed error object', () => {
    const err = errorFromBody(403, { error: { code: 'forbidden', message: 'No permission.' } })
    expect(err).toMatchObject({ status: 403, code: 'forbidden', message: 'No permission.' })
  })

  it('falls back when the body is not an error object', () => {
    const err = errorFromBody(502, 'plain text')
    expect(err.code).toBe('http_error')
    expect(err.message).toContain('502')
  })
})

describe('demo API', () => {
  it('labels every canned reply as demo output, never as real AI', async () => {
    const demo = createDemoApi()
    expect(demo.mode).toBe('demo')
    const reply = await demo.chat({ message: 'hello', session_id: 'default', use_memory: true })
    expect(reply.reply.startsWith('DEMO MODE')).toBe(true)
  })

  it('refuses vision with a clear demo message', async () => {
    const demo = createDemoApi()
    const err = (await demo.vision('AAAA', 'what is this?').catch((e: unknown) => e)) as ApiError
    expect(err.status).toBe(501)
    expect(err.message.startsWith('DEMO MODE')).toBe(true)
  })
})
