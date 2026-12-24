// Display, effect and sound preferences. Stored in localStorage. Never stores the access token.

export type Theme = 'doom' | 'plain'
export type Accent = 'green' | 'brass' | 'crimson'

export interface Prefs {
  theme: Theme
  accent: Accent
  sound: boolean
  effects: boolean
  rain: boolean
  crt: boolean
  flicker: boolean
  // Turns the WebGL backgrounds off and keeps the plain CSS ones.
  lowEffects: boolean
}

const KEY = 'atlas.prefs.v1'

export const ACCENTS: readonly Accent[] = ['green', 'brass', 'crimson']

export const DEFAULT_PREFS: Prefs = {
  theme: 'doom',
  accent: 'green',
  sound: false,
  effects: true,
  rain: false,
  crt: true,
  flicker: false,
  lowEffects: false,
}

function bool(value: unknown, fallback: boolean): boolean {
  return typeof value === 'boolean' ? value : fallback
}

export function loadPrefs(): Prefs {
  try {
    const raw = window.localStorage.getItem(KEY)
    if (!raw) return DEFAULT_PREFS
    const parsed: unknown = JSON.parse(raw)
    if (typeof parsed !== 'object' || parsed === null) return DEFAULT_PREFS
    const c = parsed as Partial<Prefs>
    return {
      theme: c.theme === 'plain' ? 'plain' : 'doom',
      accent: ACCENTS.includes(c.accent as Accent) ? (c.accent as Accent) : 'green',
      sound: bool(c.sound, DEFAULT_PREFS.sound),
      effects: bool(c.effects, DEFAULT_PREFS.effects),
      rain: bool(c.rain, DEFAULT_PREFS.rain),
      crt: bool(c.crt, DEFAULT_PREFS.crt),
      flicker: bool(c.flicker, DEFAULT_PREFS.flicker),
      lowEffects: bool(c.lowEffects, DEFAULT_PREFS.lowEffects),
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
