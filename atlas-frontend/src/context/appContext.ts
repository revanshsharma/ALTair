import { createContext, useContext } from 'react'
import type { AtlasApi } from '../api/client'
import type { Prefs } from '../lib/prefs'

export interface AppState {
  api: AtlasApi
  isDemo: boolean
  demoReason: string | null
  prefs: Prefs
  setPrefs: (patch: Partial<Prefs>) => void
  endSession: () => void
  cue: (kind: 'select' | 'back') => void
}

export const AppContext = createContext<AppState | null>(null)

export function useApp(): AppState {
  const value = useContext(AppContext)
  if (!value) throw new Error('useApp must be used inside the app context.')
  return value
}
