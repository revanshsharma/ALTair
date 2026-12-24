import { useEffect, useState } from 'react'
import { useReducedMotion } from 'framer-motion'
import { useApp } from '../context/appContext'
import { errorText } from '../lib/errors'
import { MODULES, type ModuleId } from '../lib/modules'
import { useMediaColumns } from '../lib/useMediaColumns'
import type { Health } from '../api/types'
import { Dock } from '../components/Dock'
import { DemoBanner, ErrorNote, HudFrame } from '../components/ui'
import DecryptedText from '../components/reactbits/DecryptedText'

export function Hub({ onOpen }: { onOpen: (id: ModuleId) => void }) {
  const { api, isDemo, demoReason, prefs } = useApp()
  const reduce = useReducedMotion()
  const columns = useMediaColumns()
  const [health, setHealth] = useState<Health | null>(null)
  const [healthError, setHealthError] = useState<string | null>(null)

  useEffect(() => {
    let active = true
    api
      .health()
      .then((h) => {
        if (active) setHealth(h)
      })
      .catch((err: unknown) => {
        if (active) setHealthError(errorText(err))
      })
    return () => {
      active = false
    }
  }, [api])

  const items = MODULES.map((m) => ({ id: m.id, label: m.label, hint: m.hint, glyph: m.glyph }))

  return (
    <div className="flex flex-col gap-5">
      {isDemo ? <DemoBanner reason={demoReason} /> : null}

      <section aria-labelledby="hub-title" className="flex flex-col gap-2">
        <h1 id="hub-title" className="display glow-text text-2xl text-brass md:text-3xl">
          {reduce || !prefs.effects ? (
            'Select a module'
          ) : (
            <DecryptedText text="Select a module" animateOn="view" speed={35} maxIterations={10} sequential />
          )}
        </h1>
        <p className="text-sm text-muted">
          Use the arrow keys and Enter, or click a tile. Press a number from 1 to 9 to jump straight to a module. Press ` for the command console and ? for all shortcuts.
        </p>
      </section>

      <Dock
        items={items}
        columns={columns}
        label="Modules"
        onSelect={(id) => onOpen(id as ModuleId)}
      />

      <HudFrame className="flex flex-wrap items-center gap-x-6 gap-y-2 p-3 text-sm">
        <span className="text-muted">Server</span>
        {health ? (
          <span className="text-hud">
            {health.status} · version {health.version} · database {health.database}
          </span>
        ) : healthError ? (
          <span className="text-alarm">{healthError}</span>
        ) : (
          <span className="text-muted">Checking...</span>
        )}
        {isDemo ? <span className="text-brass">Canned demo answers only</span> : null}
      </HudFrame>

      {healthError && !isDemo ? <ErrorNote message="Atlas Core did not answer the health check. Some modules may fail." /> : null}
    </div>
  )
}
