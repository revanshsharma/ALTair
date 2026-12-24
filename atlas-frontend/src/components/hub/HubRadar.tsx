import { lazy, Suspense, useState } from 'react'
import { EffectBoundary } from '../EffectBoundary'
import { webglAvailable } from '../../lib/fx'
import { useDocumentHidden } from '../../lib/useMedia'

// Loaded only when the hub shows it. It needs WebGL, so without WebGL the panel says so.
const Radar = lazy(() => import('../reactbits/Radar'))

interface Props {
  // False under Low effects, reduced motion or effects off.
  enabled: boolean
}

export function HubRadar({ enabled }: Props) {
  const hidden = useDocumentHidden()
  const [webgl] = useState(() => webglAvailable())
  const running = enabled && webgl && !hidden

  return (
    <section aria-label="Radar" className="hud-frame hub-radar flex flex-col gap-2 p-3">
      <h2 className="display text-sm text-brass">Radar</h2>
      {!webgl ? (
        <p className="text-xs text-muted">Radar needs WebGL, which this browser does not offer.</p>
      ) : !enabled ? (
        <p className="text-xs text-muted">Radar is off in low effects and reduced motion.</p>
      ) : (
        <EffectBoundary fallback={<p className="text-xs text-muted">Radar could not start on this device.</p>}>
          <Suspense fallback={<p className="text-xs text-muted">Loading radar...</p>}>
            <div className="hub-radar-canvas" aria-hidden="true">
              <Radar mode="sweep" paused={!running} />
            </div>
          </Suspense>
        </EffectBoundary>
      )}
    </section>
  )
}
