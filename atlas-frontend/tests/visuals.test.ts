import { beforeEach, describe, expect, it } from 'vitest'
import { resolveBackground, resolveCursor, orbPhase, type CursorInput } from '../src/lib/visuals'
import { DEFAULT_PREFS, loadPrefs } from '../src/lib/prefs'

const desktop: CursorInput = {
  style: 'auto',
  effects: true,
  lowEffects: false,
  reducedMotion: false,
  webgl: true,
  finePointer: true,
  canHover: true,
}

describe('resolveCursor', () => {
  it('uses Chrome Blob by default on a desktop with a fine pointer', () => {
    expect(resolveCursor(desktop)).toBe('chrome')
  })

  it('keeps the reticle when the reticle is picked', () => {
    expect(resolveCursor({ ...desktop, style: 'reticle' })).toBe('reticle')
  })

  it('gives Ink Splash when picked and WebGL is there', () => {
    expect(resolveCursor({ ...desktop, style: 'splash' })).toBe('splash')
  })

  it('shows the native pointer when native is picked', () => {
    expect(resolveCursor({ ...desktop, style: 'native' })).toBe('native')
  })

  it('shows the native pointer on touch devices', () => {
    expect(resolveCursor({ ...desktop, finePointer: false, canHover: false })).toBe('native')
  })

  it('shows the native pointer when the device cannot hover', () => {
    expect(resolveCursor({ ...desktop, canHover: false })).toBe('native')
  })

  it('shows the native pointer under reduced motion, Low effects or effects off', () => {
    expect(resolveCursor({ ...desktop, reducedMotion: true })).toBe('native')
    expect(resolveCursor({ ...desktop, lowEffects: true })).toBe('native')
    expect(resolveCursor({ ...desktop, effects: false })).toBe('native')
    expect(resolveCursor({ ...desktop, style: 'splash', lowEffects: true })).toBe('native')
  })

  it('falls back to the reticle when WebGL is missing', () => {
    expect(resolveCursor({ ...desktop, webgl: false })).toBe('reticle')
    expect(resolveCursor({ ...desktop, style: 'splash', webgl: false })).toBe('reticle')
  })
})

describe('resolveBackground', () => {
  const on = { effects: true, lowEffects: false, reducedMotion: false, webgl: true }

  it('keeps the chosen WebGL background when everything is allowed', () => {
    expect(resolveBackground({ ...on, style: 'glyphs' })).toBe('glyphs')
    expect(resolveBackground({ ...on, style: 'grid' })).toBe('grid')
    expect(resolveBackground({ ...on, style: 'rain' })).toBe('rain')
  })

  it('falls back to code rain under Low effects or without WebGL', () => {
    expect(resolveBackground({ ...on, style: 'glyphs', lowEffects: true })).toBe('rain')
    expect(resolveBackground({ ...on, style: 'grid', webgl: false })).toBe('rain')
  })

  it('is off when effects are off, reduced motion is on, or the choice is off', () => {
    expect(resolveBackground({ ...on, style: 'rain', effects: false })).toBe('off')
    expect(resolveBackground({ ...on, style: 'glyphs', reducedMotion: true })).toBe('off')
    expect(resolveBackground({ ...on, style: 'off' })).toBe('off')
  })
})

describe('orbPhase', () => {
  it('prefers listening, then thinking, then speaking', () => {
    expect(orbPhase({ listening: true, busy: true, speaking: true })).toBe('listening')
    expect(orbPhase({ listening: false, busy: true, speaking: true })).toBe('thinking')
    expect(orbPhase({ listening: false, busy: false, speaking: true })).toBe('speaking')
    expect(orbPhase({ listening: false, busy: false, speaking: false })).toBe('idle')
  })
})

describe('saved preferences', () => {
  beforeEach(() => window.localStorage.clear())

  it('uses the defaults when nothing is saved', () => {
    expect(loadPrefs()).toEqual(DEFAULT_PREFS)
    expect(DEFAULT_PREFS.cursorStyle).toBe('auto')
    expect(DEFAULT_PREFS.background).toBe('off')
  })

  it('turns an old rain flag into the rain background', () => {
    window.localStorage.setItem('atlas.prefs.v1', JSON.stringify({ rain: true }))
    expect(loadPrefs().background).toBe('rain')
    window.localStorage.setItem('atlas.prefs.v1', JSON.stringify({ rain: false }))
    expect(loadPrefs().background).toBe('off')
  })

  it('keeps a saved background and cursor style', () => {
    window.localStorage.setItem('atlas.prefs.v1', JSON.stringify({ background: 'grid', cursorStyle: 'splash', rain: true }))
    const p = loadPrefs()
    expect(p.background).toBe('grid')
    expect(p.cursorStyle).toBe('splash')
  })

  it('ignores unknown values', () => {
    window.localStorage.setItem('atlas.prefs.v1', JSON.stringify({ background: 'disco', cursorStyle: 'laser', lowEffects: 'yes' }))
    const p = loadPrefs()
    expect(p.background).toBe('off')
    expect(p.cursorStyle).toBe('auto')
    expect(p.lowEffects).toBe(false)
  })
})
