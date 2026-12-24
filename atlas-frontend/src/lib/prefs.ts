// Display and sound preferences. Stored in localStorage. Never stores the access token.

export type Theme = 'doom' | 'plain'

export interface Prefs {
  theme: Theme
  sound: boolean
}

const KEY = 'atlas.prefs.v1'

export const DEFAULT_PREFS: Prefs = { theme: 'doom', sound: false }

export function loadPrefs(): Prefs {
  try {
    const raw = window.localStorage.getItem(KEY)
    if (!raw) return DEFAULT_PREFS
    const parsed: unknown = JSON.parse(raw)
    if (typeof parsed !== 'object' || parsed === null) return DEFAULT_PREFS
    const candidate = parsed as Partial<Prefs>
    return {
      theme: candidate.theme === 'plain' ? 'plain' : 'doom',
      sound: candidate.sound === true,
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
