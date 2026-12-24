import { describe, expect, it, vi } from 'vitest'
import { handleLaunchKey } from '../src/lib/hubKeys'
import { MODULES } from '../src/lib/modules'

function keyEvent(key: string): KeyboardEvent {
  return new KeyboardEvent('keydown', { key, cancelable: true })
}

describe('handleLaunchKey', () => {
  it('cancels the 9 so it is not typed into the console input it opens', () => {
    const event = keyEvent('9')
    const onLaunch = vi.fn()
    expect(handleLaunchKey(event, MODULES.length, onLaunch)).toBe(true)
    expect(event.defaultPrevented).toBe(true)
    expect(onLaunch).toHaveBeenCalledWith(8)
  })

  it('launches the module for 1 and cancels the key too', () => {
    const event = keyEvent('1')
    const onLaunch = vi.fn()
    expect(handleLaunchKey(event, MODULES.length, onLaunch)).toBe(true)
    expect(event.defaultPrevented).toBe(true)
    expect(onLaunch).toHaveBeenCalledWith(0)
  })

  it('leaves other keys alone so they still type normally', () => {
    const event = keyEvent('a')
    const onLaunch = vi.fn()
    expect(handleLaunchKey(event, MODULES.length, onLaunch)).toBe(false)
    expect(event.defaultPrevented).toBe(false)
    expect(onLaunch).not.toHaveBeenCalled()
  })
})
