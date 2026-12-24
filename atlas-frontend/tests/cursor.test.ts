import { describe, expect, it } from 'vitest'
import { customCursorEnabled, cursorKindFor, distance, isTextEntry, lerpPoint, magnetPull, type ElementTraits } from '../src/lib/cursor'

const plain: ElementTraits = { tag: 'div', editable: false, disabled: false, busy: false, interactive: false }

describe('cursorKindFor', () => {
  it('shows the plain reticle on empty space', () => {
    expect(cursorKindFor(plain)).toBe('default')
  })

  it('locks on to links and buttons', () => {
    expect(cursorKindFor({ ...plain, tag: 'button', interactive: true })).toBe('lock')
  })

  it('shows the I-beam over text fields', () => {
    expect(cursorKindFor({ ...plain, tag: 'input', editable: true })).toBe('text')
  })

  it('shows the spinner while something is loading', () => {
    expect(cursorKindFor({ ...plain, tag: 'button', interactive: true, busy: true })).toBe('loading')
  })

  it('crosses out disabled controls, even when they are also busy or interactive', () => {
    expect(cursorKindFor({ ...plain, tag: 'button', interactive: true, disabled: true })).toBe('disabled')
    expect(cursorKindFor({ ...plain, tag: 'button', interactive: true, disabled: true, busy: true })).toBe('disabled')
  })
})

describe('isTextEntry', () => {
  it('treats text-like inputs and textareas as text entry', () => {
    expect(isTextEntry('input', 'text')).toBe(true)
    expect(isTextEntry('input')).toBe(true)
    expect(isTextEntry('input', 'password')).toBe(true)
    expect(isTextEntry('textarea')).toBe(true)
  })

  it('does not treat buttons, checkboxes or ranges as text entry', () => {
    expect(isTextEntry('input', 'checkbox')).toBe(false)
    expect(isTextEntry('input', 'range')).toBe(false)
    expect(isTextEntry('button')).toBe(false)
  })
})

describe('customCursorEnabled', () => {
  const on = { finePointer: true, canHover: true, reducedMotion: false, effects: true, lowEffects: false }

  it('runs for a desktop mouse with effects on', () => {
    expect(customCursorEnabled(on)).toBe(true)
  })

  it('is off on touch screens', () => {
    expect(customCursorEnabled({ ...on, finePointer: false, canHover: false })).toBe(false)
  })

  it('is off under reduced motion, low effects and with effects off', () => {
    expect(customCursorEnabled({ ...on, reducedMotion: true })).toBe(false)
    expect(customCursorEnabled({ ...on, lowEffects: true })).toBe(false)
    expect(customCursorEnabled({ ...on, effects: false })).toBe(false)
  })
})

describe('magnetPull', () => {
  const centre = { x: 100, y: 100 }

  it('leaves the point alone outside the radius', () => {
    expect(magnetPull({ x: 0, y: 0 }, centre, 40, 1)).toEqual({ x: 0, y: 0 })
  })

  it('pulls the point towards the centre inside the radius', () => {
    const p = magnetPull({ x: 90, y: 100 }, centre, 40, 0.5)
    expect(p.x).toBeGreaterThan(90)
    expect(p.x).toBeLessThan(100)
    expect(p.y).toBeCloseTo(100)
  })

  it('snaps fully onto the centre when strength is 1 and the point is on it', () => {
    expect(magnetPull({ x: 100, y: 100 }, centre, 40, 1)).toEqual({ x: 100, y: 100 })
    expect(magnetPull({ x: 99, y: 100 }, centre, 40, 1).x).toBeCloseTo(100, 0)
  })

  it('does nothing with zero strength', () => {
    expect(magnetPull({ x: 90, y: 100 }, centre, 40, 0)).toEqual({ x: 90, y: 100 })
  })
})

describe('lerpPoint and distance', () => {
  it('eases part of the way towards the target', () => {
    expect(lerpPoint({ x: 0, y: 0 }, { x: 10, y: 20 }, 0.5)).toEqual({ x: 5, y: 10 })
  })

  it('measures straight-line distance', () => {
    expect(distance({ x: 0, y: 0 }, { x: 3, y: 4 })).toBe(5)
  })
})
