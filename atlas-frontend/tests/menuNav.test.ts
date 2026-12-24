import { describe, expect, it } from 'vitest'
import { isGridKey, moveGridFocus, stepFocus, wrapIndex } from '../src/lib/menuNav'

describe('wrapIndex', () => {
  it('wraps forwards and backwards', () => {
    expect(wrapIndex(3, 3)).toBe(0)
    expect(wrapIndex(-1, 3)).toBe(2)
    expect(wrapIndex(-4, 3)).toBe(2)
  })

  it('returns 0 for an empty menu', () => {
    expect(wrapIndex(5, 0)).toBe(0)
  })
})

describe('stepFocus', () => {
  it('moves one step and wraps at the ends', () => {
    expect(stepFocus(0, 1, 4)).toBe(1)
    expect(stepFocus(3, 1, 4)).toBe(0)
    expect(stepFocus(0, -1, 4)).toBe(3)
  })
})

describe('moveGridFocus', () => {
  it('moves left and right by one item and wraps the whole list', () => {
    expect(moveGridFocus(1, 'ArrowRight', 8, 4)).toBe(2)
    expect(moveGridFocus(7, 'ArrowRight', 8, 4)).toBe(0)
    expect(moveGridFocus(0, 'ArrowLeft', 8, 4)).toBe(7)
  })

  it('moves up and down by a whole row', () => {
    expect(moveGridFocus(0, 'ArrowDown', 8, 4)).toBe(4)
    expect(moveGridFocus(4, 'ArrowDown', 8, 4)).toBe(0)
    expect(moveGridFocus(1, 'ArrowUp', 8, 4)).toBe(5)
  })

  it('treats a column count below 1 as a single column', () => {
    expect(moveGridFocus(0, 'ArrowDown', 3, 0)).toBe(1)
  })
})

describe('isGridKey', () => {
  it('accepts only the four arrow keys', () => {
    expect(isGridKey('ArrowUp')).toBe(true)
    expect(isGridKey('ArrowLeft')).toBe(true)
    expect(isGridKey('Enter')).toBe(false)
    expect(isGridKey('Home')).toBe(false)
  })
})
