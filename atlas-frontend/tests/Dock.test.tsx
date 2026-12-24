import { afterEach, describe, expect, it, vi } from 'vitest'
import { cleanup, render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { Dock, type DockItem } from '../src/components/Dock'

const ITEMS: DockItem[] = [
  { id: 'a', label: 'Alpha', hint: 'first tile', glyph: '01' },
  { id: 'b', label: 'Beta', hint: 'second tile', glyph: '02' },
  { id: 'c', label: 'Gamma', hint: 'third tile', glyph: '03' },
  { id: 'd', label: 'Delta', hint: 'fourth tile', glyph: '04' },
  { id: 'e', label: 'Epsilon', hint: 'fifth tile', glyph: '05' },
]

function activeLabel(): string {
  return document.activeElement?.textContent ?? ''
}

describe('Dock keyboard navigation', () => {
  afterEach(() => cleanup())

  it('uses one tab stop and moves focus with the arrow keys', async () => {
    const user = userEvent.setup()
    render(<Dock items={ITEMS} columns={4} label="Modules" onSelect={() => undefined} />)

    await user.tab()
    expect(activeLabel()).toContain('Alpha')

    await user.keyboard('{ArrowRight}')
    expect(activeLabel()).toContain('Beta')

    await user.keyboard('{ArrowDown}')
    // Four columns: moving down from index 1 lands on index 5, which wraps to index 0.
    expect(activeLabel()).toContain('Alpha')
  })

  it('jumps to the first and last tiles with Home and End', async () => {
    const user = userEvent.setup()
    render(<Dock items={ITEMS} columns={4} label="Modules" onSelect={() => undefined} />)

    await user.tab()
    await user.keyboard('{End}')
    expect(activeLabel()).toContain('Epsilon')
    await user.keyboard('{Home}')
    expect(activeLabel()).toContain('Alpha')
  })

  it('opens the focused tile with Enter', async () => {
    const user = userEvent.setup()
    const onSelect = vi.fn()
    render(<Dock items={ITEMS} columns={4} label="Modules" onSelect={onSelect} />)

    await user.tab()
    await user.keyboard('{ArrowRight}{Enter}')
    expect(onSelect).toHaveBeenCalledWith('b')
  })

  it('exposes the group label to assistive technology', () => {
    render(<Dock items={ITEMS} columns={2} label="Modules" onSelect={() => undefined} />)
    expect(screen.getByRole('group', { name: 'Modules' })).toBeTruthy()
  })
})
