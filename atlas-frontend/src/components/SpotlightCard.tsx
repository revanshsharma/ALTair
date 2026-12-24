import type { PointerEvent as ReactPointerEvent, ReactNode } from 'react'

// Original hover effect: a soft light follows the pointer across the card. Written from scratch,
// with no copied code. Keyboard users get the same card with a visible focus ring.
export function SpotlightCard({
  children,
  className = '',
}: {
  children: ReactNode
  className?: string
}) {
  const onMove = (event: ReactPointerEvent<HTMLDivElement>) => {
    const rect = event.currentTarget.getBoundingClientRect()
    event.currentTarget.style.setProperty('--spot-x', `${event.clientX - rect.left}px`)
    event.currentTarget.style.setProperty('--spot-y', `${event.clientY - rect.top}px`)
  }

  return (
    <div
      onPointerMove={onMove}
      className={`hud-frame relative overflow-hidden p-4 [background-image:radial-gradient(260px_circle_at_var(--spot-x,50%)_var(--spot-y,50%),rgba(124,255,178,0.12),transparent_70%)] ${className}`}
    >
      {children}
    </div>
  )
}
