// Local hand-gesture logic. It takes the 21 hand landmarks from MediaPipe Hand Landmarker
// (normalised x, y in 0..1, z relative to the wrist) and decides which simple gesture is shown.
// Pure functions only, so they can be tested without a camera.

export interface Landmark {
  x: number
  y: number
  z: number
}

export type HandGesture = 'open_palm' | 'fist' | 'pointing' | 'victory' | 'pinch' | 'none'

export interface GestureReading {
  gesture: HandGesture
  confidence: number
}

// MediaPipe hand landmark indices.
const WRIST = 0
const THUMB_IP = 3
const THUMB_TIP = 4
const FINGERS = {
  index: { pip: 6, tip: 8 },
  middle: { pip: 10, tip: 12 },
  ring: { pip: 14, tip: 16 },
  pinky: { pip: 18, tip: 20 },
} as const
const MIDDLE_MCP = 9
const PINKY_MCP = 17

// A pinch is a thumb tip touching the index tip, measured against the hand size.
const PINCH_RATIO = 0.25
// A finger counts as extended when its tip is clearly farther from the wrist than its middle joint.
const EXTENDED_RATIO = 1.1

function dist(a: Landmark, b: Landmark): number {
  return Math.hypot(a.x - b.x, a.y - b.y, (a.z ?? 0) - (b.z ?? 0))
}

export function handScale(lm: Landmark[]): number {
  return dist(lm[WRIST], lm[MIDDLE_MCP])
}

export function isFingerExtended(lm: Landmark[], pip: number, tip: number): boolean {
  const wristToPip = dist(lm[WRIST], lm[pip])
  if (wristToPip === 0) return false
  return dist(lm[WRIST], lm[tip]) / wristToPip > EXTENDED_RATIO
}

export function isPinching(lm: Landmark[]): boolean {
  const scale = handScale(lm)
  if (scale === 0) return false
  return dist(lm[THUMB_TIP], lm[FINGERS.index.tip]) / scale < PINCH_RATIO
}

// Returns the gesture for one hand. `handScore` is MediaPipe's own detection score (0..1);
// it is passed on as the confidence, not invented here.
export function classifyGesture(lm: Landmark[], handScore = 1): GestureReading {
  const none: GestureReading = { gesture: 'none', confidence: 0 }
  if (lm.length < 21 || handScale(lm) === 0) return none
  const confidence = Math.min(1, Math.max(0, handScore))

  if (isPinching(lm)) return { gesture: 'pinch', confidence }

  const index = isFingerExtended(lm, FINGERS.index.pip, FINGERS.index.tip)
  const middle = isFingerExtended(lm, FINGERS.middle.pip, FINGERS.middle.tip)
  const ring = isFingerExtended(lm, FINGERS.ring.pip, FINGERS.ring.tip)
  const pinky = isFingerExtended(lm, FINGERS.pinky.pip, FINGERS.pinky.tip)

  if (index && middle && ring && pinky) return { gesture: 'open_palm', confidence }
  if (!index && !middle && !ring && !pinky) return { gesture: 'fist', confidence }
  if (index && !middle && !ring && !pinky) return { gesture: 'pointing', confidence }
  if (index && middle && !ring && !pinky) return { gesture: 'victory', confidence }
  return none
}

// Thumb helper kept for callers that want to show it in the overlay (not used for the gesture rules).
export function isThumbOut(lm: Landmark[]): boolean {
  return dist(lm[THUMB_TIP], lm[PINKY_MCP]) > dist(lm[THUMB_IP], lm[PINKY_MCP]) * EXTENDED_RATIO
}

// Only report a gesture after it has been seen on several frames in a row, so a single
// noisy frame never triggers a menu action.
export class GestureStabilizer {
  private candidate: HandGesture = 'none'
  private streak = 0
  private stable: HandGesture = 'none'
  private readonly needed: number

  constructor(framesNeeded = 4) {
    this.needed = Math.max(1, framesNeeded)
  }

  // Returns the gesture that is stable now (possibly 'none').
  push(gesture: HandGesture): HandGesture {
    if (gesture === this.candidate) {
      this.streak += 1
    } else {
      this.candidate = gesture
      this.streak = 1
    }
    if (this.streak >= this.needed) this.stable = this.candidate
    return this.stable
  }

  reset(): void {
    this.candidate = 'none'
    this.streak = 0
    this.stable = 'none'
  }
}

export type GestureAction = 'select' | 'back' | 'stop' | 'next' | 'previous' | 'none'

// What each recognised gesture does in the menu.
export function gestureToAction(gesture: HandGesture): GestureAction {
  switch (gesture) {
    case 'pinch':
      return 'select'
    case 'fist':
      return 'back'
    case 'open_palm':
      return 'stop'
    case 'pointing':
      return 'next'
    case 'victory':
      return 'previous'
    default:
      return 'none'
  }
}

// The Atlas Core gesture enum has fewer names than the local set. Pointing and "none" have no
// match there, so they are not sent to the server.
export function gestureToApiName(gesture: HandGesture): 'pinch_click' | 'two_finger_scroll' | 'fist_pause' | 'open_palm' | null {
  switch (gesture) {
    case 'pinch':
      return 'pinch_click'
    case 'victory':
      return 'two_finger_scroll'
    case 'fist':
      return 'fist_pause'
    case 'open_palm':
      return 'open_palm'
    default:
      return null
  }
}

export const GESTURE_LABELS: Record<HandGesture, string> = {
  open_palm: 'Open palm',
  fist: 'Fist',
  pointing: 'Pointing',
  victory: 'Victory',
  pinch: 'Pinch',
  none: 'No gesture',
}
