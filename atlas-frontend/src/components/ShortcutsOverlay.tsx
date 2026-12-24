import { useEffect, useRef } from 'react'

// The "?" overlay. Lists the keys that work everywhere in the app.
const ROWS: Array<[string, string]> = [
  ['` or Ctrl+K', 'Open or close the command console'],
  ['1 to 9', 'Open a module from the hub (9 is the console)'],
  ['Esc', 'Close an overlay, or go back to the hub'],
  ['?', 'Show or hide this list'],
  ['Arrow keys, Enter', 'Move and open tiles in the hub'],
  ['Up and down (console)', 'Walk back and forward through your commands'],
  ['Tab (console)', 'Complete a command or a name'],
]

export function ShortcutsOverlay({ onClose }: { onClose: () => void }) {
  const closeRef = useRef<HTMLButtonElement>(null)

  useEffect(() => {
    closeRef.current?.focus()
  }, [])

  return (
    <div className="fixed inset-0 z-[55] flex items-center justify-center bg-void/80 p-4 backdrop-blur-sm" onClick={onClose}>
      <section
        role="dialog"
        aria-modal="true"
        aria-labelledby="shortcuts-title"
        onClick={(e) => e.stopPropagation()}
        className="hud-frame scanlines w-full max-w-lg bg-panel p-5"
      >
        <h2 id="shortcuts-title" className="display glow-text text-xl text-hud">
          Shortcuts
        </h2>
        <dl className="mt-4 grid grid-cols-[auto_1fr] gap-x-4 gap-y-2 text-sm">
          {ROWS.map(([keys, what]) => (
            <div key={keys} className="contents">
              <dt className="font-hud text-brass">{keys}</dt>
              <dd className="text-ink">{what}</dd>
            </div>
          ))}
        </dl>
        <button ref={closeRef} type="button" className="btn mt-5" onClick={onClose}>
          Close
        </button>
      </section>
    </div>
  )
}
