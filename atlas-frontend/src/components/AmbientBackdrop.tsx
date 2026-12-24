import { useState } from 'react'
import { chooseBackdrop, prefersReducedMotion, webglAvailable } from '../lib/fx'
import { AuroraBackdrop } from './AuroraBackdrop'
import { AmbientGlitch } from './AmbientGlitch'
import { EffectBoundary } from './EffectBoundary'

// Picks the ambient background. WebGL only when effects are on, low effects is off,
// reduced motion is off and the browser has WebGL. Anything else gets the CSS aurora,
// and a WebGL crash also falls back to it, so the page never goes blank.
export function AmbientBackdrop({ effects, lowEffects }: { effects: boolean; lowEffects: boolean }) {
  const [webgl] = useState(() => webglAvailable())
  const [reduced] = useState(() => prefersReducedMotion())
  const kind = chooseBackdrop({ effects, lowEffects, reduced, webgl })
  if (kind === 'none') return null
  if (kind === 'css') return <AuroraBackdrop />
  return (
    <div aria-hidden="true" className="pointer-events-none fixed inset-0 z-0 opacity-40">
      <EffectBoundary fallback={<AuroraBackdrop />}>
        <AmbientGlitch />
      </EffectBoundary>
    </div>
  )
}
