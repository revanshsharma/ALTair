import { describe, expect, it } from 'vitest'
import {
  GestureStabilizer,
  classifyGesture,
  gestureToAction,
  gestureToApiName,
  isPinching,
  type HandGesture,
  type Landmark,
} from '../src/lib/gestures'

// Builds 21 synthetic landmarks in normalised image space. The wrist sits low in the frame and the
// middle knuckle sits above it, so the hand scale is 0.3. A finger is "extended" when its tip is far
// above its middle joint, and "folded" when the tip sits close to the wrist.
function hand(extended: { index: boolean; middle: boolean; ring: boolean; pinky: boolean }, thumbAtIndexTip = false): Landmark[] {
  const lm: Landmark[] = Array.from({ length: 21 }, () => ({ x: 0.5, y: 0.8, z: 0 }))
  lm[9] = { x: 0.5, y: 0.5, z: 0 } // middle knuckle, sets the scale

  const fingers = [
    { name: 'index', x: 0.44, pip: 6, tip: 8, up: extended.index },
    { name: 'middle', x: 0.5, pip: 10, tip: 12, up: extended.middle },
    { name: 'ring', x: 0.56, pip: 14, tip: 16, up: extended.ring },
    { name: 'pinky', x: 0.62, pip: 18, tip: 20, up: extended.pinky },
  ] as const

  for (const f of fingers) {
    lm[f.pip] = { x: f.x, y: 0.65, z: 0 }
    lm[f.tip] = f.up ? { x: f.x, y: 0.5, z: 0 } : { x: f.x, y: 0.7, z: 0 }
  }

  // Thumb sits away from the index finger, unless a pinch is requested.
  lm[3] = { x: 0.3, y: 0.7, z: 0 }
  lm[4] = thumbAtIndexTip ? { x: 0.44, y: 0.5, z: 0 } : { x: 0.2, y: 0.6, z: 0 }
  return lm
}

const OPEN = { index: true, middle: true, ring: true, pinky: true }
const CLOSED = { index: false, middle: false, ring: false, pinky: false }

describe('classifyGesture', () => {
  it('recognises an open palm', () => {
    expect(classifyGesture(hand(OPEN), 0.9).gesture).toBe('open_palm')
  })

  it('recognises a fist', () => {
    expect(classifyGesture(hand(CLOSED)).gesture).toBe('fist')
  })

  it('recognises pointing (index only)', () => {
    expect(classifyGesture(hand({ index: true, middle: false, ring: false, pinky: false })).gesture).toBe('pointing')
  })

  it('recognises victory (index and middle)', () => {
    expect(classifyGesture(hand({ index: true, middle: true, ring: false, pinky: false })).gesture).toBe('victory')
  })

  it('recognises a pinch when the thumb meets the index tip', () => {
    const lm = hand({ index: true, middle: true, ring: true, pinky: true }, true)
    expect(isPinching(lm)).toBe(true)
    expect(classifyGesture(lm).gesture).toBe('pinch')
  })

  it('reports none for a shape that matches no rule', () => {
    expect(classifyGesture(hand({ index: false, middle: false, ring: true, pinky: false })).gesture).toBe('none')
  })

  it('reports none for a short or degenerate landmark list', () => {
    expect(classifyGesture([]).gesture).toBe('none')
    const flat = Array.from({ length: 21 }, () => ({ x: 0.5, y: 0.5, z: 0 }))
    expect(classifyGesture(flat).gesture).toBe('none')
  })

  it('passes MediaPipe confidence through and clamps it to 0..1', () => {
    expect(classifyGesture(hand(CLOSED), 0.42).confidence).toBeCloseTo(0.42)
    expect(classifyGesture(hand(CLOSED), 3).confidence).toBe(1)
    expect(classifyGesture(hand(CLOSED), -1).confidence).toBe(0)
  })
})

describe('GestureStabilizer', () => {
  it('needs several frames in a row before reporting a gesture', () => {
    const stab = new GestureStabilizer(4)
    expect(stab.push('fist')).toBe('none')
    expect(stab.push('fist')).toBe('none')
    expect(stab.push('fist')).toBe('none')
    expect(stab.push('fist')).toBe('fist')
  })

  it('ignores a single noisy frame', () => {
    const stab = new GestureStabilizer(3)
    stab.push('fist')
    stab.push('fist')
    stab.push('pointing')
    expect(stab.push('fist')).toBe('none')
  })

  it('keeps the last stable gesture until a new one is held', () => {
    const stab = new GestureStabilizer(2)
    stab.push('open_palm')
    expect(stab.push('open_palm')).toBe('open_palm')
    expect(stab.push('pointing')).toBe('open_palm')
    expect(stab.push('pointing')).toBe('pointing')
  })

  it('resets to none', () => {
    const stab = new GestureStabilizer(1)
    expect(stab.push('victory')).toBe('victory')
    stab.reset()
    expect(stab.push('none')).toBe('none')
  })
})

describe('gesture mapping', () => {
  const cases: [HandGesture, string, string | null][] = [
    ['pinch', 'select', 'pinch_click'],
    ['fist', 'back', 'fist_pause'],
    ['open_palm', 'stop', 'open_palm'],
    ['pointing', 'next', null],
    ['victory', 'previous', 'two_finger_scroll'],
    ['none', 'none', null],
  ]

  for (const [gesture, action, apiName] of cases) {
    it(`maps ${gesture} to the ${action} action and the server name ${apiName ?? 'none'}`, () => {
      expect(gestureToAction(gesture)).toBe(action)
      expect(gestureToApiName(gesture)).toBe(apiName)
    })
  }
})
