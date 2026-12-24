import { lazy, Suspense, useState } from 'react'
import { EffectBoundary } from './EffectBoundary'
import { MatrixRain } from './MatrixRain'
import { webglAvailable } from '../lib/fx'
import { useDocumentHidden, useMediaQuery } from '../lib/useMedia'
import { resolveBackground, type BackgroundStyle } from '../lib/visuals'

// WebGL backgrounds load only when chosen. Their canvas is removed while the tab is hidden.
const NeonGlyphs = lazy(() => import('./reactbits/NeonGlyphs'))
const GridScan = lazy(() => import('./reactbits/GridScan'))

interface Props {
  style: BackgroundStyle
  effects: boolean
  lowEffects: boolean
}

export function BackgroundHost({ style, effects, lowEffects }: Props) {
  const reducedMotion = useMediaQuery('(prefers-reduced-motion: reduce)')
  const hidden = useDocumentHidden()
  const [webgl] = useState(() => webglAvailable())

  const active = resolveBackground({ style, effects, lowEffects, reducedMotion, webgl })
  if (active === 'off') return null
  if (active === 'rain') return <MatrixRain active />
  if (hidden) return null

  return (
    <EffectBoundary fallback={<MatrixRain active />}>
      <Suspense fallback={null}>
        <div className="fx-layer" aria-hidden="true">
          {active === 'glyphs' ? <NeonGlyphs /> : <GridScan />}
        </div>
      </Suspense>
    </EffectBoundary>
  )
}
