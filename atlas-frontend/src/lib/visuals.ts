// Pure choices for the visual layer: which cursor, which background and which orb phase to show.
// No React and no browser APIs here, so the rules can be tested directly.

export const CURSOR_STYLES = ['auto', 'reticle', 'chrome', 'splash', 'native'] as const
export type CursorStyle = (typeof CURSOR_STYLES)[number]
export type ActiveCursor = 'reticle' | 'chrome' | 'splash' | 'native'

export const BACKGROUND_STYLES = ['rain', 'glyphs', 'grid', 'off'] as const
export type BackgroundStyle = (typeof BACKGROUND_STYLES)[number]
export type ActiveBackground = BackgroundStyle

export interface VisualInput {
  effects: boolean
  lowEffects: boolean
  reducedMotion: boolean
  webgl: boolean
}

export interface CursorInput extends VisualInput {
  style: CursorStyle
  finePointer: boolean
  canHover: boolean
}

// The custom cursors only run on a desktop with a fine pointer that can hover. Touch,
// reduced motion, Low effects and effects-off always give the native pointer back.
// Chrome Blob is the default ("auto") on such desktops. It needs WebGL, so without WebGL
// it falls back to the reticle. Any other error is caught by the caller and falls back too.
export function resolveCursor(input: CursorInput): ActiveCursor {
  const allowed = input.effects && !input.lowEffects && !input.reducedMotion && input.finePointer && input.canHover
  if (!allowed) return 'native'
  if (input.style === 'native') return 'native'
  if (input.style === 'reticle') return 'reticle'
  if (!input.webgl) return 'reticle'
  if (input.style === 'splash') return 'splash'
  return 'chrome'
}

// Code rain is a plain 2D canvas, so it stays under Low effects. The WebGL backgrounds
// (Neon Glyphs and Grid Scan) fall back to the rain without WebGL or under Low effects.
// Effects off and reduced motion turn every background off.
export function resolveBackground(input: VisualInput & { style: BackgroundStyle }): ActiveBackground {
  if (!input.effects || input.reducedMotion || input.style === 'off') return 'off'
  if (input.style === 'rain') return 'rain'
  if (input.lowEffects || !input.webgl) return 'rain'
  return input.style
}

export type OrbPhase = 'idle' | 'listening' | 'thinking' | 'speaking'

export function orbPhase(input: { listening: boolean; busy: boolean; speaking: boolean }): OrbPhase {
  if (input.listening) return 'listening'
  if (input.busy) return 'thinking'
  if (input.speaking) return 'speaking'
  return 'idle'
}

export const CURSOR_LABELS: ReadonlyArray<readonly [CursorStyle, string]> = [
  ['auto', 'Chrome Blob (default on a desktop mouse, reticle elsewhere)'],
  ['reticle', 'Reticle (the green ring)'],
  ['chrome', 'Chrome Blob (liquid metal, desktop only)'],
  ['splash', 'Ink Splash (fluid trail, desktop only)'],
  ['native', 'Native pointer'],
]

export const BACKGROUND_LABELS: ReadonlyArray<readonly [BackgroundStyle, string]> = [
  ['rain', 'Code rain'],
  ['glyphs', 'Neon Glyphs'],
  ['grid', 'Grid Scan'],
  ['off', 'Off'],
]
