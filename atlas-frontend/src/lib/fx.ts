// Pure helpers for the visual effects layer. No React here, so they are easy to test.

export type BackdropKind = 'webgl' | 'css' | 'none'

export interface BackdropInput {
  effects: boolean
  lowEffects: boolean
  reduced: boolean
  webgl: boolean
}

// Which ambient background to show.
//  - effects off: nothing.
//  - low effects, reduced motion, or no WebGL: the plain CSS aurora (no GPU work).
//  - otherwise: the WebGL background.
export function chooseBackdrop(input: BackdropInput): BackdropKind {
  if (!input.effects) return 'none'
  if (input.lowEffects || input.reduced || !input.webgl) return 'css'
  return 'webgl'
}

// True when the browser can give us a WebGL context. Any failure counts as "no".
export function webglAvailable(): boolean {
  try {
    const canvas = document.createElement('canvas')
    const gl = canvas.getContext('webgl2') ?? canvas.getContext('webgl')
    return gl !== null
  } catch {
    return false
  }
}

// Turns time-domain audio bytes (centred on 128) into a rough loudness from 0 to 1.
export function levelFromSamples(samples: ArrayLike<number>): number {
  if (samples.length === 0) return 0
  let sum = 0
  for (let i = 0; i < samples.length; i += 1) {
    const v = (samples[i] - 128) / 128
    sum += v * v
  }
  return levelFromRms(Math.sqrt(sum / samples.length))
}

// Speech is quiet on the RMS scale, so scale it up and clamp to 0..1.
export function levelFromRms(rms: number): number {
  if (!Number.isFinite(rms) || rms <= 0) return 0
  return Math.min(1, Math.max(0, rms * 4))
}

// Fast rise, slow fall, so the orb does not jitter.
export function smoothLevel(previous: number, next: number): number {
  const rate = next > previous ? 0.6 : 0.15
  return previous + (next - previous) * rate
}

export interface Point {
  x: number
  y: number
}

// Hand skeleton: pairs of landmark indexes to join (MediaPipe hand model, 21 points).
export const HAND_BONES: ReadonlyArray<readonly [number, number]> = [
  [0, 1], [1, 2], [2, 3], [3, 4],
  [0, 5], [5, 6], [6, 7], [7, 8],
  [5, 9], [9, 10], [10, 11], [11, 12],
  [9, 13], [13, 14], [14, 15], [15, 16],
  [13, 17], [17, 18], [18, 19], [19, 20],
  [0, 17],
]

// Maps normalised landmarks (0..1) to pixels on a canvas of the given size.
// The video is drawn mirrored (scale-x-[-1]), so the overlay mirrors x too.
export function toCanvasPoints(
  landmarks: ReadonlyArray<{ x: number; y: number }>,
  width: number,
  height: number,
  mirror: boolean,
): Point[] {
  return landmarks.map((p) => ({
    x: (mirror ? 1 - p.x : p.x) * width,
    y: p.y * height,
  }))
}

// Reads the system reduced-motion setting. False when the browser cannot tell.
export function prefersReducedMotion(): boolean {
  try {
    return typeof window !== 'undefined' && window.matchMedia?.('(prefers-reduced-motion: reduce)').matches === true
  } catch {
    return false
  }
}

// True for a mouse or trackpad. Touch screens get no spark on tap.
export function hasFinePointer(): boolean {
  try {
    return typeof window !== 'undefined' && window.matchMedia?.('(pointer: fine)').matches === true
  } catch {
    return false
  }
}
