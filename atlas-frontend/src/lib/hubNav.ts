// Pure helpers for the command-centre hub: layout choice, ring geometry, selection moves,
// the 1-9 launch keys and the short status line shown on each module. No React here.

import { wrapIndex } from './menuNav'
import type { ModuleId } from './modules'

export type HubLayout = 'wide' | 'medium' | 'compact'

// Three columns from 1000 px up (desktop and iPad landscape), a centred ring from 640 px,
// and a swipeable carousel below that (phones).
export function layoutForWidth(width: number): HubLayout {
  if (width >= 1000) return 'wide'
  if (width >= 640) return 'medium'
  return 'compact'
}

export interface RingPoint {
  // Offsets from the centre, each between -1 and 1 (multiply by the ring radius).
  x: number
  y: number
  // 1 = nearest the viewer (bottom of the ring), 0 = furthest (top). Used for size and dimming.
  depth: number
}

// Nodes sit on a circle, starting at the top (12 o'clock) and going clockwise.
export function ringPosition(index: number, count: number): RingPoint {
  const n = Math.max(1, count)
  const angle = ((-90 + (index * 360) / n) * Math.PI) / 180
  const x = Math.cos(angle)
  const y = Math.sin(angle)
  return { x, y, depth: (y + 1) / 2 }
}

// Degrees to turn the whole ring so the given node is at the top (the selected spot).
export function ringRotation(selected: number, count: number): number {
  const n = Math.max(1, count)
  return -(selected * 360) / n
}

const NEXT_KEYS = new Set(['ArrowRight', 'ArrowDown'])
const PREV_KEYS = new Set(['ArrowLeft', 'ArrowUp'])

// Moves the selection with the arrow keys and Tab (Shift+Tab goes back). Returns null for any other key.
export function stepSelection(current: number, key: string, shift: boolean, count: number): number | null {
  if (NEXT_KEYS.has(key)) return wrapIndex(current + 1, count)
  if (PREV_KEYS.has(key)) return wrapIndex(current - 1, count)
  if (key === 'Tab') return wrapIndex(current + (shift ? -1 : 1), count)
  if (key === 'Home') return 0
  if (key === 'End') return Math.max(0, count - 1)
  return null
}

// The digit keys 1 to 9 jump straight to the matching module. Null when the key is not a
// digit or there is no module for it.
export function launchIndexForKey(key: string, count: number): number | null {
  if (!/^[1-9]$/.test(key)) return null
  const index = Number(key) - 1
  return index < count ? index : null
}

export interface NodeStatusContext {
  // null while the first health check is still running.
  online: boolean | null
  demo: boolean
  speech: boolean
  camera: boolean
  memoryCount: number | null
}

// The one-line "live status" under each module in the preview card.
export function nodeStatus(id: ModuleId, ctx: NodeStatusContext): string {
  switch (id) {
    case 'chat':
      if (ctx.demo) return 'Demo answers, nothing is sent'
      if (ctx.online === false) return 'Server not reachable'
      return ctx.online === null ? 'Checking server' : 'Ready'
    case 'voice':
      return ctx.speech ? 'Speech input available' : 'Speech input not in this browser'
    case 'vision':
      return ctx.demo ? 'Demo only' : 'Needs the server vision engine'
    case 'gesture':
      return ctx.camera ? 'Camera available' : 'No camera in this browser'
    case 'memory':
      return ctx.memoryCount === null ? 'Reading memory' : `${ctx.memoryCount} item${ctx.memoryCount === 1 ? '' : 's'} stored`
    case 'agents':
    case 'tools':
    case 'console':
      return 'Ready'
    case 'settings':
      if (ctx.online === null) return 'Checking server'
      return ctx.online ? 'Server answering' : 'Server not reachable'
  }
}

// Session time as HH:MM:SS. Hours keep counting past 24 without wrapping.
export function formatUptime(ms: number): string {
  const total = Math.max(0, Math.floor(ms / 1000))
  const h = Math.floor(total / 3600)
  const m = Math.floor((total % 3600) / 60)
  const s = total % 60
  const pad = (n: number) => String(n).padStart(2, '0')
  return `${pad(h)}:${pad(m)}:${pad(s)}`
}
