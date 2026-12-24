// Original backdrop: slow drifting gradient layers in oxidised green and brass. Pure CSS, no WebGL.
// The drift animation is switched off by the global reduced-motion rule.
export function AuroraBackdrop() {
  return (
    <div aria-hidden="true" className="pointer-events-none fixed inset-0 overflow-hidden">
      <div
        className="aurora-layer"
        style={{ background: 'radial-gradient(40% 35% at 25% 30%, #1f5d4a 0%, transparent 70%)' }}
      />
      <div
        className="aurora-layer"
        style={{
          background: 'radial-gradient(35% 30% at 75% 70%, #8a7239 0%, transparent 70%)',
          animationDelay: '-9s',
          opacity: 0.35,
        }}
      />
      <div
        className="aurora-layer"
        style={{
          background: 'radial-gradient(30% 25% at 60% 15%, #3fae8a 0%, transparent 70%)',
          animationDelay: '-17s',
          opacity: 0.25,
        }}
      />
      <div className="absolute inset-0 bg-gradient-to-b from-transparent via-transparent to-black/70" />
    </div>
  )
}
