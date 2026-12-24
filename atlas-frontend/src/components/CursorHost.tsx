import { lazy, Suspense, useState } from 'react'
import { CustomCursor } from './CustomCursor'
import { EffectBoundary } from './EffectBoundary'
import { webglAvailable } from '../lib/fx'
import { useMediaQuery } from '../lib/useMedia'
import { resolveCursor, type CursorStyle } from '../lib/visuals'

// The WebGL cursors are loaded only when they are chosen, so the other cursors do not pay for them.
const BlobCursor = lazy(() => import('./reactbits/BlobCursor'))
const SplashCursor = lazy(() => import('./reactbits/SplashCursor'))

interface Props {
  style: CursorStyle
  effects: boolean
  lowEffects: boolean
}

// Shows the chosen custom cursor. Any failure in the WebGL cursors shows the reticle instead.
// The native pointer is never hidden in text fields: the Chrome Blob keeps it visible.
export function CursorHost({ style, effects, lowEffects }: Props) {
  const finePointer = useMediaQuery('(pointer: fine)')
  const canHover = useMediaQuery('(hover: hover)')
  const reducedMotion = useMediaQuery('(prefers-reduced-motion: reduce)')
  const [webgl] = useState(() => webglAvailable())

  const active = resolveCursor({ style, effects, lowEffects, reducedMotion, webgl, finePointer, canHover })
  const reticle = <CustomCursor effects={effects} lowEffects={lowEffects} />

  if (active === 'reticle') return reticle
  if (active === 'native') return null

  return (
    <EffectBoundary fallback={reticle}>
      <Suspense fallback={null}>
        {active === 'chrome' ? <BlobCursor material="chrome" hideCursor={false} /> : <SplashCursor quality="medium" />}
      </Suspense>
    </EffectBoundary>
  )
}
