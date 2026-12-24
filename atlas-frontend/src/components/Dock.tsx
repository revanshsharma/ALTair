import { useRef, useState, type KeyboardEvent } from 'react'
import { moveGridFocus, isGridKey } from '../lib/menuNav'

// Original tile dock. Arrow keys move through the tiles (roving focus, one tab stop), Home and End
// jump to the ends, Enter or Space opens a tile. Tiles lift on hover on wide screens and form a
// plain grid on phones.
export interface DockItem {
  id: string
  label: string
  hint: string
  glyph: string
  disabled?: boolean
}

export function Dock({
  items,
  columns,
  label,
  initialFocus = 0,
  onSelect,
  onFocusChange,
}: {
  items: readonly DockItem[]
  columns: number
  label: string
  initialFocus?: number
  onSelect: (id: string) => void
  onFocusChange?: (index: number) => void
}) {
  const [focus, setFocus] = useState(initialFocus)
  const refs = useRef<(HTMLButtonElement | null)[]>([])

  const moveTo = (index: number) => {
    setFocus(index)
    onFocusChange?.(index)
    refs.current[index]?.focus()
  }

  const onKeyDown = (event: KeyboardEvent<HTMLButtonElement>, index: number) => {
    if (isGridKey(event.key)) {
      event.preventDefault()
      moveTo(moveGridFocus(index, event.key, items.length, columns))
    } else if (event.key === 'Home') {
      event.preventDefault()
      moveTo(0)
    } else if (event.key === 'End') {
      event.preventDefault()
      moveTo(items.length - 1)
    }
  }

  return (
    <div role="group" aria-label={label} className="grid gap-3" style={{ gridTemplateColumns: `repeat(${columns}, minmax(0, 1fr))` }}>
      {items.map((item, index) => (
        <button
          key={item.id}
          ref={(el) => {
            refs.current[index] = el
          }}
          type="button"
          tabIndex={index === focus ? 0 : -1}
          aria-describedby={`dock-hint-${item.id}`}
          disabled={item.disabled}
          onFocus={() => {
            setFocus(index)
            onFocusChange?.(index)
          }}
          onKeyDown={(event) => onKeyDown(event, index)}
          onClick={() => onSelect(item.id)}
          className="hud-frame group flex min-h-[112px] flex-col justify-between p-3 text-left transition-transform duration-200 hover:-translate-y-1 focus-visible:-translate-y-1 md:min-h-[140px] md:p-4"
        >
          <span className="flex items-center justify-between">
            <span className="font-hud text-xs tracking-[0.2em] text-brass">{item.glyph}</span>
            <span aria-hidden="true" className={`h-2 w-2 rounded-full ${index === focus ? 'bg-hud glow-text' : 'bg-oxide'}`} />
          </span>
          <span className="display mt-3 text-base text-ink md:text-lg">{item.label}</span>
          <span id={`dock-hint-${item.id}`} className="mt-1 text-xs leading-snug text-muted">
            {item.hint}
          </span>
        </button>
      ))}
    </div>
  )
}
