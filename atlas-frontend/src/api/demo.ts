import { ApiError, type AtlasApi } from './client'
import type {
  AgentCreate,
  AgentItem,
  ChatRequest,
  ChatResponse,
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

// Demo mode: canned answers so the interface can be previewed when no Atlas Core is reachable.
// Every reply says it is a demo. Nothing here is a model or a real answer.

const DEMO_NOTE = 'DEMO MODE: no Atlas Core is connected, so this is a canned preview answer, not real AI.'
const SIMULATED_DELAY_MS = 450

function wait(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms))
}

function nowIso(): string {
  return new Date().toISOString()
}

function uid(prefix: string): string {
  return `${prefix}-${Math.random().toString(36).slice(2, 10)}`
}

export function createDemoApi(): AtlasApi {
  let settings: Settings = {
    active_provider: 'ollama',
    active_model: 'demo-model',
    providers: [
      { name: 'claude', kind: 'external', configured: false, detail: 'demo' },
      { name: 'ollama', kind: 'local', configured: true, detail: 'demo' },
      { name: 'openai_compatible', kind: 'local', configured: false, detail: 'demo' },
      { name: 'atlas_custom', kind: 'custom', configured: false, detail: 'demo' },
    ],
    permissions: ['chat', 'memory.read', 'memory.write', 'settings.write'],
    system_prompt_version: 'demo',
    collect_training_candidates: false,
  }
  let memories: MemoryItem[] = [
    {
      id: 'demo-mem-1',
      kind: 'preference',
      content: 'Demo item: prefers short answers in the morning',
      session_id: null,
      tags: ['demo'],
      sensitive: false,
      created_at: nowIso(),
      updated_at: nowIso(),
    },
    {
      id: 'demo-mem-2',
      kind: 'note',
      content: 'Demo item: a sensitive note is left out of automatic recall',
      session_id: null,
      tags: ['demo', 'private'],
      sensitive: true,
      created_at: nowIso(),
      updated_at: nowIso(),
    },
  ]
  let agents: AgentItem[] = [
    {
      id: 'demo-agent-1',
      name: 'Demo Coach',
      description: 'Demo agent for the preview',
      system_prompt: 'Be brief.',
      provider: 'ollama',
      model: 'demo-model',
      enabled: true,
      created_at: nowIso(),
    },
  ]
  const tools: ToolInfo[] = [
    { name: 'clock.now', description: 'Current UTC time' },
    { name: 'system.info', description: 'Platform and Python version' },
  ]

  return {
    mode: 'demo',
    async health(): Promise<Health> {
      await wait(SIMULATED_DELAY_MS)
      return { status: 'ok', version: 'demo', database: 'demo' }
    },
    async settings(): Promise<Settings> {
      await wait(SIMULATED_DELAY_MS)
      return settings
    },
    async updateSettings(patch: SettingsUpdate): Promise<Settings> {
      await wait(SIMULATED_DELAY_MS)
      settings = {
        ...settings,
        active_provider: patch.active_provider ?? settings.active_provider,
        active_model: patch.active_model ?? settings.active_model,
      }
      return settings
    },
    async chat(req: ChatRequest): Promise<ChatResponse> {
      await wait(SIMULATED_DELAY_MS * 2)
      return {
        reply: `${DEMO_NOTE}\n\nYou asked: "${req.message.slice(0, 200)}"`,
        session_id: req.session_id ?? 'default',
        provider: req.provider ?? settings.active_provider,
        model: settings.active_model,
        system_prompt_version: 'demo',
        memory_used: 0,
        input_tokens: null,
        output_tokens: null,
      }
    },
    async voice(text: string, sessionId: string): Promise<VoiceResponse> {
      await wait(SIMULATED_DELAY_MS * 2)
      return {
        reply: `${DEMO_NOTE}\n\nHeard: "${text.slice(0, 200)}"`,
        session_id: sessionId,
        provider: settings.active_provider,
        model: settings.active_model,
        system_prompt_version: 'demo',
        memory_used: 0,
        input_tokens: null,
        output_tokens: null,
        audio_base64: null,
        speech_note: 'Demo mode: no speech engine is involved.',
      }
    },
    async vision(): Promise<unknown> {
      await wait(SIMULATED_DELAY_MS)
      throw new ApiError(501, 'vision_not_configured', 'DEMO MODE: the image was not analysed. Connect Atlas Core for real vision.')
    },
    async listMemory(kind?: string): Promise<MemoryItem[]> {
      await wait(SIMULATED_DELAY_MS)
      return kind ? memories.filter((m) => m.kind === kind) : memories
    },
    async createMemory(req: MemoryCreate): Promise<MemoryItem> {
      await wait(SIMULATED_DELAY_MS)
      const item: MemoryItem = {
        id: uid('demo-mem'),
        kind: req.kind ?? 'note',
        content: req.content,
        session_id: req.session_id ?? null,
        tags: req.tags ?? [],
        sensitive: req.sensitive ?? false,
        created_at: nowIso(),
        updated_at: nowIso(),
      }
      memories = [item, ...memories]
      return item
    },
    async updateMemory(id: string, patch: MemoryUpdate): Promise<MemoryItem> {
      await wait(SIMULATED_DELAY_MS)
      const current = memories.find((m) => m.id === id)
      if (!current) throw new ApiError(404, 'not_found', 'That memory item does not exist.')
      const updated: MemoryItem = {
        ...current,
        content: patch.content ?? current.content,
        tags: patch.tags ?? current.tags,
        sensitive: patch.sensitive ?? current.sensitive,
        updated_at: nowIso(),
      }
      memories = memories.map((m) => (m.id === id ? updated : m))
      return updated
    },
    async deleteMemory(id: string): Promise<void> {
      await wait(SIMULATED_DELAY_MS)
      memories = memories.filter((m) => m.id !== id)
    },
    async listAgents(): Promise<AgentItem[]> {
      await wait(SIMULATED_DELAY_MS)
      return agents
    },
    async createAgent(req: AgentCreate): Promise<AgentItem> {
      await wait(SIMULATED_DELAY_MS)
      if (agents.some((a) => a.name === req.name)) {
        throw new ApiError(409, 'conflict', 'An agent with that name already exists.')
      }
      const agent: AgentItem = {
        id: uid('demo-agent'),
        name: req.name,
        description: req.description ?? '',
        system_prompt: req.system_prompt ?? '',
        provider: req.provider ?? settings.active_provider,
        model: req.model ?? settings.active_model,
        enabled: req.enabled ?? true,
        created_at: nowIso(),
      }
      agents = [...agents, agent]
      return agent
    },
    async listTools(): Promise<ToolInfo[]> {
      await wait(SIMULATED_DELAY_MS)
      return tools
    },
    async executeTool(tool: string): Promise<ToolResult> {
      await wait(SIMULATED_DELAY_MS)
      if (!tools.some((t) => t.name === tool)) throw new ApiError(404, 'tool_not_found', 'That tool is not registered.')
      const result = tool === 'clock.now' ? { utc: nowIso(), note: DEMO_NOTE } : { platform: 'demo', note: DEMO_NOTE }
      return { tool, result }
    },
    async gesture(): Promise<void> {
      await wait(SIMULATED_DELAY_MS / 3)
    },
  }
}
