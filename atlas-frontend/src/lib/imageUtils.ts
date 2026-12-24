// Turns an image or a camera frame into a JPEG with no data-URL prefix, scaled down so the
// request stays under the server's size limit.

const MAX_SIDE = 1024
const JPEG_QUALITY = 0.85

function encodeCanvas(source: CanvasImageSource, width: number, height: number): string {
  const scale = Math.min(1, MAX_SIDE / Math.max(width, height, 1))
  const w = Math.max(1, Math.round(width * scale))
  const h = Math.max(1, Math.round(height * scale))
  const canvas = document.createElement('canvas')
  canvas.width = w
  canvas.height = h
  const ctx = canvas.getContext('2d')
  if (!ctx) throw new Error('This browser cannot prepare the image.')
  ctx.drawImage(source, 0, 0, w, h)
  const dataUrl = canvas.toDataURL('image/jpeg', JPEG_QUALITY)
  const comma = dataUrl.indexOf(',')
  return comma >= 0 ? dataUrl.slice(comma + 1) : ''
}

export async function fileToJpegBase64(file: File): Promise<string> {
  if (!file.type.startsWith('image/')) throw new Error('That file is not an image.')
  const bitmap = await createImageBitmap(file)
  try {
    return encodeCanvas(bitmap, bitmap.width, bitmap.height)
  } finally {
    bitmap.close()
  }
}

export function videoFrameToJpegBase64(video: HTMLVideoElement): string {
  const width = video.videoWidth
  const height = video.videoHeight
  if (!width || !height) throw new Error('The camera has no picture yet. Wait a moment and try again.')
  return encodeCanvas(video, width, height)
}
