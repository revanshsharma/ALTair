import { useCallback, useEffect, useState } from 'react'
import type { AtlasApi } from './api/client'
import { AppContext, type AppState } from './context/appContext'
import { AmbientBackdrop } from './components/AmbientBackdrop'
import { BootSequence, bootAlreadySeen } from './components/BootSequence'
import ClickSpark from './components/reactbits/ClickSpark'
import { ParticleField } from './components/ParticleField'
import { BackgroundHost } from './components/BackgroundHost'
import { CursorHost } from './components/CursorHost'
import { ShortcutsOverlay } from './components/ShortcutsOverlay'
import { ConsolePanel } from './components/Console'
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
import { handleLaunchKey } from './lib/hubKeys'
import { loadPrefs, savePrefs, type Prefs } from './lib/prefs'
import { forgetToken } from './lib/session'
import { playCue } from './lib/sound'
import { bump } from './lib/activity'
import { hasFinePointer, prefersReducedMotion, webglAvailable } from './lib/fx'

interface Session {
  api: AtlasApi
  demoReason: string | null
}

function isEditable(target: EventTarget | null): boolean {
  const el = target as HTMLElement | null
  if (!el) return false
  const tag = el.tagName
  return tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT' || el.isContentEditable
}

export default function App() {
  const [session, setSession] = useState<Session | null>(null)
  const [module, setModule] = useState<ModuleId | null>(null)
  const [consoleOpen, setConsoleOpen] = useState(false)
  const [helpOpen, setHelpOpen] = useState(false)
  const [booting, setBooting] = useState(false)
  const [prefs, setPrefsState] = useState<Prefs>(() => loadPrefs())
  const [canWebgl] = useState(() => webglAvailable())
  const [sparkOk] = useState(() => hasFinePointer() && !prefersReducedMotion())

  useEffect(() => {
    const root = document.documentElement
    root.dataset.theme = prefs.theme
    root.dataset.accent = prefs.accent
    root.dataset.crt = prefs.effects && prefs.crt ? 'on' : 'off'
    root.dataset.flicker = prefs.effects && prefs.crt && prefs.flicker ? 'on' : 'off'
    savePrefs(prefs)
  }, [prefs])

  const setPrefs = useCallback((patch: Partial<Prefs>) => {
    setPrefsState((prev) => ({ ...prev, ...patch }))
  }, [])

  const endSession = useCallback(() => {
    forgetToken()
    setModule(null)
    setConsoleOpen(false)
    setHelpOpen(false)
    setSession(null)
  }, [])

  const navigate = useCallback((id: ModuleId | null) => {
    setConsoleOpen(false)
    if (id) bump('modules')
    setModule(id)
  }, [])

  useEffect(() => {
    if (!session || booting) return
    const onKey = (event: KeyboardEvent) => {
      const editable = isEditable(event.target)
      const ctrlK = (event.ctrlKey || event.metaKey) && event.key.toLowerCase() === 'k'

      if (ctrlK) {
        event.preventDefault()
        setHelpOpen(false)
        if (module === 'console') {
          setModule(null)
          setConsoleOpen(true)
        } else {
          setConsoleOpen((open) => !open)
        }
        return
      }
      if (event.key === 'Escape') {
        if (helpOpen) setHelpOpen(false)
        else if (consoleOpen) setConsoleOpen(false)
        else if (module) setModule(null)
        return
      }
      if (editable || event.altKey || event.ctrlKey || event.metaKey) return
      if (event.key === '`') {
        event.preventDefault()
        setConsoleOpen((open) => !open)
        return
      }
      if (event.key === '?') {
        setHelpOpen((open) => !open)
        return
      }
      if (!module) {
        // preventDefault inside handleLaunchKey stops the digit being typed into the console input it opens.
        handleLaunchKey(event, MODULES.length, (index) => {
          const target = MODULES[index]
          if (target) navigate(target.id)
        })
      }
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [session, booting, module, consoleOpen, helpOpen, navigate])

  if (!session) {
    return (
      <LockScreen
        onEnter={(api, demoReason) => {
          setSession({ api, demoReason })
          setBooting(prefs.effects && !bootAlreadySeen())
        }}
      />
    )
  }

  if (booting) {
    return <BootSequence onDone={() => setBooting(false)} ambient={prefs.effects && !prefs.lowEffects && canWebgl && !prefersReducedMotion()} />
  }

  const ctx: AppState = {
    api: session.api,
    isDemo: session.api.mode === 'demo',
    demoReason: session.demoReason,
    prefs,
    setPrefs,
    endSession,
    navigate,
    cue: (kind) => playCue(kind, prefs.sound),
  }

  const place = module ? moduleById(module).label : 'Hub'

  const renderModule = () => {
    switch (module) {
      case 'chat':
        return <ChatScreen onBack={() => navigate(null)} />
      case 'voice':
        return <VoiceScreen onBack={() => navigate(null)} />
      case 'vision':
        return <VisionScreen onBack={() => navigate(null)} />
      case 'gesture':
        return <GestureScreen onBack={() => navigate(null)} onOpen={navigate} />
      case 'memory':
        return <MemoryScreen onBack={() => navigate(null)} />
      case 'agents':
        return <AgentsScreen onBack={() => navigate(null)} />
      case 'tools':
        return <ToolsScreen onBack={() => navigate(null)} />
      case 'settings':
        return <SettingsScreen onBack={() => navigate(null)} />
      case 'console':
        return <ConsolePanel mode="module" />
      default:
        return <Hub onOpen={navigate} />
    }
  }

  return (
    <AppContext.Provider value={ctx}>
      <div className="relative min-h-full">
        {prefs.effects ? <ParticleField /> : null}
        <BackgroundHost style={prefs.background} effects={prefs.effects} lowEffects={prefs.lowEffects} />
        <AmbientBackdrop effects={prefs.effects} lowEffects={prefs.lowEffects} />
        <CursorHost style={prefs.cursorStyle} effects={prefs.effects} lowEffects={prefs.lowEffects} />
        <ClickSpark
          className="z-10"
          disabled={!(sparkOk && prefs.effects && !prefs.lowEffects)}
          sparkColor="#7cffb2"
          sparkSize={9}
          sparkRadius={22}
          sparkCount={8}
          duration={420}
        >
        <div className="flex min-h-screen flex-col">
          <a
            href="#main"
            className="sr-only focus:not-sr-only focus:absolute focus:left-3 focus:top-3 focus:z-50 focus:bg-void focus:p-2 focus:text-hud"
          >
            Skip to content
          </a>
          <StatusBar place={place} isDemo={ctx.isDemo} />
          <main id="main" key={module ?? 'hub'} className="module-enter mx-auto flex w-full max-w-6xl flex-1 flex-col p-3 md:p-6">
            {renderModule()}
          </main>
        </div>
        </ClickSpark>
        {consoleOpen && module !== 'console' ? (
          <div className="fixed inset-x-0 bottom-0 z-40 mx-auto w-full max-w-3xl p-2 md:p-4">
            <ConsolePanel mode="overlay" onClose={() => setConsoleOpen(false)} />
          </div>
        ) : null}
        {helpOpen ? <ShortcutsOverlay onClose={() => setHelpOpen(false)} /> : null}
      </div>
    </AppContext.Provider>
  )
}
