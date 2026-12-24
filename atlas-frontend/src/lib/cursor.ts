// Pure logic for the custom cursor: which shape to show, when the custom cursor may run at all,
// and the magnetic pull towards a target. The React component only draws what these decide.

export type CursorKind = 'default' | 'lock' | 'text' | 'loading' | 'disabled'

export interface ElementTraits {
  tag: string
  inputType?: string
  editable: boolean
  disabled: boolean
  busy: boolean
  interactive: boolean
}

const TEXT_INPUT_TYPES = new Set(['', 'text', 'search', 'email', 'url', 'password', 'tel', 'number'])

export function isTextEntry(tag: string, inputType?: string): boolean {
  if (tag === 'textarea') return true
  return tag === 'input' && TEXT_INPUT_TYPES.has((inputType ?? 'text').toLowerCase())
}

// Priority: disabled, then loading, then text entry, then a link or button (lock-on), then plain.
export function cursorKindFor(t: ElementTraits): CursorKind {
  if (t.disabled) return 'disabled'
  if (t.busy) return 'loading'
  if (t.editable) return 'text'
  if (t.interactive) return 'lock'
  return 'default'
}

export interface EnableInput {
  finePointer: boolean
  canHover: boolean
  reducedMotion: boolean
  effects: boolean
  lowEffects: boolean
}

// Desktop mouse or trackpad only. Touch, reduced motion, effects off and low effects all keep
// the native cursor.
export function customCursorEnabled(input: EnableInput): boolean {
  return input.finePointer && input.canHover && !input.reducedMotion && input.effects && !input.lowEffects
}

export interface Point {
  x: number
  y: number
}

export function lerpPoint(from: Point, to: Point, factor: number): Point {
  return { x: from.x + (to.x - from.x) * factor, y: from.y + (to.y - from.y) * factor }
}

// Pulls the point towards the target centre when it is inside the radius. Strength 0 does nothing,
// strength 1 snaps fully onto the centre at distance zero.
export function magnetPull(point: Point, centre: Point, radius: number, strength: number): Point {
  const dx = centre.x - point.x
  const dy = centre.y - point.y
  const d = Math.hypot(dx, dy)
  if (d === 0 || d >= radius || radius <= 0) return point
  const t = (1 - d / radius) * Math.max(0, Math.min(1, strength))
  return { x: point.x + dx * t, y: point.y + dy * t }
}

export function distance(a: Point, b: Point): number {
  return Math.hypot(a.x - b.x, a.y - b.y)
}
