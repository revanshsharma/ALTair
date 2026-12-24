// Loads MediaPipe Hand Landmarker on demand. The library and model are fetched from the URLs
// in config (official CDN by default). Nothing is loaded until the member starts the gesture module.
import type { HandLandmarker, HandLandmarkerResult } from '@mediapipe/tasks-vision'
import { HAND_MODEL_URL, MEDIAPIPE_WASM_URL } from '../config'
import type { Landmark } from './gestures'

export interface HandFrame {
  landmarks: Landmark[]
  score: number
}

export interface HandTracker {
  detect(video: HTMLVideoElement, timestampMs: number): HandFrame | null
  close(): void
}

let cached: Promise<HandLandmarker> | null = null

async function createLandmarker(): Promise<HandLandmarker> {
  const mediapipe = await import('@mediapipe/tasks-vision')
  const fileset = await mediapipe.FilesetResolver.forVisionTasks(MEDIAPIPE_WASM_URL)
  return mediapipe.HandLandmarker.createFromOptions(fileset, {
    baseOptions: { modelAssetPath: HAND_MODEL_URL, delegate: 'GPU' },
    runningMode: 'VIDEO',
    numHands: 1,
  })
}

// Builds the landmarker once and reuses it. Falls back to the CPU delegate if the GPU fails.
export async function loadHandTracker(): Promise<HandTracker> {
  if (!cached) {
    cached = createLandmarker().catch(async () => {
      const mediapipe = await import('@mediapipe/tasks-vision')
      const fileset = await mediapipe.FilesetResolver.forVisionTasks(MEDIAPIPE_WASM_URL)
      return mediapipe.HandLandmarker.createFromOptions(fileset, {
        baseOptions: { modelAssetPath: HAND_MODEL_URL, delegate: 'CPU' },
        runningMode: 'VIDEO',
        numHands: 1,
      })
    })
    cached.catch(() => {
      cached = null
    })
  }
  const landmarker = await cached
  return {
    detect(video, timestampMs) {
      const result: HandLandmarkerResult = landmarker.detectForVideo(video, timestampMs)
      const hand = result.landmarks[0]
      if (!hand) return null
      const score = result.handedness[0]?.[0]?.score ?? 1
      return { landmarks: hand.map((p) => ({ x: p.x, y: p.y, z: p.z })), score }
    },
    close() {
      // The shared landmarker is kept for the session; nothing to release per screen.
    },
  }
}
