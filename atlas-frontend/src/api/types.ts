// Shapes of the Atlas Core API (see atlas-core docs/API.md). Ids are strings.

export interface ProviderInfo {
  name: string
  kind: string
  configured: boolean
  detail: string
}

export interface Settings {
  active_provider: string
  active_model: string
  providers: ProviderInfo[]
  permissions: string[]
  system_prompt_version: string
  collect_training_candidates: boolean
}

export interface SettingsUpdate {
  active_provider?: string
  active_model?: string
}

export interface Health {
  status: string
  version: string
  database: string
}

export interface ChatRequest {
  message: string
  session_id?: string
  provider?: string | null
  model?: string | null
  use_memory?: boolean
  agent_id?: string | null
}

export interface ChatResponse {
  reply: string
  session_id: string
  provider: string
  model: string
  system_prompt_version: string
  memory_used: number
  input_tokens: number | null
  output_tokens: number | null
}

export type MemoryKind = 'preference' | 'fact' | 'note'

export interface MemoryItem {
  id: string
  kind: string
  content: string
  session_id: string | null
  tags: string[]
  sensitive: boolean
  created_at: string
  updated_at: string
}

export interface MemoryCreate {
  kind?: MemoryKind
  content: string
  session_id?: string | null
  tags?: string[]
  sensitive?: boolean
}

export interface MemoryUpdate {
  content?: string
  tags?: string[]
  sensitive?: boolean
}

export interface AgentItem {
  id: string
  name: string
  description: string
  system_prompt: string
  provider: string | null
  model: string | null
  enabled: boolean
  created_at: string
}

export interface AgentCreate {
  name: string
  description?: string
  system_prompt?: string
  provider?: string | null
  model?: string | null
  enabled?: boolean
}

export interface ToolInfo {
  name: string
  description: string
}

export interface ToolResult {
  tool: string
  result: unknown
}

export interface VoiceResponse extends ChatResponse {
  audio_base64: string | null
  speech_note?: string
}

export type ApiGestureName = 'pinch_click' | 'two_finger_scroll' | 'fist_pause' | 'open_palm' | 'none'

export interface GestureEvent {
  gesture: ApiGestureName
  confidence: number
  x?: number
  y?: number
}
