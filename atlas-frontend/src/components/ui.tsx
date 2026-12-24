import type { ReactNode } from 'react'

// Small shared pieces: the HUD frame, the demo banner, error and info notes, and the module shell.

export function HudFrame({ children, className = '' }: { children: ReactNode; className?: string }) {
  return <div className={`hud-frame scanlines ${className}`}>{children}</div>
}

export function ErrorNote({ message }: { message: string }) {
  return (
    <p role="alert" className="border border-alarm/60 bg-alarm/10 px-3 py-2 text-sm text-alarm">
      {message}
    </p>
  )
}

export function InfoNote({ children }: { children: ReactNode }) {
  return (
    <p role="status" className="border border-brass-dim bg-brass/5 px-3 py-2 text-sm text-brass">
      {children}
    </p>
  )
}

export function DemoBanner({ reason }: { reason?: string | null }) {
  return (
    <div role="note" className="flex flex-col gap-1 border border-brass bg-brass/10 px-3 py-2 text-sm text-brass">
      <p className="font-bold tracking-[0.2em]">DEMO MODE</p>
      <p className="text-ink/90">
        {reason ?? 'No Atlas Core is connected.'} Replies here are canned previews, not real AI.
      </p>
    </div>
  )
}

export function Pill({ children, tone = 'hud' }: { children: ReactNode; tone?: 'hud' | 'brass' | 'alarm' | 'muted' }) {
  const toneClass = {
    hud: 'border-hud/60 text-hud',
    brass: 'border-brass/60 text-brass',
    alarm: 'border-alarm/60 text-alarm',
    muted: 'border-verdigris/40 text-muted',
  }[tone]
  return <span className={`inline-block border px-2 py-0.5 text-[0.7rem] uppercase tracking-[0.15em] ${toneClass}`}>{children}</span>
}

export function ModuleFrame({
  title,
  subtitle,
  onBack,
  children,
}: {
  title: string
  subtitle: string
  onBack: () => void
  children: ReactNode
}) {
  return (
    <section aria-labelledby="module-title" className="flex min-h-0 flex-1 flex-col gap-4">
      <header className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 id="module-title" className="display glow-text text-2xl text-brass md:text-3xl">
            {title}
          </h1>
          <p className="text-sm text-muted">{subtitle}</p>
        </div>
        <button type="button" onClick={onBack} className="btn btn-quiet">
          Back to hub (Esc)
        </button>
      </header>
      {children}
    </section>
  )
}
