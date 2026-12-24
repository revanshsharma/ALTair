// Original emblem: a hexagonal frame with a brass inner ring and a green core. Not a copy of any
// film or comic logo.
export function Emblem({ size = 96, label = 'Atlas emblem' }: { size?: number; label?: string }) {
  return (
    <svg
      role="img"
      aria-label={label}
      width={size}
      height={size}
      viewBox="0 0 100 100"
      className="glow-text"
    >
      <polygon points="50,4 92,27 92,73 50,96 8,73 8,27" fill="none" stroke="var(--color-brass)" strokeWidth="2.5" />
      <polygon points="50,15 81,32 81,68 50,85 19,68 19,32" fill="none" stroke="var(--color-oxide)" strokeWidth="1.5" />
      <circle cx="50" cy="50" r="16" fill="none" stroke="var(--color-hud)" strokeWidth="2" />
      <path d="M50 36 L58 56 L50 64 L42 56 Z" fill="var(--color-hud)" opacity="0.85" />
      <line x1="8" y1="50" x2="30" y2="50" stroke="var(--color-brass-dim)" strokeWidth="1.5" />
      <line x1="70" y1="50" x2="92" y2="50" stroke="var(--color-brass-dim)" strokeWidth="1.5" />
    </svg>
  )
}
