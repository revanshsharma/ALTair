import { describe, expect, it } from 'vitest'
import {
  formatUptime,
  launchIndexForKey,
  layoutForWidth,
  nodeStatus,
  ringPosition,
  ringRotation,
  stepSelection,
} from '../src/lib/hubNav'
import { MODULES } from '../src/lib/modules'

describe('layoutForWidth', () => {
  it('uses three columns from 1000 px (desktop and iPad landscape)', () => {
    expect(layoutForWidth(1280)).toBe('wide')
    expect(layoutForWidth(1024)).toBe('wide')
    expect(layoutForWidth(1000)).toBe('wide')
  })

  it('uses the centred ring between 640 and 999 px', () => {
    expect(layoutForWidth(999)).toBe('medium')
    expect(layoutForWidth(768)).toBe('medium')
    expect(layoutForWidth(640)).toBe('medium')
  })

  it('uses the carousel below 640 px (phones)', () => {
    expect(layoutForWidth(639)).toBe('compact')
    expect(layoutForWidth(390)).toBe('compact')
  })
})

describe('ring geometry', () => {
  it('puts the first node at the top of the ring', () => {
    const p = ringPosition(0, 9)
    expect(p.x).toBeCloseTo(0)
    expect(p.y).toBeCloseTo(-1)
    expect(p.depth).toBeCloseTo(0)
  })

  it('puts a node at the bottom of the ring nearest the viewer', () => {
    const count = 4
    // Index 0 is at the top, so with four nodes the bottom one is index 2.
    const bottom = ringPosition(2, count)
    expect(bottom.y).toBeCloseTo(1)
    expect(bottom.depth).toBeCloseTo(1)
  })

  it('keeps every node on the unit circle', () => {
    for (let i = 0; i < MODULES.length; i += 1) {
      const p = ringPosition(i, MODULES.length)
      expect(Math.hypot(p.x, p.y)).toBeCloseTo(1)
    }
  })

  it('turns the ring so the selected node is at the top', () => {
    const count = MODULES.length
    for (const selected of [0, 3, 8]) {
      const rot = ringRotation(selected, count)
      // Node angle after rotation: -90 + i*step + rot. For the selected node that must be -90.
      const step = 360 / count
      expect(-90 + selected * step + rot).toBeCloseTo(-90)
    }
  })
})

describe('stepSelection', () => {
  it('moves forward and back with the arrow keys', () => {
    expect(stepSelection(2, 'ArrowRight', false, 9)).toBe(3)
    expect(stepSelection(2, 'ArrowDown', false, 9)).toBe(3)
    expect(stepSelection(2, 'ArrowLeft', false, 9)).toBe(1)
    expect(stepSelection(2, 'ArrowUp', false, 9)).toBe(1)
  })

  it('wraps at both ends', () => {
    expect(stepSelection(8, 'ArrowRight', false, 9)).toBe(0)
    expect(stepSelection(0, 'ArrowLeft', false, 9)).toBe(8)
  })

  it('moves with Tab and goes back with Shift+Tab', () => {
    expect(stepSelection(4, 'Tab', false, 9)).toBe(5)
    expect(stepSelection(4, 'Tab', true, 9)).toBe(3)
  })

  it('jumps to the ends with Home and End', () => {
    expect(stepSelection(5, 'Home', false, 9)).toBe(0)
    expect(stepSelection(5, 'End', false, 9)).toBe(8)
  })

  it('ignores other keys', () => {
    expect(stepSelection(1, 'a', false, 9)).toBeNull()
    expect(stepSelection(1, 'Enter', false, 9)).toBeNull()
  })
})

describe('launchIndexForKey', () => {
  it('maps 1 to 9 to the module at that position', () => {
    expect(launchIndexForKey('1', MODULES.length)).toBe(0)
    expect(launchIndexForKey('9', MODULES.length)).toBe(8)
  })

  it('maps the 9 key to the console module, the one that used to type the 9 into its input', () => {
    const index = launchIndexForKey('9', MODULES.length)
    expect(index).not.toBeNull()
    expect(MODULES[index as number].id).toBe('console')
  })

  it('ignores 0, letters and keys with no module', () => {
    expect(launchIndexForKey('0', MODULES.length)).toBeNull()
    expect(launchIndexForKey('a', MODULES.length)).toBeNull()
    expect(launchIndexForKey('9', 5)).toBeNull()
  })
})

describe('nodeStatus', () => {
  const base = { online: true, demo: false, speech: true, camera: false, memoryCount: 3 }

  it('says what the module needs, in plain words', () => {
    expect(nodeStatus('voice', { ...base, speech: false })).toBe('Speech input not in this browser')
    expect(nodeStatus('gesture', base)).toBe('No camera in this browser')
    expect(nodeStatus('vision', base)).toBe('Needs the server vision engine')
  })

  it('reads the server state for chat and settings', () => {
    expect(nodeStatus('chat', { ...base, online: false })).toBe('Server not reachable')
    expect(nodeStatus('chat', { ...base, online: null })).toBe('Checking server')
    expect(nodeStatus('settings', base)).toBe('Server answering')
  })

  it('counts memory items with the right plural', () => {
    expect(nodeStatus('memory', { ...base, memoryCount: 1 })).toBe('1 item stored')
    expect(nodeStatus('memory', { ...base, memoryCount: 0 })).toBe('0 items stored')
    expect(nodeStatus('memory', { ...base, memoryCount: null })).toBe('Reading memory')
  })

  it('says demo answers are not sent anywhere', () => {
    expect(nodeStatus('chat', { ...base, demo: true })).toBe('Demo answers, nothing is sent')
  })
})

describe('formatUptime', () => {
  it('formats hours, minutes and seconds', () => {
    expect(formatUptime(0)).toBe('00:00:00')
    expect(formatUptime(65_400)).toBe('00:01:05')
    expect(formatUptime(3_723_000)).toBe('01:02:03')
  })

  it('keeps counting hours past a day', () => {
    expect(formatUptime(25 * 3600 * 1000)).toBe('25:00:00')
  })

  it('never goes negative', () => {
    expect(formatUptime(-5)).toBe('00:00:00')
  })
})
