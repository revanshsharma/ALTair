// Chat conversations are kept in this browser only (localStorage). Atlas Core has no
// endpoint that lists sessions, so the history cannot come from the server.
import { newId } from './session'

export interface StoredMessage {
  id: string
  role: 'user' | 'assistant' | 'system'
  text: string
  at: string
  meta?: string
}

export interface Conversation {
  id: string
  title: string
  updatedAt: string
  messages: StoredMessage[]
}

const KEY = 'atlas.conversations.v1'
const MAX_CONVERSATIONS = 30
const MAX_MESSAGES = 200

// Atlas session ids: letters, digits, underscore, dot, hyphen; at most 64 characters.
const SESSION_ID_PATTERN = /^[A-Za-z0-9_.-]{1,64}$/

function isMessage(value: unknown): value is StoredMessage {
  if (typeof value !== 'object' || value === null) return false
  const m = value as Record<string, unknown>
  return (
    typeof m.id === 'string' &&
    (m.role === 'user' || m.role === 'assistant' || m.role === 'system') &&
    typeof m.text === 'string' &&
    typeof m.at === 'string'
  )
}

function isConversation(value: unknown): value is Conversation {
  if (typeof value !== 'object' || value === null) return false
  const c = value as Record<string, unknown>
  return (
    typeof c.id === 'string' &&
    SESSION_ID_PATTERN.test(c.id) &&
    typeof c.title === 'string' &&
    typeof c.updatedAt === 'string' &&
    Array.isArray(c.messages) &&
    c.messages.every(isMessage)
  )
}

export function loadConversations(): Conversation[] {
  try {
    const raw = window.localStorage.getItem(KEY)
    if (!raw) return []
    const parsed: unknown = JSON.parse(raw)
    return Array.isArray(parsed) ? parsed.filter(isConversation) : []
  } catch {
    return []
  }
}

export function saveConversations(list: Conversation[]): void {
  const trimmed = list.slice(0, MAX_CONVERSATIONS).map((c) => ({
    ...c,
    messages: c.messages.slice(-MAX_MESSAGES),
  }))
  try {
    window.localStorage.setItem(KEY, JSON.stringify(trimmed))
  } catch {
    // Storage full: conversations then last for this page only.
  }
}

export function createConversation(): Conversation {
  return {
    id: newId().replace(/[^A-Za-z0-9_.-]/g, '').slice(0, 64) || 'default',
    title: 'New conversation',
    updatedAt: new Date().toISOString(),
    messages: [],
  }
}

export function titleFrom(text: string): string {
  const clean = text.replace(/\s+/g, ' ').trim()
  return clean.length > 40 ? `${clean.slice(0, 40)}...` : clean || 'New conversation'
}

export function isValidSessionId(id: string): boolean {
  return SESSION_ID_PATTERN.test(id)
}
