import { describe, expect, it } from 'vitest'
import { chooseBackdrop, HAND_BONES, levelFromRms, levelFromSamples, smoothLevel, toCanvasPoints } from '../src/lib/fx'
import { loadPrefs, DEFAULT_PREFS } from '../src/lib/prefs'
import { providerLabel } from '../src/lib/labels'

describe('chooseBackdrop', () => {
  const on = { effects: true, lowEffects: false, reduced: false, webgl: true }

  it('shows the WebGL background when effects are on and WebGL works', () => {
    expect(chooseBackdrop(on)).toBe('webgl')
  })

  it('shows nothing when effects are off', () => {
    expect(chooseBackdrop({ ...on, effects: false })).toBe('none')
  })

  it('uses the CSS fallback when low effects is on', () => {
    expect(chooseBackdrop({ ...on, lowEffects: true })).toBe('css')
  })

  it('uses the CSS fallback under reduced motion', () => {
    expect(chooseBackdrop({ ...on, reduced: true })).toBe('css')
  })

  it('uses the CSS fallback when WebGL is unavailable', () => {
    expect(chooseBackdrop({ ...on, webgl: false })).toBe('css')
  })
})

describe('microphone level', () => {
  it('reads silence (bytes centred on 128) as zero', () => {
    expect(levelFromSamples(new Uint8Array(512).fill(128))).toBe(0)
  })

  it('clamps loud audio to one', () => {
    const loud = new Uint8Array(512)
    for (let i = 0; i < loud.length; i += 1) loud[i] = i % 2 ? 255 : 0
    expect(levelFromSamples(loud)).toBe(1)
  })

  it('treats bad numbers as silence', () => {
    expect(levelFromRms(Number.NaN)).toBe(0)
    expect(levelFromRms(-1)).toBe(0)
    expect(levelFromRms(0.05)).toBeCloseTo(0.2, 5)
  })

  it('rises faster than it falls', () => {
    const up = smoothLevel(0, 1) - 0
    const down = 1 - smoothLevel(1, 0)
    expect(up).toBeGreaterThan(down)
    expect(smoothLevel(0.5, 0.5)).toBe(0.5)
  })
})

describe('hand landmark overlay', () => {
  it('describes a 21-point hand with valid indexes', () => {
    expect(HAND_BONES.length).toBeGreaterThan(0)
    for (const [a, b] of HAND_BONES) {
      expect(a).toBeGreaterThanOrEqual(0)
      expect(b).toBeLessThan(21)
    }
  })

  it('maps landmarks to pixels and mirrors x when the video is mirrored', () => {
    const [p] = toCanvasPoints([{ x: 0.25, y: 0.5 }], 640, 480, true)
    expect(p.x).toBeCloseTo(480)
    expect(p.y).toBeCloseTo(240)
    const [q] = toCanvasPoints([{ x: 0.25, y: 0.5 }], 640, 480, false)
    expect(q.x).toBeCloseTo(160)
  })
})

describe('provider labels', () => {
  it('never shows the raw local provider name', () => {
    expect(providerLabel('ollama')).not.toMatch(/ollama/i)
    expect(providerLabel('openai_compatible')).not.toMatch(/_/)
  })
})

describe('low effects preference', () => {
  it('defaults to off', () => {
    expect(DEFAULT_PREFS.lowEffects).toBe(false)
  })

  it('keeps old saved preferences working and turns the new flag on when saved', () => {
    window.localStorage.setItem('atlas.prefs.v1', JSON.stringify({ theme: 'plain', effects: true }))
    expect(loadPrefs().lowEffects).toBe(false)
    expect(loadPrefs().theme).toBe('plain')
    window.localStorage.setItem('atlas.prefs.v1', JSON.stringify({ lowEffects: true }))
    expect(loadPrefs().lowEffects).toBe(true)
    window.localStorage.removeItem('atlas.prefs.v1')
  })
})
