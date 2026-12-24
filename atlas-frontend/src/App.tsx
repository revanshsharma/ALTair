import { useCallback, useEffect, useState } from 'react'
import type { AtlasApi } from './api/client'
import { AppContext, type AppState } from './context/appContext'
import { AuroraBackdrop } from './components/AuroraBackdrop'
import { ParticleField } from './components/ParticleField'
import { StatusBar } from './components/StatusBar'
import { LockScreen } from './screens/LockScreen'
import { Hub } from './screens/Hub'
import { ChatScreen } from './screens/ChatScreen'
import { VoiceScreen } from './screens/VoiceScreen'
import { VisionScreen } from './screens/VisionScreen'
import { GestureScreen } from './screens/GestureScreen'
import { MemoryScreen } from './screens/MemoryScreen'
import { AgentsScreen } from './screens/AgentsScreen'
import { ToolsScreen } from './screens/ToolsScreen'
import { SettingsScreen } from './screens/SettingsScreen'
import { MODULES, moduleById, type ModuleId } from './lib/modules'
import { DEFAULT_PREFS, loadPrefs, savePrefs, type Prefs } from './lib/prefs'
import { forgetToken } from './lib/session'
import { playCue } from './lib/sound'

interface Session {
  api: AtlasApi
  demoReason: string | null
}

export default function App() {
  const [session, setSession] = useState<Session | null>(null)
  const [module, setModule] = useState<ModuleId | null>(null)
  const [prefs, setPrefsState] = useState<Prefs>(() => loadPrefs() ?? DEFAULT_PREFS)

  useEffect(() => {
    document.documentElement.dataset.theme = prefs.theme
    savePrefs(prefs)
  }, [prefs])

  const setPrefs = useCallback((patch: Partial<Prefs>) => {
    setPrefsState((prev) => ({ ...prev, ...patch }))
  }, [])

  const endSession = useCallback(() => {
    forgetToken()
    setModule(null)
    setSession(null)
  }, [])

  const back = useCallback(() => setModule(null), [])

  useEffect(() => {
    if (!session) return
    const onKey = (event: KeyboardEvent) => {
      if (event.key === 'Escape' && module) {
        setModule(null)
        return
      }
      if (!module && /^[1-8]$/.test(event.key) && !event.altKey && !event.ctrlKey && !event.metaKey) {
        const target = MODULES[Number(event.key) - 1]
        if (target) setModule(target.id)
      }
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [session, module])

  if (!session) {
    return <LockScreen onEnter={(api, demoReason) => setSession({ api, demoReason })} />
  }

  const ctx: AppState = {
    api: session.api,
    isDemo: session.api.mode === 'demo',
    demoReason: session.demoReason,
    prefs,
    setPrefs,
    endSession,
    cue: (kind) => playCue(kind, prefs.sound),
  }

  const place = module ? moduleById(module).label : 'Hub'

  const renderModule = () => {
    switch (module) {
      case 'chat':
        return <ChatScreen onBack={back} />
      case 'voice':
        return <VoiceScreen onBack={back} />
      case 'vision':
        return <VisionScreen onBack={back} />
      case 'gesture':
        return <GestureScreen onBack={back} onOpen={setModule} />
      case 'memory':
        return <MemoryScreen onBack={back} />
      case 'agents':
        return <AgentsScreen onBack={back} />
      case 'tools':
        return <ToolsScreen onBack={back} />
      case 'settings':
        return <SettingsScreen onBack={back} />
      default:
        return <Hub onOpen={setModule} />
    }
  }

  return (
    <AppContext.Provider value={ctx}>
      <div className="relative min-h-full">
        <ParticleField />
        <AuroraBackdrop />
        <div className="relative z-10 flex min-h-screen flex-col">
          <a
            href="#main"
            className="sr-only focus:not-sr-only focus:absolute focus:left-3 focus:top-3 focus:z-50 focus:bg-void focus:p-2 focus:text-hud"
          >
            Skip to content
          </a>
          <StatusBar place={place} isDemo={ctx.isDemo} />
          <main id="main" key={module ?? 'hub'} className="mx-auto flex w-full max-w-6xl flex-1 flex-col p-3 md:p-6">
            {renderModule()}
          </main>
        </div>
      </div>
    </AppContext.Provider>
  )
}
