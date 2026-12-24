// Build-time configuration. Only public values live here. Never put tokens or provider keys
// in VITE_ variables: anything prefixed VITE_ is shipped to the browser.

const env = import.meta.env

export const DEFAULT_API_URL: string = (env.VITE_ATLAS_API_URL ?? '').trim() || 'http://127.0.0.1:8080'

export const MEDIAPIPE_WASM_URL: string =
  (env.VITE_MEDIAPIPE_WASM_URL ?? '').trim() ||
  'https://cdn.jsdelivr.net/npm/@mediapipe/tasks-vision@1.5.0/wasm'

export const HAND_MODEL_URL: string =
  (env.VITE_HAND_MODEL_URL ?? '').trim() ||
  'https://storage.googleapis.com/mediapipe-models/hand_landmarker/hand_landmarker/float16/1/hand_landmarker.task'

export const TOKEN_STORAGE_KEY = 'atlas.session.token'
export const ADDRESS_STORAGE_KEY = 'atlas.session.address'
