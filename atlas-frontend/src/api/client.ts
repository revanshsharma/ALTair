import type {
  AgentCreate,
  AgentItem,
  ChatRequest,
  ChatResponse,
  GestureEvent,
  Health,
  MemoryCreate,
  MemoryItem,
  MemoryUpdate,
  Settings,
  SettingsUpdate,
  ToolInfo,
  ToolResult,
  VoiceResponse,
} from './types'

export class ApiError extends Error {
  readonly status: number
  readonly code: string

  constructor(status: number, code: string, message: string) {
    super(message)
    this.name = 'ApiError'
    this.status = status
    this.code = code
  }
}

export interface AtlasApi {
  readonly mode: 'live' | 'demo'
  health(): Promise<Health>
  settings(): Promise<Settings>
  updateSettings(patch: SettingsUpdate): Promise<Settings>
  chat(req: ChatRequest): Promise<ChatResponse>
  voice(text: string, sessionId: string, speakReply: boolean): Promise<VoiceResponse>
  vision(imageBase64: string, question: string): Promise<unknown>
  listMemory(kind?: string): Promise<MemoryItem[]>
  createMemory(req: MemoryCreate): Promise<MemoryItem>
  updateMemory(id: string, patch: MemoryUpdate): Promise<MemoryItem>
  deleteMemory(id: string): Promise<void>
  listAgents(): Promise<AgentItem[]>
  createAgent(req: AgentCreate): Promise<AgentItem>
  listTools(): Promise<ToolInfo[]>
  executeTool(tool: string, args: Record<string, unknown>): Promise<ToolResult>
  gesture(event: GestureEvent): Promise<void>
}

export interface ClientOptions {
  baseUrl: string
  token: string
  fetchImpl?: typeof fetch
  timeoutMs?: number
}

const DEFAULT_TIMEOUT_MS = 90_000

const NETWORK_MESSAGE = 'Could not reach Atlas Core. Check the address and that the server is running.'

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null
}

// Reads the {"error": {"code", "message"}} shape. Never echoes raw bodies or the token.
export function errorFromBody(status: number, body: unknown): ApiError {
  if (isRecord(body) && isRecord(body.error)) {
    const code = typeof body.error.code === 'string' ? body.error.code : 'http_error'
    const message = typeof body.error.message === 'string' ? body.error.message : 'The server refused the request.'
    return new ApiError(status, code, message)
  }
  return new ApiError(status, 'http_error', `The server answered with an unexpected status (${status}).`)
}

export function createAtlasApi(options: ClientOptions): AtlasApi {
  const base = options.baseUrl.trim().replace(/\/+$/, '')
  const token = options.token
  const fetchImpl = options.fetchImpl ?? ((input, init) => fetch(input, init))
  const timeoutMs = options.timeoutMs ?? DEFAULT_TIMEOUT_MS

  async function request<T>(method: string, path: string, body?: unknown, authorised = true): Promise<T> {
    const headers: Record<string, string> = { Accept: 'application/json' }
    if (body !== undefined) headers['Content-Type'] = 'application/json'
    if (authorised) headers.Authorization = `Bearer ${token}`

    const controller = new AbortController()
    const timer = setTimeout(() => controller.abort(), timeoutMs)
    let response: Response
    try {
      response = await fetchImpl(`${base}${path}`, {
        method,
        headers,
        body: body === undefined ? undefined : JSON.stringify(body),
        signal: controller.signal,
      })
    } catch {
      throw new ApiError(0, 'network_error', NETWORK_MESSAGE)
    } finally {
      clearTimeout(timer)
    }

    if (response.status === 204) return undefined as T
    const text = await response.text()
    let parsed: unknown = null
    if (text) {
      try {
        parsed = JSON.parse(text)
      } catch {
        parsed = null
      }
    }
    if (!response.ok) throw errorFromBody(response.status, parsed)
    return parsed as T
  }

  return {
    mode: 'live',
    health: () => request<Health>('GET', '/v1/health', undefined, false),
    settings: () => request<Settings>('GET', '/v1/settings'),
    updateSettings: (patch) => request<Settings>('PUT', '/v1/settings', patch),
    chat: (req) => request<ChatResponse>('POST', '/v1/chat', req),
    voice: (text, sessionId, speakReply) =>
      request<VoiceResponse>('POST', '/v1/voice', { text, session_id: sessionId, speak_reply: speakReply }),
    vision: (imageBase64, question) =>
      request<unknown>('POST', '/v1/vision', { image_base64: imageBase64, question }),
    listMemory: (kind) => {
      const query = kind ? `?kind=${encodeURIComponent(kind)}&limit=100` : '?limit=100'
      return request<MemoryItem[]>('GET', `/v1/memory${query}`)
    },
    createMemory: (req) => request<MemoryItem>('POST', '/v1/memory', req),
    updateMemory: (id, patch) => request<MemoryItem>('PUT', `/v1/memory/${encodeURIComponent(id)}`, patch),
    deleteMemory: (id) => request<void>('DELETE', `/v1/memory/${encodeURIComponent(id)}`),
    listAgents: () => request<AgentItem[]>('GET', '/v1/agents'),
    createAgent: (req) => request<AgentItem>('POST', '/v1/agents', req),
    listTools: async () => {
      const data = await request<{ tools: ToolInfo[] }>('GET', '/v1/tools')
      return data.tools
    },
    executeTool: (tool, args) => request<ToolResult>('POST', '/v1/tools/execute', { tool, arguments: args }),
    gesture: async (event) => {
      await request<unknown>('POST', '/v1/gesture', event)
    },
  }
}
