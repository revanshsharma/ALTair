// Display, effect and sound preferences. Stored in localStorage. Never stores the access token.
import { BACKGROUND_STYLES, CURSOR_STYLES, type BackgroundStyle, type CursorStyle } from './visuals'

export type Theme = 'doom' | 'plain'
export type Accent = 'green' | 'brass' | 'crimson'

export interface Prefs {
  theme: Theme
  accent: Accent
  sound: boolean
  effects: boolean
  crt: boolean
  flicker: boolean
  // Turns the WebGL backgrounds, cursors and fluid effects off and keeps the plain CSS ones.
  lowEffects: boolean
  // Which custom cursor to show (see resolveCursor in visuals.ts).
  cursorStyle: CursorStyle
  // Which full-screen background to show (see resolveBackground in visuals.ts).
  background: BackgroundStyle
}

const KEY = 'atlas.prefs.v1'

export const ACCENTS: readonly Accent[] = ['green', 'brass', 'crimson']

export const DEFAULT_PREFS: Prefs = {
  theme: 'doom',
  accent: 'green',
  sound: false,
  effects: true,
  crt: true,
  flicker: false,
  lowEffects: false,
  cursorStyle: 'auto',
  background: 'off',
}

function bool(value: unknown, fallback: boolean): boolean {
  return typeof value === 'boolean' ? value : fallback
}

// Reads the saved preferences. Older saves had a `rain` on/off flag; it becomes the
// matching background ("rain" or "off") when no background was saved.
export function loadPrefs(): Prefs {
  try {
    const raw = window.localStorage.getItem(KEY)
    if (!raw) return DEFAULT_PREFS
    const parsed: unknown = JSON.parse(raw)
    if (typeof parsed !== 'object' || parsed === null) return DEFAULT_PREFS
    const c = parsed as Partial<Record<keyof Prefs | 'rain', unknown>>
    const background = (BACKGROUND_STYLES as readonly string[]).includes(String(c.background))
      ? (c.background as BackgroundStyle)
      : typeof c.rain === 'boolean'
        ? c.rain
          ? 'rain'
          : 'off'
        : DEFAULT_PREFS.background
    return {
      theme: c.theme === 'plain' ? 'plain' : 'doom',
      accent: ACCENTS.includes(c.accent as Accent) ? (c.accent as Accent) : 'green',
      sound: bool(c.sound, DEFAULT_PREFS.sound),
      effects: bool(c.effects, DEFAULT_PREFS.effects),
      crt: bool(c.crt, DEFAULT_PREFS.crt),
      flicker: bool(c.flicker, DEFAULT_PREFS.flicker),
      lowEffects: bool(c.lowEffects, DEFAULT_PREFS.lowEffects),
      cursorStyle: (CURSOR_STYLES as readonly string[]).includes(String(c.cursorStyle))
        ? (c.cursorStyle as CursorStyle)
        : DEFAULT_PREFS.cursorStyle,
      background,
    }
  } catch {
    return DEFAULT_PREFS
  }
}

export function savePrefs(prefs: Prefs): void {
  try {
    window.localStorage.setItem(KEY, JSON.stringify(prefs))
  } catch {
    // Storage may be full or blocked. Preferences then last for this page only.
  }
}
